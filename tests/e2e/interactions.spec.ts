import { expect, test, forecast, forecastUrl } from "./fixtures";

for (const locale of [
  {
    path: "/",
    successTitle: "Mensaje enviado",
    errorText: "No se pudo enviar",
  },
  {
    path: "/en/",
    successTitle: "Message sent",
    errorText: "Could not send",
  },
] as const) {
  test(`${locale.path} announces successful form submission`, async ({
    page,
  }) => {
    await page.addInitScript(() => localStorage.setItem("prgm:lang", "es"));
    await page.route("https://formspree.io/f/xbddooda", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: "{}",
      }),
    );
    await page.goto(locale.path);

    await page.locator("#name").fill("Test User");
    await page.locator("#email").fill("test@example.com");
    await page.locator("#message").fill("Automated portfolio verification");
    await page.locator(".contact-submit").click();

    const status = page.locator("#form-status");
    await expect(status).toBeVisible();
    await expect(status.locator("[data-status-title]")).toHaveText(
      locale.successTitle,
    );
    await expect(status).toBeFocused();
    await expect(page.locator("#name")).toHaveValue("");
  });

  test(`${locale.path} announces form errors and restores submission`, async ({
    page,
  }) => {
    await page.addInitScript(() => localStorage.setItem("prgm:lang", "es"));
    await page.route("https://formspree.io/f/xbddooda", (route) =>
      route.fulfill({
        status: 500,
        contentType: "application/json",
        body: "{}",
      }),
    );
    await page.goto(locale.path);

    await page.locator("#name").fill("Test User");
    await page.locator("#email").fill("test@example.com");
    await page.locator("#message").fill("Automated portfolio verification");
    await page.locator(".contact-submit").click();

    const status = page.locator("#form-status");
    await expect(status).toBeVisible();
    await expect(status).toContainText(locale.errorText);
    await expect(status).toHaveAttribute("role", "alert");
    await expect(status).toBeFocused();
    await expect(page.locator(".contact-submit")).toBeEnabled();
  });
}

test("content remains visible without JavaScript", async ({ browser }) => {
  const context = await browser.newContext({
    javaScriptEnabled: false,
    locale: "es-CL",
  });
  const page = await context.newPage();
  await page.goto("http://127.0.0.1:4323/");

  await expect(page.locator("h1")).toBeVisible();
  await expect(page.locator("#proyectos")).toBeVisible();
  await expect(page.locator("#stack")).toBeVisible();
  await expect(page.locator("#contacto")).toBeVisible();
  expect(
    await page
      .locator(".reveal")
      .first()
      .evaluate((element) => getComputedStyle(element).opacity),
  ).toBe("1");
  await context.close();
});

test("project previews do not rotate when reduced motion is requested", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(() => localStorage.setItem("prgm:lang", "es"));
  await page.goto("/");

  const firstCarousel = page.locator("[data-project-carousel]").first();
  await firstCarousel.hover();
  await page.waitForTimeout(1700);
  await expect(
    firstCarousel.locator("[data-project-slide]").first(),
  ).toHaveClass(/is-active/);
});

test("each featured project links to its detail page", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("prgm:lang", "es"));
  await page.goto("/");

  await page
    .locator('#proyectos .entry__links a[href="/proyectos/tiro-score/"]')
    .click();
  await expect(page).toHaveURL(/\/proyectos\/tiro-score\/$/);
  await expect(page.locator("h1")).toHaveText("Tiro Score");
  await expect(page.locator(".detail-stack")).toContainText("Convex");
  await expect(page.locator(".detail-next")).toHaveAttribute(
    "href",
    "/proyectos/misport/",
  );
});

test("Puerto Montt controls the light and rain independently of the visitor", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  await page.clock.setFixedTime(new Date("2026-06-21T16:12:00Z"));
  let calls = 0;
  await page.route(forecastUrl, (route) => {
    calls++;
    return route.fulfill({ json: forecast("2026-06-21T16:00:00Z", 1.4) });
  });
  await page.goto("/");
  const root = page.locator("html");
  const weather = page.getByRole("button", { name: "Lluvia", exact: true });
  const theme = page.locator("[data-theme-toggle]");
  await expect(page.locator(".conditions span")).toHaveText(
    "Paisaje según el pronóstico de MET Norway · CC BY 4.0",
  );
  await expect(root).toHaveAttribute("data-theme", "light");
  await expect(weather).toHaveAttribute("aria-pressed", "true");
  await expect(weather).toHaveText("");
  await expect(page.locator(".panorama .rain")).toHaveCSS("opacity", "1");
  await expect(page.locator(".rain .night")).toHaveCSS("opacity", "0");
  await weather.click();
  await expect(root).toHaveAttribute("data-weather", "clear");
  await expect(page.locator(".weather .sun")).toHaveCSS("opacity", "1");
  await theme.click();
  await expect(page.locator(".frame > .night")).toHaveCSS("opacity", "1");
  await page.reload();
  await expect(weather).toHaveAttribute("aria-pressed", "false");
  await expect(theme).toHaveAttribute("aria-pressed", "true");
  await page.locator(".lang-link").click();
  await expect(page).toHaveURL("/en/");
  await page.goto("/en/proyectos/chronus/");
  await expect(page.locator(".conditions span")).toHaveText(
    "Landscape based on forecasts by MET Norway · CC BY 4.0",
  );
  await expect(root).toHaveAttribute("data-theme", "dark");
  await expect(root).toHaveAttribute("data-weather", "clear");
  await page.getByRole("button", { name: "Restore automatic mode" }).click();
  await expect(root).toHaveAttribute("data-weather", "rain");
  await expect(root).toHaveAttribute("data-theme", "light");
  expect(calls).toBe(1);
});

