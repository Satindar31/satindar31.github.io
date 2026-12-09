import { readFile, writeFile } from "node:fs/promises";
import { parse } from "parse5";
import subsetFont from "subset-font";

function textContent(node) {
  if (node.nodeName === "#text") return node.value;
  if (node.nodeName === "script" || node.nodeName === "style") return "";
  return node.childNodes?.map(textContent).join("") ?? "";
}

export default function embedHomepageFont() {
  return {
    name: "embed-homepage-font",
    hooks: {
      "astro:build:done": async ({ dir }) => {
        const homepage = new URL("index.html", dir);
        const html = await readFile(homepage, "utf8");
        const fontReference = /url\(["']?\/fonts\/instrument-sans\.woff2["']?\)/;
        if (!fontReference.test(html)) {
          throw new Error("The homepage's inline CSS must reference Instrument Sans.");
        }

        const document = parse(html);
        const root = document.childNodes.find((node) => node.nodeName === "html");
        const body = root.childNodes.find((node) => node.nodeName === "body");
        const font = await readFile(new URL("fonts/instrument-sans.woff2", dir));
        const subset = await subsetFont(font, textContent(body), { targetFormat: "woff2" });
        const fontURL = `url(data:font/woff2;base64,${subset.toString("base64")})`;

        await writeFile(homepage, html.replace(fontReference, fontURL));
      },
    },
  };
}
