// Build the public site for mnemosprotocol.xyz from index.html and upload it to the VPS.
//   node build-public.mjs            build into ../public-site
//   node build-public.mjs --upload   build, then copy to root@203.194.113.116:/var/www/mnemosprotocol.xyz
// The dashboard (/app/) and the API are served by the engine on the same server; nginx proxies them.
import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const out = path.join(here, "..", "public-site");
let h = fs.readFileSync(path.join(here, "index.html"), "utf8");

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, "index.html"), h);
fs.mkdirSync(path.join(out, "seals"), { recursive: true });
fs.copyFileSync(path.join(here, "seals", "index.html"), path.join(out, "seals", "index.html"));
const files = new Set(["favicon.png", "img/logo-96.png", "img/avatar.png", "img/avatar.jpg", ...h.match(/img\/[A-Za-z0-9_./-]+\.(png|jpg|svg|webp)/g)]);
for (const f of files) {
  fs.mkdirSync(path.join(out, path.dirname(f)), { recursive: true });
  fs.copyFileSync(path.join(here, f), path.join(out, f));
}
console.log(`built ${files.size + 2} files in ${out}`);

if (process.argv.includes("--upload")) {
  execSync(`tar -cf - . | ssh -o BatchMode=yes root@203.194.113.116 "tar -xf - -C /var/www/mnemosprotocol.xyz && chown -R nginx:nginx /var/www/mnemosprotocol.xyz"`, { cwd: out, stdio: "inherit", shell: "bash" });
  console.log("uploaded to /var/www/mnemosprotocol.xyz");
}