test("restored pages respect changes and resets made elsewhere in the tab", async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date("2026-06-21T16:12:00Z"));
  await page.goto("/");
  const restore = () =>
    page.evaluate(() =>
      window.dispatchEvent(
        new PageTransitionEvent("pageshow", { persisted: true }),
      ),
    );
  await page.evaluate(() => {
    sessionStorage.setItem("prgm:theme", "dark");
    sessionStorage.setItem("prgm:weather", "rain");
  });
  await restore();
  await expect(page.locator("[data-theme-toggle]")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.locator("[data-weather-toggle]")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.locator("[data-auto]")).toBeVisible();
  await page.evaluate(() => {
    sessionStorage.removeItem("prgm:theme");
    sessionStorage.removeItem("prgm:weather");
  });
  await restore();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect(page.locator("html")).toHaveAttribute("data-weather", "clear");
  await expect(page.locator("[data-auto]")).toBeHidden();
});

test("a failed forecast does not disable solar time or manual choices", async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date("2026-06-21T05:30:00Z"));
  await page.emulateMedia({ colorScheme: "light", reducedMotion: "reduce" });
  await page.route(forecastUrl, (route) => route.abort());
  await page.goto("/");
  await expect(page.locator("[data-theme-toggle]")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  const toggle = page.locator("[data-weather-toggle]");
  await toggle.click();
  await expect(page.locator(".weather .cloud")).toHaveCSS("opacity", "1");
  await expect(page.locator(".panorama .rain")).toHaveCSS("opacity", "1");
  await expect(page.locator(".panorama .rain .night")).toHaveCSS(
    "opacity",
    "1",
  );
  await toggle.click();
  await expect(page.locator(".panorama .rain")).toHaveCSS("opacity", "0");
});

test("a late weather response respects the visitor's selection", async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date("2026-06-21T16:12:00Z"));
  const request = Promise.withResolvers<void>();
  await page.route(forecastUrl, async (route) => {
    await request.promise;
    await route.fulfill({ json: forecast("2026-06-21T16:00:00Z", 0) });
  });
  await page.goto("/");
  await page.locator("[data-weather-toggle]").click();
  request.resolve();
  await page.waitForFunction(() => localStorage.getItem("prgm:forecast"));
  await expect(page.locator("html")).toHaveAttribute("data-weather", "rain");
});

test("the studio shows the theme handler and full-screen T3 Code", async ({
  page,
}) => {
  await page.goto("/");
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator("#studio-lines")).toContainText("applyTheme(next)");
  const vertical = page.locator(".panorama .chat");
  await expect(vertical.locator(".assistant")).toContainText("T3 Code");
  await expect(vertical.locator(".preview, image")).toHaveCount(0);
  const bounds = await vertical.locator(".assistant").evaluate((node) => {
    const { x, y, width, height } = (node as SVGGElement).getBBox();
    return { x, y, width, height };
  });
  expect(bounds).toEqual({ x: 0, y: 0, width: 328, height: 369 });
});

for (const path of ["/", "/en/"]) {
  test(`${path} is the destination of the old cover links`, async ({
    page,
  }) => {
    for (const alias of ["paisaje", "proceso"]) {
      await page.goto(path + alias + "/");
      await expect(page).toHaveURL(path);
      await expect(page.locator("#hero .scene")).toBeVisible();
      await expect(page.locator('meta[name="robots"]')).not.toHaveAttribute(
        "content",
        /noindex/,
      );
    }
  });
  test(`${path} fits the introduction below the monitors on widescreen displays`, async ({
    page,
  }) => {
    await page.goto(path);
    await page.evaluate(() => document.fonts.ready);
    for (const [width, height] of [
      [640, 360],
      [1280, 720],
      [1366, 640],
      [1920, 1080],
      [1990, 1016],
      [2560, 1440],
    ]) {
      await page.setViewportSize({ width, height });
      const { monitorsBottom, textTop, textBottom } = await page
        .locator("#hero")
        .evaluate((hero) => {
          const bounds = (selector: string) =>
            hero.querySelector(selector)!.getBoundingClientRect();
          const intro = bounds(".intro");
          const caption = bounds(".caption");
          return {
            monitorsBottom: Math.max(
              bounds(".editor").bottom,
              bounds(".chat").bottom,
            ),
            textTop: Math.min(intro.top, caption.top),
            textBottom: Math.max(intro.bottom, caption.bottom),
          };
        });
      expect(textTop).toBeGreaterThan(monitorsBottom);
      expect(textBottom).toBeLessThan(height);
    }
  });
}

for (const path of ["/", "/en/"]) {
  test(`${path} keeps both monitor proportions and shows the whole setup`, async ({
    page,
  }) => {
    await page.goto(path);
    await page.evaluate(() => document.fonts.ready);
    for (const width of [390, 1024, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      const [frame, editor, chat] = await page
        .locator(
          "#hero .panorama, #hero .panorama .editor, #hero .panorama .chat",
        )
        .evaluateAll((nodes) =>
          nodes.map((node) => node.getBoundingClientRect().toJSON()),
        );
      expect(editor.width / editor.height).toBeCloseTo(16 / 9, 3);
      expect(chat.width / chat.height).toBeCloseTo(8 / 9, 3);
      expect(editor.width / chat.width).toBeCloseTo(1.5, 3);
      expect(editor.left).toBeGreaterThanOrEqual(frame.left);
      expect(editor.right).toBeLessThan(chat.left);
      expect(chat.right).toBeLessThanOrEqual(frame.right);
    }
  });
}
