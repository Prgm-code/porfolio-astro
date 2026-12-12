import { defineConfig } from "astro/config";
import sitemap from "@astrojs/sitemap";
import tailwindcss from "@tailwindcss/vite";

// https://astro.build/config
export default defineConfig({
  site: "https://prgm.cl",
  trailingSlash: "always",

  redirects: {
    "/paisaje/": "/",
    "/proceso/": "/",
    "/en/paisaje/": "/en/",
    "/en/proceso/": "/en/",
  },
  integrations: [
    sitemap({
      filter: (url) =>
        !/^\/(en\/)?(paisaje|proceso)\/$/.test(new URL(url).pathname),
      i18n: {
        defaultLocale: "es",
        locales: {
          es: "es-CL",
          en: "en-US",
        },
      },
    }),
  ],

  vite: {
    plugins: [tailwindcss()],
  },
});
