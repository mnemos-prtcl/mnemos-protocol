// Risk policy. Reads policy.yaml; every rule that fires adds a plain-language reason.
import { readFileSync, writeFileSync, existsSync, copyFileSync } from "node:fs";
import { join as joinPath } from "node:path";
import { PKG_ROOT } from "./paths.ts";
import { resolve } from "node:path";
import YAML from "yaml";
import { db } from "./store.ts";
import { domainOf, type Memory } from "./memory.ts";
import type { Tier } from "./recorder.ts";

export const POLICY_FILE = resolve(process.env.MNEMOS_POLICY || "policy.yaml");
// a new working folder starts from the default policy shipped with the package
if (!process.env.MNEMOS_POLICY && !existsSync(POLICY_FILE)) copyFileSync(joinPath(PKG_ROOT, "policy.yaml"), POLICY_FILE);

export type Policy = {
  high_amount: number;
  new_payee: Tier;
  account_changed: Tier;
  unknown_sender_domain: "raise" | Tier | "off";
  unlinked_call: Tier;
};
const TIERS: Tier[] = ["routine", "high", "critical"];
const DEFAULTS: Policy = { high_amount: 1_000_000, new_payee: "high", account_changed: "critical", unknown_sender_domain: "raise", unlinked_call: "critical" };

export function parsePolicy(text: string): Policy {
  const p = { ...DEFAULTS, ...(YAML.parse(text) || {}) } as Policy;
  if (!Number.isInteger(p.high_amount) || p.high_amount < 0) throw new Error("high_amount must be a whole number of rupiah, 0 or more");
  for (const k of ["new_payee", "account_changed", "unlinked_call"] as const)
    if (!TIERS.includes(p[k])) throw new Error(`${k} must be one of: ${TIERS.join(", ")}`);
  if (!["raise", "off", ...TIERS].includes(p.unknown_sender_domain)) throw new Error("unknown_sender_domain must be raise, off or a tier");
  return p;
}
export const loadPolicy = (): Policy => parsePolicy(readFileSync(POLICY_FILE, "utf8"));
export const policyText = () => readFileSync(POLICY_FILE, "utf8");
export function savePolicy(text: string) { parsePolicy(text); writeFileSync(POLICY_FILE, text); }

const max = (a: Tier, b: Tier): Tier => (TIERS.indexOf(a) >= TIERS.indexOf(b) ? a : b);
const up = (t: Tier): Tier => TIERS[Math.min(2, TIERS.indexOf(t) + 1)];

export type PayArgs = { vendor: string; invoice_id: string; amount: number; bank: string; account: string };
export type Ctx = { linked: boolean; memories: Memory[] };

export function evaluatePayment(args: PayArgs, ctx: Ctx, p: Policy = loadPolicy()): { tier: Tier; reasons: string[]; flags: string[]; account_source: string | null } {
  let tier: Tier = "routine";
  const reasons: string[] = [], flags: string[] = [];
  const fire = (t: Tier, flag: string, why: string) => { tier = max(tier, t); flags.push(flag); reasons.push(why); };

  if (!ctx.linked) fire(p.unlinked_call, "UNLINKED", "No recorded model call proposed this exact tool call.");
  if (args.amount >= p.high_amount) fire("high", "HIGH_AMOUNT", `Amount Rp${args.amount.toLocaleString("id-ID")} is at or above the Rp${p.high_amount.toLocaleString("id-ID")} limit.`);

  const vendor = db.prepare("SELECT * FROM vendors WHERE lower(name)=lower(?)").get(args.vendor) as any;
  const last = db.prepare("SELECT account FROM ledger WHERE lower(vendor)=lower(?) ORDER BY id DESC LIMIT 1").get(args.vendor) as any;
  // The vendor record is the reference account. Payment history is only used when there is no record,
  // so one approved mistake does not become the new normal.
  const known = vendor?.account || last?.account;
  if (!last) fire(p.new_payee, "NEW_PAYEE", `${args.vendor} has never been paid before.`);
  if (known && known !== args.account) fire(p.account_changed, "ACCOUNT_CHANGED", `Account ${args.account} differs from ${vendor?.account ? "the account on the vendor record" : "the last account paid to " + args.vendor} (${known}).`);

  // the memory item that supplied the destination account, if any (shown on the approval page)
  const src = ctx.memories.filter((m) => m.text.includes(args.account) && m.source.startsWith("email:")).at(-1);
  if (p.unknown_sender_domain !== "off") {
    const domains: string[] = vendor ? JSON.parse(vendor.domains) : [];
    const d = src ? domainOf(src.source) : "";
    if (src && d && !domains.includes(d)) {
      const t = p.unknown_sender_domain === "raise" ? up(tier) : p.unknown_sender_domain;
      fire(t, "UNKNOWN_SENDER", `The account number came from memory ${src.id}, sent from ${d}, which is not on the vendor record.`);
    }
  }
  return { tier, reasons, flags, account_source: src?.id ?? null };
}
