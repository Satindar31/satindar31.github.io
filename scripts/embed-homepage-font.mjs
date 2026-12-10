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
        const fontFace = html.match(/@font-face\s*\{[^}]+\}/g)?.find((rule) => fontReference.test(rule));
        if (!fontFace) {
          throw new Error("The homepage's inline CSS must reference Instrument Sans.");
        }
        const bodyEnd = "</body>";
        if (!html.includes(bodyEnd)) {
          throw new Error("The homepage must have a closing body tag for the embedded font stylesheet.");
        }

        const document = parse(html);
        const root = document.childNodes.find((node) => node.nodeName === "html");
        const body = root.childNodes.find((node) => node.nodeName === "body");
        const font = await readFile(new URL("fonts/instrument-sans.woff2", dir));
        const subset = await subsetFont(font, textContent(body), {
          targetFormat: "woff2",
          variationAxes: { wght: { min: 400, max: 650 } },
          // Keep standard shaping and kerning. The homepage uses the default numeral style.
          keepFeatures: ["ccmp", "kern", "liga", "locl", "mark", "mkmk"],
        });
        const fontURL = `url(data:font/woff2;base64,${subset.toString("base64")})`;
        const stylesheet = fontFace.split(fontReference).map(encodeURIComponent).join(fontURL);

        // Send the layout and text first so the browser can paint while the font arrives.
        const optimized = html
          .replace(fontFace, "")
          .replace(bodyEnd, `<link rel="stylesheet" href="data:text/css,${stylesheet}">${bodyEnd}`);
        await writeFile(homepage, optimized);
      },
    },
  };
}
