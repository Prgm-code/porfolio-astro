import { expect, test } from "./fixtures";

const routes = [
  { path: "/", lang: "es", canonical: "https://prgm.cl/" },
  { path: "/en/", lang: "en", canonical: "https://prgm.cl/en/" },
  {
    path: "/proyectos/",
    lang: "es",
    canonical: "https://prgm.cl/proyectos/",
  },
  {
    path: "/en/proyectos/",
    lang: "en",
    canonical: "https://prgm.cl/en/proyectos/",
  },
  {
    path: "/proyectos/chronus/",
    lang: "es",
    canonical: "https://prgm.cl/proyectos/chronus/",
  },
  {
    path: "/en/proyectos/chronus/",
    lang: "en",
    canonical: "https://prgm.cl/en/proyectos/chronus/",
  },
  {
    path: "/proyectos/vlm360/",
    lang: "es",
    canonical: "https://prgm.cl/proyectos/vlm360/",
  },
  {
    path: "/en/proyectos/vlm360-v2/",
    lang: "en",
    canonical: "https://prgm.cl/en/proyectos/vlm360-v2/",
  },
  {
    path: "/en/proyectos/rel/",
    lang: "en",
    canonical: "https://prgm.cl/en/proyectos/rel/",
  },
] as const;

for (const route of routes) {
  test(`${route.path} exposes localized SEO and semantic structure`, async ({
    page,
  }) => {
    await page.addInitScript(() => localStorage.setItem("prgm:lang", "es"));
    const errors: string[] = [];
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text());
    });

    const response = await page.goto(route.path);
    expect(response?.status()).toBe(200);
    await expect(page.locator("html")).toHaveAttribute("lang", route.lang);
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      route.canonical,
    );
    await expect(page.locator('link[hreflang="es-CL"]')).toHaveCount(1);
    await expect(page.locator('link[hreflang="en-US"]')).toHaveCount(1);
    await expect(page.locator('link[hreflang="x-default"]')).toHaveCount(1);
    await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute(
      "content",
      "summary_large_image",
    );
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
      "content",
      "https://prgm.cl/og-image.png",
    );

    const jsonLd = await page
      .locator('script[type="application/ld+json"]')
      .textContent();
    expect(() => JSON.parse(jsonLd || "")).not.toThrow();
    expect(errors).toEqual([]);
  });
}

for (const prefix of ["/", "/en/"]) {
  test(`${prefix} features Nimbo and Cuadernos with working galleries`, async ({
    page,
  }) => {
    await page.goto(prefix);
    const items = page.locator("[data-showcase-item]");
    for (const [index, slug, title, url] of [
      [0, "nimbo", "Nimbo.email", "https://nimbo.email/"],
      [1, "cuadernos", "Cuadernos", "https://cuadernos.online/"],
    ] as const) {
      const item = items.nth(index);
      await expect(item.locator("h3")).toHaveText(title);
      await expect(item.locator(".entry__index")).toContainText(
        prefix === "/" ? "Reciente" : "Recent",
      );
      await expect(item.locator(".entry__links a").first()).toHaveAttribute(
        "href",
        `${prefix}proyectos/${slug}/`,
      );
      await page.goto(`${prefix}proyectos/${slug}/`);
      await expect(page.locator("h1")).toHaveText(title);
      await expect(page.locator(".detail-site")).toHaveAttribute("href", url);
      const photos = page.locator(".detail img");
      await expect(photos).toHaveCount(3);
      for (const photo of await photos.all()) {
        await photo.scrollIntoViewIfNeeded();
        await photo.evaluate((img: HTMLImageElement) => img.decode());
      }
      await page.goto(prefix);
    }
  });

  test(`${prefix} keeps both VLM360 versions private`, async ({ page }) => {
    await page.goto(prefix);
    await expect(page.locator("#proyectos")).not.toContainText(/VLM360/i);
    await page.goto(`${prefix}proyectos/`);
    const cards = page
      .locator("[data-archive-item]")
      .filter({ hasText: "VLM360" });
    await expect(cards).toHaveCount(2);
    await expect(
      cards.locator('img, .stack-chip, a[target="_blank"]'),
    ).toHaveCount(0);
    for (const slug of ["vlm360", "vlm360-v2"]) {
      await page.goto(`${prefix}proyectos/${slug}/`);
      await expect(page.locator(".detail-private")).toBeVisible();
      await expect(
        page.locator(
          ".detail img, .detail-site, .detail-stack, .detail-points",
        ),
      ).toHaveCount(0);
    }
  });
}

test("public SEO, PWA and CV resources are available", async ({ request }) => {
  const resources = [
    "/robots.txt",
    "/sitemap-index.xml",
    "/sitemap-0.xml",
    "/site.webmanifest",
    "/site.en.webmanifest",
    "/og-image.png",
    "/favicon-mark.svg",
  ];

  for (const resource of resources) {
    const response = await request.get(resource);
    expect(response.status(), resource).toBe(200);
  }
});
