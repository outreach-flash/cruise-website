import { getCloudflareContext } from "@opennextjs/cloudflare";
import { getDb } from "@/db";
import { media } from "@/db/schema";
import { defineAbilityFor } from "@/lib/auth/ability";
import { getStaffUser } from "@/lib/auth/dal";
import { MAX_MEDIA_BYTES, MEDIA_MIME, mediaKey, readImageInfo, type MediaImage } from "@/lib/media";

const fail = (status: number, error: string) => Response.json({ error }, { status });

/**
 * Photo upload (multipart field `file`, optional `alt`). The browser resizes to WebP first, but nothing it sends is
 * trusted: the type comes from the magic bytes and the size from the header. Stored under a content-hash key, so the
 * same photo uploaded twice is one object and one row.
 */
export async function POST(request: Request): Promise<Response> {
  if (request.headers.get("sec-fetch-site") === "cross-site") return fail(403, "Not allowed.");
  const user = await getStaffUser();
  if (!user) return fail(401, "Sign in again to upload photos.");
  if (!defineAbilityFor(user).can("update", "Product", "image")) return fail(403, "You cannot change photos.");

  const { env } = await getCloudflareContext({ async: true });
  if (!env.MEDIA) return fail(503, "Photo uploads turn on once storage is set up.");

  // Refuse big bodies before parsing them; the multipart framing adds a little on top of the file.
  if (Number(request.headers.get("content-length") ?? 0) > MAX_MEDIA_BYTES + 64 * 1024) return fail(413, "Photos must be 5 MB or smaller.");
  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return fail(400, "Choose a photo to upload.");
  if (file.size > MAX_MEDIA_BYTES) return fail(413, "Photos must be 5 MB or smaller.");

  const bytes = new Uint8Array(await file.arrayBuffer());
  const info = readImageInfo(bytes);
  if (!info) return fail(415, "Upload a JPEG, PNG or WebP photo.");

  const hash = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)), (x) => x.toString(16).padStart(2, "0")).join("");
  const key = mediaKey(hash, info);
  const alt = String(form?.get("alt") ?? "").trim().slice(0, 300);
  const row: MediaImage = { key, src: `/media/${key}`, width: info.width, height: info.height, alt };

  await env.MEDIA.put(key, bytes, { httpMetadata: { contentType: MEDIA_MIME[info.type] } });
  const db = await getDb();
  await db
    .insert(media)
    .values({ ...row, createdAt: new Date().toISOString() })
    .onConflictDoUpdate({ target: media.key, set: { deletedAt: null } });
  return Response.json(row);
}
