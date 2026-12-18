import "server-only";
import { desc, isNull } from "drizzle-orm";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { getDb } from "@/db";
import { media } from "@/db/schema";
import type { MediaImage } from "@/lib/media";

/** Every live upload, newest first. Admin only: pickers and the server-side check in `validateProduct`. */
// shortcut: loads the whole table, fine for hundreds of photos; page it or query by src if it grows past that.
export async function getMediaLibrary(): Promise<MediaImage[]> {
  const db = await getDb();
  return db
    .select({ key: media.key, src: media.src, width: media.width, height: media.height, alt: media.alt })
    .from(media)
    .where(isNull(media.deletedAt))
    .orderBy(desc(media.createdAt));
}

/** True once the R2 binding exists (after `npm run r2:enable`, or locally in the `local` wrangler environment). */
export async function mediaUploadsEnabled(): Promise<boolean> {
  const { env } = await getCloudflareContext({ async: true });
  return Boolean(env.MEDIA);
}
