import { getCloudflareContext } from "@opennextjs/cloudflare";
import { isMediaKey } from "@/lib/media";

const notFound = () => new Response("Not found", { status: 404 });

/** Streams an uploaded photo from R2. Keys are content hashes, so a response never changes: cache it for a year. */
export async function GET(_request: Request, ctx: RouteContext<"/media/[...key]">): Promise<Response> {
  const { key } = await ctx.params;
  const name = key.join("/");
  const { env } = await getCloudflareContext({ async: true });
  if (!env.MEDIA || !isMediaKey(name)) return notFound();
  const object = await env.MEDIA.get(name);
  if (!object) return notFound();
  return new Response(object.body, {
    headers: {
      "Content-Type": object.httpMetadata?.contentType ?? "application/octet-stream",
      "Cache-Control": "public, max-age=31536000, immutable",
      ETag: object.httpEtag,
      "X-Content-Type-Options": "nosniff",
    },
  });
}
