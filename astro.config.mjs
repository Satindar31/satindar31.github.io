import { defineConfig } from "astro/config";
import icon from "astro-icon";
import embedHomepageFont from "./scripts/embed-homepage-font.mjs";

// https://astro.build/config
export default defineConfig({
  site: "https://satindar.is-a.dev",
  build: { inlineStylesheets: "always" },
  scopedStyleStrategy: "class",
  integrations: [icon(), embedHomepageFont()],
});
