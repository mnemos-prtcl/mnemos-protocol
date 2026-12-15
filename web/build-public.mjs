// Build the public site for mnemosprotocol.xyz from index.html and upload it to the VPS.
//   node build-public.mjs            build into ../public-site
//   node build-public.mjs --upload   build, then copy to root@203.194.113.116:/var/www/mnemosprotocol.xyz
// The dashboard (app/) is left out on purpose: it has no login and needs the local engine.
import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const out = path.join(here, "..", "public-site");
const QS = "https://github.com/mnemos-prtcl/mnemos-protocol#quick-start";
let h = fs.readFileSync(path.join(here, "index.html"), "utf8");
const swap = (a, b) => { if (!h.includes(a)) throw new Error("not found: " + a); h = h.split(a).join(b); };
swap('<a class="pill" href="app/">Dashboard</a>', `<a class="pill" href="${QS}">Get started</a>`);
swap('<a class="btn-white" href="app/">Open the dashboard</a>', `<a class="btn-white" href="${QS}">Run it yourself</a>`);
swap('<li><a href="app/">Dashboard</a></li>', `<li><a href="${QS}">Run it locally</a></li>`);
swap('<a class="btn-dark" href="app/">Open the dashboard</a>', `<a class="btn-dark" href="${QS}">Run it yourself</a>`);
if (/href="app\//.test(h)) throw new Error("a dashboard link is left");

// npm: show the install command and npm links only once the package is really on the registry,
// so the live site never points at a 404 or an install that fails.
const onNpm = (await fetch("https://registry.npmjs.org/mnemos-protocol").catch(() => null))?.status === 200;
if (!onNpm) {
  const cut = (re) => { if (!re.test(h)) throw new Error("npm block not found: " + re); h = h.replace(re, ""); };
  cut(/\s*<a class="nav-ico" href="https:\/\/www\.npmjs\.com[^"]*"[^>]*>[\s\S]*?<\/a>/);
  cut(/\s*<div class="install">[\s\S]*?<\/div>/);
  cut(/\s*<a class="get-link" href="https:\/\/www\.npmjs\.com[\s\S]*?<\/a>/);
  cut(/<li><a href="https:\/\/www\.npmjs\.com[^"]*">npm package<\/a><\/li>/);
  if (h.includes("npmjs.com")) throw new Error("an npm link is left");
}
console.log(onNpm ? "npm: package is live, links kept" : "npm: package not published yet, npm links hidden");

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, "index.html"), h);
const files = new Set(["favicon.png", ...h.match(/img\/[A-Za-z0-9_./-]+\.(png|jpg|svg|webp)/g)]);
for (const f of files) {
  fs.mkdirSync(path.join(out, path.dirname(f)), { recursive: true });
  fs.copyFileSync(path.join(here, f), path.join(out, f));
}
console.log(`built ${files.size + 1} files in ${out}`);

if (process.argv.includes("--upload")) {
  execSync(`tar -cf - . | ssh -o BatchMode=yes root@203.194.113.116 "tar -xf - -C /var/www/mnemosprotocol.xyz && chown -R nginx:nginx /var/www/mnemosprotocol.xyz"`, { cwd: out, stdio: "inherit", shell: "bash" });
  console.log("uploaded to /var/www/mnemosprotocol.xyz");
}
