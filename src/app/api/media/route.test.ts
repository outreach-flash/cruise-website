import { beforeEach, describe, expect, it, vi } from "vitest";
import type { StaffUser } from "@/lib/auth/dal";

const state = vi.hoisted(() => ({
  user: null as StaffUser | null,
  bucket: undefined as undefined | { put: ReturnType<typeof vi.fn> },
  rows: [] as unknown[],
}));
vi.mock("@/lib/auth/dal", () => ({ getStaffUser: async () => state.user }));
vi.mock("@opennextjs/cloudflare", () => ({ getCloudflareContext: async () => ({ env: { MEDIA: state.bucket } }) }));
vi.mock("@/db", () => ({
  getDb: async () => ({
    insert: () => ({ values: (row: unknown) => ({ onConflictDoUpdate: async () => void state.rows.push(row) }) }),
  }),
}));

const { POST } = await import("./route");

const owner: StaffUser = { id: "u", name: "n", email: "e@x.y", role: "owner" };
const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52, 0, 0, 3, 0x20, 0, 0, 2, 0x58, 8, 2, 0, 0, 0]);
const upload = (data: BlobPart, headers: Record<string, string> = {}) => {
  const body = new FormData();
  body.set("file", new File([data], "photo.webp"));
  body.set("width", "99999"); // client-sent dimensions are ignored
  return POST(new Request("http://localhost/api/media", { method: "POST", body, headers }));
};

beforeEach(() => {
  state.user = owner;
  state.bucket = { put: vi.fn(async () => ({})) };
  state.rows = [];
});

describe("POST /api/media", () => {
  it("stores a valid photo under its content hash with server-read dimensions", async () => {
    const res = await upload(pngBytes);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { key: string };
    expect(body).toMatchObject({ width: 800, height: 600, src: `/media/${body.key}` });
    expect(body.key).toMatch(/^[0-9a-f]{64}-800x600\.png$/);
    expect(state.bucket!.put).toHaveBeenCalledWith(body.key, expect.any(Uint8Array), { httpMetadata: { contentType: "image/png" } });
    expect(state.rows).toHaveLength(1);
  });

  it("rejects a signed-out request", async () => {
    state.user = null;
    expect((await upload(pngBytes)).status).toBe(401);
    expect(state.bucket!.put).not.toHaveBeenCalled();
  });

  it("rejects a cross-site request", async () => {
    expect((await upload(pngBytes, { "sec-fetch-site": "cross-site" })).status).toBe(403);
  });

  it("answers 503 when the bucket is not bound", async () => {
    state.bucket = undefined;
    expect((await upload(pngBytes)).status).toBe(503);
  });

  it("rejects a file whose bytes are not jpeg, png or webp", async () => {
    expect((await upload("<svg xmlns='http://www.w3.org/2000/svg'/>")).status).toBe(415);
    expect((await upload(new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 1, 0, 1, 0]))).status).toBe(415);
    expect(state.bucket!.put).not.toHaveBeenCalled();
  });

  it("rejects a file over 5 MB", async () => {
    const big = new Uint8Array(5 * 1024 * 1024 + 1);
    big.set(pngBytes);
    expect((await upload(big)).status).toBe(413);
    expect(state.bucket!.put).not.toHaveBeenCalled();
  });

  it("rejects a request without a file", async () => {
    const res = await POST(new Request("http://localhost/api/media", { method: "POST", body: new FormData() }));
    expect(res.status).toBe(400);
  });
});
