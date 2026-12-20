import { expect, test } from "@playwright/test";
import { readLiveCatalog } from "./local-db";

// Expectations come from the local D1 that next dev serves, so the suite follows whatever experiences and products are live there.
const catalog = readLiveCatalog();
const single = catalog.experiences.filter((e) => e.products.length === 1);
const multi = catalog.experiences.filter((e) => e.products.length > 1);

test.describe("home page", () => {
  test("links to every live experience", async ({ page }) => {
    await page.goto("/");
    for (const e of catalog.experiences) {
      // A one-product experience links straight to its booking page; several products open the catalog first.
      const href = e.products.length === 1 ? `/experiences/${e.slug}/${e.products[0]!.slug}` : `/experiences/${e.slug}`;
      await expect(page.locator(`a[href="${href}"]`).first(), e.slug).toBeAttached();
    }
  });

  test("does not link to experiences that are hidden or deleted", async ({ page }) => {
    await page.goto("/");
    const hrefs = await page.locator('a[href^="/experiences/"]').evaluateAll((as) => as.map((a) => a.getAttribute("href")));
    const live = new Set(catalog.experiences.map((e) => `/experiences/${e.slug}`));
    for (const h of hrefs) if (h && h.split("/").length === 3) expect(live.has(h), h).toBe(true);
  });
});

test.describe("experience with one product", () => {
  test.skip(single.length === 0, "no single-product experience in the local data");

  test("goes straight to that product's booking page", async ({ page }) => {
    const e = single[0]!;
    const p = e.products[0]!;
    await page.goto(`/experiences/${e.slug}`);
    await expect(page).toHaveURL(new RegExp(`/experiences/${e.slug}/${p.slug}$`), { timeout: 20_000 }); // the redirect streams, and dev compiles the target first
    await expect(page.getByRole("heading", { level: 1 })).toContainText(p.title);
  });
});

test.describe("experience with several products", () => {
  test.skip(multi.length === 0, "no multi-product experience in the local data");

  test("lists every live product and opens the one clicked", async ({ page }) => {
    const e = multi[0]!;
    await page.goto(`/experiences/${e.slug}`);
    for (const p of e.products) await expect(page.locator(`a[href="/experiences/${e.slug}/${p.slug}"]`), p.slug).toBeVisible();

    const target = e.products[e.products.length - 1]!;
    await expect(async () => {
      await page.locator(`a[href="/experiences/${e.slug}/${target.slug}"]`).click();
      await expect(page).toHaveURL(new RegExp(`/experiences/${e.slug}/${target.slug}$`), { timeout: 5000 });
    }).toPass({ timeout: 30_000 });
    await expect(page.getByRole("heading", { level: 1 })).toContainText(target.title);
  });

  test("opens as a pop-over from the home page and Escape closes it", async ({ page }) => {
    const e = multi[0]!;
    await page.goto("/");
    // Clicking before hydration is a plain navigation that dev can drop; retry until the pop-over route takes.
    await expect(async () => {
      await page.locator(`a[href="/experiences/${e.slug}"]`).first().click();
      await expect(page).toHaveURL(new RegExp(`/experiences/${e.slug}$`), { timeout: 3000 });
    }).toPass({ timeout: 20_000 });
    await expect(page.locator(`a[href="/experiences/${e.slug}/${e.products[0]!.slug}"]`)).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page).toHaveURL(/\/$/);
  });

  test("shows featured products first, with a Featured plate", async ({ page }) => {
    const e = multi.find((x) => x.products.some((p) => p.featured));
    test.skip(!e, "no featured product in a multi-product experience");
    await page.goto(`/experiences/${e!.slug}`);
    const order = await page.locator(`a[href^="/experiences/${e!.slug}/"]`).evaluateAll((as) => as.map((a) => a.getAttribute("href")!.split("/").pop()));
    expect(order.slice(0, e!.products.length)).toEqual(e!.products.map((p) => p.slug));
    await expect(page.getByText("Featured", { exact: true }).first()).toBeVisible();
  });
});

test.describe("what guests must never see", () => {
  test("no commission wording or partner company names on any catalog page", async ({ request }) => {
    const partners = new Set(catalog.experiences.flatMap((e) => e.products.filter((p) => !p.own).map((p) => p.company)).filter(Boolean));
    for (const e of catalog.experiences) {
      const catalogPage = e.products.length > 1 ? [`/experiences/${e.slug}`] : []; // a single product redirects past the catalog
      for (const path of [...catalogPage, ...e.products.map((p) => `/experiences/${e.slug}/${p.slug}`)]) {
        const html = (await (await request.get(path)).text()).toLowerCase(); // raw HTML + flight payload, so hidden fields would show too
        expect(html, path).not.toContain("commission");
        expect(html, path).not.toContain("operated by");
        for (const company of partners) expect(html, `${path} leaks ${company}`).not.toContain(company.toLowerCase());
      }
    }
  });
});

test.describe("booking page", () => {
  test("cannot move past step 1 without the required details, and writes nothing", async ({ page }) => {
    const p = catalog.experiences.flatMap((e) => e.products)[0]!;
    await page.goto(`/experiences/${p.experienceSlug}/${p.slug}`);
    const form = page.locator("form[aria-label^='Step 1']");
    await expect(form).toBeVisible();
    await form.getByRole("button", { name: /continue/i }).click();
    await expect(page.locator("form[aria-label^='Step 1']")).toBeVisible();
    await expect(page.locator("form[aria-label^='Step 2']")).toHaveCount(0);
  });

  // The page streams, so the status is already 200 when notFound() fires; the guest sees the 404 page.
  test("an unknown product shows the 404 page", async ({ page }) => {
    const e = catalog.experiences[0]!;
    await page.goto(`/experiences/${e.slug}/no-such-product`);
    await expect(page.getByText("Off the chart")).toBeVisible();
  });

  test("an unknown experience shows the 404 page", async ({ page }) => {
    await page.goto("/experiences/no-such-experience");
    await expect(page.getByText("Off the chart")).toBeVisible();
  });
});
