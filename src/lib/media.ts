import { images } from "../content/images";
import type { ImageAsset } from "../content/types";

/**
 * Uploaded photos (R2). Pure and client-safe: type sniffing, header dimensions, and the key format. A media key is
 * `<sha256 hex>-<width>x<height>.<ext>`, so a key alone rebuilds the `ImageAsset` without a database read.
 */

export const MAX_MEDIA_BYTES = 5 * 1024 * 1024;

export type MediaImage = { key: string; src: string; width: number; height: number; alt: string };

export const MEDIA_MIME = { jpeg: "image/jpeg", png: "image/png", webp: "image/webp" } as const;
const EXT = { jpeg: "jpg", png: "png", webp: "webp" } as const;
export type MediaType = keyof typeof MEDIA_MIME;

const MEDIA_KEY = /^[0-9a-f]{64}-(\d{1,5})x(\d{1,5})\.(jpg|png|webp)$/;

export const isMediaKey = (key: string) => MEDIA_KEY.test(key);
export const isMediaSrc = (src: string) => src.startsWith("/media/");
export const mediaKey = (sha256: string, info: { type: MediaType; width: number; height: number }) =>
  `${sha256}-${info.width}x${info.height}.${EXT[info.type]}`;

/** Type by magic bytes, and dimensions from the header. Null for anything that is not a readable jpeg, png or webp. */
export function readImageInfo(b: Uint8Array): { type: MediaType; width: number; height: number } | null {
  const u16be = (i: number) => (b[i] << 8) | b[i + 1];
  const u16le = (i: number) => b[i] | (b[i + 1] << 8);
  const u24le = (i: number) => b[i] | (b[i + 1] << 8) | (b[i + 2] << 16);
  const ascii = (i: number, s: string) => [...s].every((c, j) => b[i + j] === c.charCodeAt(0));
  const ok = (type: MediaType, width: number, height: number) => (width > 0 && height > 0 ? { type, width, height } : null);

  // PNG: 8-byte signature, then the IHDR chunk with big-endian width and height.
  if (b.length >= 24 && ascii(0, "\x89PNG\r\n\x1a\n") && ascii(12, "IHDR"))
    return ok("png", ((b[16] << 24) | (b[17] << 16) | u16be(18)) >>> 0, ((b[20] << 24) | (b[21] << 16) | u16be(22)) >>> 0);

  // JPEG: walk the marker segments to the first start-of-frame (SOF0-15, except DHT, JPG and DAC).
  if (b.length >= 4 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) {
    let i = 2;
    while (i + 3 < b.length) {
      if (b[i] !== 0xff) return null;
      const m = b[i + 1];
      if (m === 0xff) { i++; continue; } // fill byte
      if (m === 0x01 || (m >= 0xd0 && m <= 0xd8)) { i += 2; continue; } // standalone markers
      if (m === 0xd9 || m === 0xda) return null; // end of image or scan data before any frame header
      if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc)
        return i + 8 < b.length ? ok("jpeg", u16be(i + 7), u16be(i + 5)) : null;
      i += 2 + u16be(i + 2);
    }
    return null;
  }

  // WebP: RIFF container, then a lossy (VP8), lossless (VP8L) or extended (VP8X) first chunk.
  if (b.length >= 30 && ascii(0, "RIFF") && ascii(8, "WEBP")) {
    if (ascii(12, "VP8 ") && b[23] === 0x9d && b[24] === 0x01 && b[25] === 0x2a)
      return ok("webp", u16le(26) & 0x3fff, u16le(28) & 0x3fff);
    if (ascii(12, "VP8L") && b[20] === 0x2f) {
      const bits = b[21] | (b[22] << 8) | (b[23] << 16) | (b[24] << 24);
      return ok("webp", (bits & 0x3fff) + 1, ((bits >>> 14) & 0x3fff) + 1);
    }
    if (ascii(12, "VP8X")) return ok("webp", u24le(24) + 1, u24le(27) + 1);
  }
  return null;
}

/** A library key (`yacht`) or a media key to its image, with an empty alt for media. Undefined when unknown. */
export function imageFromKey(key: string): ImageAsset | undefined {
  if (Object.hasOwn(images, key)) return images[key as keyof typeof images];
  const m = MEDIA_KEY.exec(key);
  return m ? { src: `/media/${key}`, alt: "", width: Number(m[1]), height: Number(m[2]) } : undefined;
}

/** The picker key for a stored image: its library key, or its media key. Empty when it is neither. */
export function imageKeyOf(img: ImageAsset): string {
  const lib = Object.entries(images).find(([, l]) => l.src === img.src)?.[0];
  if (lib) return lib;
  const key = isMediaSrc(img.src) ? img.src.slice("/media/".length) : "";
  return isMediaKey(key) ? key : "";
}
