import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

test("the homepage loads its styles and Instrument Sans without asset requests", async ({ page }) => {
  const requests: string[] = [];
  page.on("request", (request) => {
    if (["stylesheet", "font", "script"].includes(request.resourceType()) && /^https?:/.test(request.url())) {
      requests.push(request.url());
    }
  });

  await page.goto("/");
  const hasInstrumentSans = await page.evaluate(async () => {
    const fonts = await document.fonts.ready;
    return Array.from(fonts).some((font) => font.family.includes("Instrument Sans") && font.status === "loaded");
  });

  expect(hasInstrumentSans).toBe(true);
  expect(requests).toEqual([]);
  await expect(page.locator("script")).toHaveCount(0);
  await expect(page.locator('body > link[rel="stylesheet"]:last-child')).toHaveAttribute("href", /^data:text\/css,/);
});

test("the homepage follows the system color scheme on load and when it changes", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");

  const root = page.locator("html");
  await expect(root).toHaveCSS("color-scheme", "light dark");
  await expect(root).toHaveCSS("background-color", "rgb(24, 24, 22)");
  await expect(root).toHaveCSS("color", "rgb(240, 238, 232)");

  await page.emulateMedia({ colorScheme: "light" });
  await expect(root).toHaveCSS("background-color", "rgb(250, 249, 246)");
  await expect(root).toHaveCSS("color", "rgb(32, 33, 31)");
});

test("the homepage shows Ibrahim’s name and all contact and webring links", async ({ page }) => {
  await page.goto("/");

  await expect(page).toHaveTitle("Ibrahim Asif");
  await expect(page.getByRole("heading", { level: 1, name: "Ibrahim Asif" })).toBeVisible();
  await expect(page.getByRole("main").getByRole("img")).toHaveCount(0);

  const contactLinks = {
    "Email ibrahim@i.is-a.dev": "mailto:ibrahim@i.is-a.dev",
    "PGP public key Download": "/pgp.asc",
    "GitHub satindar31": "https://github.com/satindar31",
    Discord: "https://discord.com/users/713254655999868931",
    "X @satindar31": "https://twitter.com/satindar31",
  };

  for (const [name, href] of Object.entries(contactLinks)) {
    await expect(page.getByRole("link", { name, exact: true })).toHaveAttribute("href", href);
  }

  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("link", { name: "PGP public key Download", exact: true }).click(),
  ]);
  expect(download.suggestedFilename()).toBe("ibrahim-asif-pgp.asc");
  const publicKey = await readFile(await download.path(), "utf8");
  expect(publicKey).toMatch(/^-----BEGIN PGP PUBLIC KEY BLOCK-----\r?\n[\s\S]+\r?\n-----END PGP PUBLIC KEY BLOCK-----\s*$/);

  const webring = page.getByRole("navigation", { name: "horsering" }).getByRole("link");
  await expect(webring).toHaveCount(4);
  await expect(webring.nth(0)).toHaveAttribute("href", "https://horser.ing/prev/satindar");
  await expect(webring.nth(1)).toHaveText("horsering");
  await expect(webring.nth(1)).toHaveAttribute("href", "https://horser.ing");
  await expect(webring.nth(2)).toHaveText("🐴");
  await expect(webring.nth(2)).toHaveAccessibleName("Random site");
  await expect(webring.nth(2)).toHaveAttribute("href", "https://horser.ing/rand");
  await expect(webring.nth(3)).toHaveAttribute("href", "https://horser.ing/next/satindar");
});

const viewports = [
  { width: 1440, height: 900 },
  { width: 1280, height: 720 },
  { width: 390, height: 667 },
  { width: 320, height: 480 },
  { width: 320, height: 400 },
  { width: 667, height: 375 },
  { width: 568, height: 320 },
];

for (const viewport of viewports) {
  test(`the page fits the ${viewport.width} × ${viewport.height} viewport`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto("/");
    await page.evaluate(() => document.fonts.ready);

    await expect(page.getByRole("main")).toBeInViewport({ ratio: 1 });
    await expect(page.getByRole("contentinfo")).toBeInViewport({ ratio: 1 });

    const pageSize = await page.evaluate(() => ({
      width: document.documentElement.scrollWidth,
      height: document.documentElement.scrollHeight,
    }));
    expect(pageSize).toEqual(viewport);
  });
}
