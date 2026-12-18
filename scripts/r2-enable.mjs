// `npm run r2:enable`: creates the R2 bucket for photo uploads (needs a payment method on the Cloudflare account),
// switches the MEDIA binding on in wrangler.jsonc and regenerates the env types. Safe to run again.
// Deploying afterwards is a separate step (docs/deploy-cloudflare.md, "Enable R2 photo uploads").
import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";

const BUCKET = "waterline-media";
const COMMENTED = `// "r2_buckets": [{ "binding": "MEDIA", "bucket_name": "${BUCKET}" }],`;
const run = (cmd) => spawnSync(cmd, { shell: true, encoding: "utf8" });

const create = run(`npx wrangler r2 bucket create ${BUCKET}`);
process.stdout.write(create.stdout ?? "");
process.stderr.write(create.stderr ?? "");
if (create.status !== 0 && !/already exists/i.test(`${create.stdout}${create.stderr}`)) {
  console.error(`\nCould not create the R2 bucket "${BUCKET}". Is a payment method added and R2 turned on in the dashboard?`);
  process.exit(1);
}

const config = readFileSync("wrangler.jsonc", "utf8");
if (config.includes(COMMENTED)) {
  writeFileSync("wrangler.jsonc", config.replace(COMMENTED, COMMENTED.slice(3)));
  console.log("Enabled the MEDIA binding in wrangler.jsonc.");
} else if (!config.includes(COMMENTED.slice(3))) {
  console.error("wrangler.jsonc has neither the commented nor the enabled MEDIA binding; add it by hand.");
  process.exit(1);
}

const types = spawnSync("npm run cf-typegen", { shell: true, stdio: "inherit" });
process.exit(types.status ?? 1);
