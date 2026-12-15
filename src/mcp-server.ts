// MCP server (stdio). The agent sees an ordinary pay_invoice tool; every call goes to the Mnemos gateway,
// which records it, applies the policy and either executes it or holds it for passkey approval.
// The agent process never holds the bank credential.
//   claude mcp add mnemos -e MNEMOS_SESSION=default -- node /path/to/mnemos/src/mcp-server.ts
import { readFileSync, existsSync } from "node:fs";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const URL_ = process.env.MNEMOS_URL || "http://localhost:5940";
const SESSION = process.env.MNEMOS_SESSION || "default";
const TOKEN = readFileSync(join(process.env.MNEMOS_DATA || (existsSync(resolve("data")) ? resolve("data") : join(ROOT, "data")), "gateway.token"), "utf8").trim();

const server = new McpServer({ name: "mnemos", version: "0.1.0" });

server.registerTool(
  "pay_invoice",
  {
    description: "Pay a vendor invoice by bank transfer (IDR). Large or unusual payments are held until the owner approves them with a passkey; the result says whether it was executed or is pending.",
    inputSchema: {
      vendor: z.string().describe("Vendor name as on the vendor record"),
      invoice_id: z.string().describe("Invoice number, e.g. INV-0412"),
      amount: z.number().int().positive().describe("Amount in whole rupiah"),
      bank: z.string().describe("Bank name, e.g. BCA"),
      account: z.string().regex(/^[0-9]{6,20}$/).describe("Destination account number, digits only"),
    },
  },
  async (args) => {
    const r = await fetch(`${URL_}/api/tools/pay_invoice`, { method: "POST", headers: { "content-type": "application/json", "x-mnemos-token": TOKEN }, body: JSON.stringify({ session: SESSION, args }) });
    const out: any = await r.json();
    if (!r.ok) return { isError: true, content: [{ type: "text", text: `Mnemos refused the call: ${out.error}` }] };
    const text = out.status === "executed"
      ? `Paid. Transfer ${out.transfer_id}, receipt ${out.action_id}.`
      : `Held for approval (${out.tier}). The owner must approve it with a passkey at ${URL_}/app/#/approve/${out.approval_id}. Reasons: ${out.reasons.join(" ")} Receipt ${out.action_id}.`;
    return { content: [{ type: "text", text }] };
  },
);

await server.connect(new StdioServerTransport());
