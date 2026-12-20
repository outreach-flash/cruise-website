import { expect, test } from "@playwright/test";

// No credentials needed: these prove an anonymous visitor never reaches the admin.
const PROTECTED = ["/admin", "/admin/experiences", "/admin/bookings", "/admin/staff"];

for (const path of PROTECTED) {
  test(`${path} sends an anonymous visitor to the login page`, async ({ page }) => {
    await page.goto(path);
    await expect(page).toHaveURL(/\/admin\/login/);
  });
}

test("login page asks for email and password", async ({ page }) => {
  await page.goto("/admin/login");
  await expect(page.getByLabel(/email/i)).toBeVisible();
  await expect(page.getByLabel(/password/i)).toBeVisible();
});

test("the media upload endpoint refuses an anonymous request", async ({ request }) => {
  const res = await request.post("/api/media", { multipart: { file: { name: "x.png", mimeType: "image/png", buffer: Buffer.from("not an image") } } });
  expect([401, 403, 404]).toContain(res.status());
});
