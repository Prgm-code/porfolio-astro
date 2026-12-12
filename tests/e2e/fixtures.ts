import { test as base } from "@playwright/test";

export { expect } from "@playwright/test";
export const forecastUrl =
  "https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=-41.4693&lon=-72.9424";

export function forecast(time: string, mm: number) {
  return {
    properties: {
      timeseries: [
        {
          time,
          data: { next_1_hours: { details: { precipitation_amount: mm } } },
        },
      ],
    },
  };
}

// Tests do not depend on a real forecast or send traffic to MET Norway.
export const test = base.extend({
  page: async ({ page }, use) => {
    await page.route("https://api.met.no/**", (route) =>
      route.fulfill({ json: forecast("2026-06-21T16:00:00Z", 0) }),
    );
    await use(page);
  },
});
