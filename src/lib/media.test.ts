import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { images } from "../content/images";
import { imageFromKey, imageKeyOf, mediaKey, readImageInfo } from "./media";

const bytes = (...parts: (number[] | string)[]) =>
  new Uint8Array(parts.flatMap((p) => (typeof p === "string" ? [...p].map((c) => c.charCodeAt(0)) : p)));
const be32 = (n: number) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
const be16 = (n: number) => [(n >> 8) & 255, n & 255];
const le16 = (n: number) => [n & 255, (n >> 8) & 255];
const le24 = (n: number) => [n & 255, (n >> 8) & 255, (n >> 16) & 255];

const png = (w: number, h: number) => bytes("\x89PNG\r\n\x1a\n", be32(13), "IHDR", be32(w), be32(h), [8, 2, 0, 0, 0]);
// SOI, an APP0 segment to skip, then SOF2 (progressive) with height before width.
const jpeg = (w: number, h: number) =>
  bytes([0xff, 0xd8], [0xff, 0xe0], be16(16), "JFIF\0", new Array(9).fill(0), [0xff, 0xc2], be16(17), [8], be16(h), be16(w), [3]);
const riff = (chunk: string, body: number[]) => bytes("RIFF", [0, 0, 0, 0], "WEBP", chunk, [0, 0, 0, 0], body, new Array(8).fill(0));

describe("readImageInfo", () => {
  it("reads png, jpeg and the three webp flavours", () => {
    expect(readImageInfo(png(1920, 1080))).toEqual({ type: "png", width: 1920, height: 1080 });
    expect(readImageInfo(jpeg(2000, 1333))).toEqual({ type: "jpeg", width: 2000, height: 1333 });
    expect(readImageInfo(riff("VP8 ", [0, 0, 0, 0x9d, 0x01, 0x2a, ...le16(640), ...le16(480)]))).toEqual({ type: "webp", width: 640, height: 480 });
    const lossless = (1999 & 0x3fff) | ((999 & 0x3fff) << 14);
    expect(readImageInfo(riff("VP8L", [0x2f, ...be32(lossless).reverse()]))).toEqual({ type: "webp", width: 2000, height: 1000 });
    expect(readImageInfo(riff("VP8X", [0, 0, 0, 0, ...le24(2999), ...le24(1999)]))).toEqual({ type: "webp", width: 3000, height: 2000 });
  });

  it("matches the real library files", () => {
    for (const img of Object.values(images)) {
      const info = readImageInfo(new Uint8Array(readFileSync(`public${img.src}`)));
      expect(info, img.src).toEqual({ type: "webp", width: img.width, height: img.height });
    }
  });

  it("rejects other types, truncated headers and zero sizes", () => {
    expect(readImageInfo(bytes("GIF89a", new Array(30).fill(1)))).toBeNull();
    expect(readImageInfo(bytes("<svg xmlns='http://www.w3.org/2000/svg'></svg>"))).toBeNull();
    expect(readImageInfo(png(1920, 1080).slice(0, 20))).toBeNull();
    expect(readImageInfo(jpeg(2000, 1333).slice(0, 26))).toBeNull();
    expect(readImageInfo(png(0, 10))).toBeNull();
    expect(readImageInfo(new Uint8Array())).toBeNull();
  });
});

describe("media keys", () => {
  const key = mediaKey("f".repeat(64), { type: "webp", width: 1200, height: 800 });
  it("round-trips a key to an image and back", () => {
    expect(key).toBe(`${"f".repeat(64)}-1200x800.webp`);
    const img = imageFromKey(key)!;
    expect(img).toEqual({ src: `/media/${key}`, alt: "", width: 1200, height: 800 });
    expect(imageKeyOf(img)).toBe(key);
  });
  it("keeps library keys and refuses anything else", () => {
    expect(imageKeyOf(images.yacht)).toBe("yacht");
    expect(imageFromKey("yacht")).toBe(images.yacht);
    for (const k of ["nope", "../etc/passwd", `${"f".repeat(63)}-1x1.webp`, `${"f".repeat(64)}-1x1.gif`]) expect(imageFromKey(k)).toBeUndefined();
    expect(imageKeyOf({ src: "/media/../x", alt: "", width: 1, height: 1 })).toBe("");
  });
});
