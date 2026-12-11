import "server-only";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { getDb } from "@/db";
import { createAuth } from "./options";

/** Built per request: the D1 binding belongs to the request context, so no module-level instance. */
export async function getAuth() {
  const { env } = await getCloudflareContext({ async: true });
  return createAuth(await getDb(), env);
}
