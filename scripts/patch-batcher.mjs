// Run after `opennextjs-cloudflare build`, before preview/deploy.
// Next's ResponseCache Batcher shares one in-flight render across requests in an isolate. On Workers, if the
// request that started it is cancelled, the dead promise stays in `pending` and every later request for that
// page fails ("promise was created by a request that has since ended") until the isolate is recycled.
// Upstream: https://github.com/opennextjs/opennextjs-cloudflare/issues/1550 (open). This makes each request
// render for itself; stale-while-revalidate still works. Drop this script once the adapter fixes it.
import { readFileSync, writeFileSync } from "node:fs";

const file = ".open-next/server-functions/default/handler.mjs";
const shared = /let ([\w$]+)=this\.pending\.get\(([\w$]+)\);if\(\1\)return \1;/g;

let source = readFileSync(file, "utf8");
const count = source.match(shared)?.length ?? 0;
source = source.replace(shared, "let $1=this.pending.get($2);if($1&&this.shareAcrossRequests)return $1;");

if (shared.test(source) || !source.includes("this.shareAcrossRequests")) {
  console.error(`patch-batcher: Batcher pattern not found in ${file}; Next changed, re-check issue 1550.`);
  process.exit(1);
}
writeFileSync(file, source);
console.log(`patch-batcher: ${count} Batcher(s) patched in ${file}`);
