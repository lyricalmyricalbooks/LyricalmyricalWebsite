// Browser checks for the Design studio, against the local fixture (studio-fixture.html):
// the real Studio UI with an in-memory adminApi — no sign-in, no Firestore writes.
//   node scripts/studio-e2e.mjs            (starts its own Vite dev server)
//   STUDIO_URL=http://localhost:5173 node scripts/studio-e2e.mjs
//   CHROMIUM_PATH=/path/to/chrome …        (use an already installed Chromium)
//   STUDIO_SHOTS=dir …                     (save a screenshot per check)
//   STUDIO_SHARD=2/3 …                     (CI: run every third check, starting with the second; the checks are
//                                           independent, each opens its own page, so shards can run on separate machines)
import { chromium } from "playwright";
import { createServer } from "vite";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { listCovers } from "../.github/scripts/affected.mjs";

let server;
let base = process.env.STUDIO_URL;
if (!base) {
  server = await createServer({ server: { port: 0, strictPort: false }, logLevel: "error" });
  await server.listen();
  base = server.resolvedUrls.local[0].replace(/\/$/, "");
}
const shots = process.env.STUDIO_SHOTS;
if (shots) mkdirSync(shots, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });

// Warm-up visit: lets the dev server finish bundling dependencies (it reloads the page once when
// it discovers a new one), so no check runs against a half-reloaded page.
{
  const warm = await browser.newPage();
  await warm.goto(`${base}/studio-fixture.html`).catch(() => {});
  await warm.waitForSelector("[data-studio-editor]", { timeout: 60000 }).catch(() => {});
  await warm.waitForTimeout(2000);
  await warm.close();
}

const results = [];
const [shardNo, shardCount] = (process.env.STUDIO_SHARD || "1/1").split("/").map(Number);
if (!(shardCount >= 1 && shardNo >= 1 && shardNo <= shardCount)) throw new Error(`STUDIO_SHARD must look like 2/3, not ${process.env.STUDIO_SHARD}`);
let checkNo = 0;
// check() only lists a check; they run at the end, STUDIO_WORKERS at once (default 4), each in its own browser window.
// The long ones start first so no machine ends on a single slow check. A check that fails beside others gets one more
// go on its own at the end: only a check that also fails alone is a failure.
const queue = [];
const LONG = /^(every part's|Check every page|every Show on page)/;
async function check(name, viewport, run, query = "", prepare = null) {
  // STUDIO_ONLY="words" runs only the checks whose name contains those words (local iteration).
  if (process.env.STUDIO_ONLY && !name.includes(process.env.STUDIO_ONLY)) return;
  if (checkNo++ % shardCount !== shardNo - 1) return;
  queue.push({ name, viewport, run, query, prepare });
}
async function runCheck({ name, viewport, run, query, prepare }) {
  const started = Date.now();
  const page = await browser.newPage({ viewport });
  // Studio has two screens on the same draft (30 December 2026). A check whose name starts with "new screen" runs in the
  // new one; the rest keep proving the old one, which stays until the owner is happy.
  await page.addInitScript(screen => { try { if (!localStorage.getItem("studio-screen")) localStorage.setItem("studio-screen", screen); } catch { /* blocked */ } }, name.startsWith("new screen") ? "new" : "old");
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  try {
    if (prepare) await prepare(page);
    await page.goto(`${base}/studio-fixture.html${query}`);
    await page.waitForSelector("[data-studio-editor]", { timeout: 30000 });
    await run(page);
    if (errors.length) throw new Error(`page errors: ${errors.join(" | ")}`);
    // Any Studio button that opened nothing during the check (openTarget's reportDeadStudioLink) fails it.
    await page.waitForTimeout(100);
    const dead = await page.evaluate(() => window.__studioDeadLinks || []).catch(() => []);
    if (dead.length) throw new Error(`buttons opened nothing: ${dead.join(", ")}`);
    return { name, ok: true, ms: Date.now() - started };
  } catch (error) {
    // Keep Playwright's "waiting for <locator>" line so a CI failure names the element it waited for.
    const lines = String(error?.message || error).split("\n");
    const waited = lines.find(l => /waiting for/.test(l));
    return { name, ok: false, ms: Date.now() - started, error: [lines[0], waited?.trim()].filter(Boolean).join(" · ") };
  } finally {
    if (shots) await page.screenshot({ path: join(shots, name.replace(/\W+/g, "-") + ".png") }).catch(() => {});
    await page.close();
  }
}
const expectText = async (page, text, timeout = 5000) => page.getByText(text).first().waitFor({ timeout });
// One side panel: a part's settings take the page list's place. Show the list again (the Layout tab) when a check
// reads or uses it.
const showList = async page => {
  if (await page.locator('[data-studio-left="edit"]').count()) await page.locator(".studio-rail button").filter({ hasText: "Layout" }).first().click();
  await page.locator('[data-studio-left="structure"]').waitFor({ timeout: 5000 }).catch(() => {});
};
const expectList = async (page, text, timeout = 5000) => { await showList(page); await expectText(page, text, timeout); };
const calls = page => page.evaluate(() => window.__studioFixture.calls);
// A click in the preview opens the quick controls; More… opens the part's settings in the left panel.
const more = page => page.locator("[data-studio-quick]").getByRole("button", { name: "More…" }).click({ timeout: 8000 });
const mod = process.platform === "darwin" ? "Meta" : "Control";
const desktop = { width: 1440, height: 900 };

await check("preview connects with the unsaved design", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  const frame = page.frameLocator("iframe[title=\"Live preview\"]").first();
  await frame.getByText("Night Pages").first().waitFor({ timeout: 15000 });
});

await check("click in the preview: quick controls appear beside the part and the page list stays", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  const frame = page.frameLocator("iframe[title=\"Live preview\"]").first();
  const title = frame.locator(".fm-card-title").first();
  await title.waitFor({ timeout: 15000 });
  const size = () => title.evaluate(n => parseFloat(getComputedStyle(n).fontSize));
  const before = await size();
  await title.click();
  const quick = page.locator("[data-studio-quick]");
  await quick.waitFor({ timeout: 5000 });
  await page.locator('[data-studio-left="structure"]').waitFor({ timeout: 2000 });
  await quick.getByRole("button", { name: "Large" }).click();
  await page.waitForTimeout(600);
  if (!(await size() > before)) throw new Error("Large did not make the card title bigger");
  await quick.getByRole("button", { name: "Hide price" }).click();
  await frame.locator(".fm-card-price-wrap").first().waitFor({ state: "hidden", timeout: 5000 });
  await quick.getByRole("button", { name: "More…" }).click();
  await page.locator("[data-studio-element-inspector]").waitFor({ timeout: 5000 });
  if (await quick.count()) throw new Error("quick controls stayed over the preview after More…");
  await page.getByRole("button", { name: "Back" }).first().click();
  await title.click();
  await quick.waitFor({ timeout: 5000 });
  await title.press("Escape").catch(() => page.keyboard.press("Escape"));
  await quick.waitFor({ state: "detached", timeout: 5000 });
  // On the phone preview the size buttons change the phone size, never the computer one.
  await page.getByRole("button", { name: "Phone preview" }).click();
  await page.waitForTimeout(1500);
  const phone = await size();
  await title.click();
  await quick.waitFor({ timeout: 5000 });
  if (await quick.getByRole("button", { name: "Large" }).count()) {
    await quick.getByRole("button", { name: "Large" }).click();
    await page.waitForTimeout(600);
    if (!(await size() > phone)) throw new Error(`Large did not change the phone title size (${phone}px)`);
  } else throw new Error("the phone preview offered no size buttons for the card title");
});

await check("add section, undo, redo, save draft", desktop, async page => {
  await showList(page); await page.getByRole("button", { name: "Add section" }).first().click();
  await page.getByRole("button", { name: /^Newsletter/ }).first().click();
  await expectList(page, "Home · 1 section");
  await page.keyboard.press(`${mod}+z`);
  await expectList(page, "Home · 0 sections");
  await page.keyboard.press(`${mod}+Shift+z`);
  await expectList(page, "Home · 1 section");
  await page.getByRole("button", { name: "Save draft" }).click();
  await page.waitForFunction(() => window.__studioFixture.calls.some(c => c.method === "saveDesign"));
  const save = (await calls(page)).find(c => c.method === "saveDesign");
  if (save.args[1]?.publish) throw new Error("Save draft published the design");
  if (!save.args[0].design.heroPage.sections.some(s => s.type === "NewsletterSection")) throw new Error("saved draft is missing the new section");
});

await check("device switch keeps the real viewport width", desktop, async page => {
  await page.getByRole("button", { name: "Tablet preview" }).click();
  // The frame keeps the device's real CSS width (the preview is scaled to fit, never squeezed),
  // so the storefront inside switches to the matching breakpoint.
  const frameWidth = () => page.evaluate(() => document.querySelector(".studio-preview-frame")?.style.width);
  await page.waitForFunction(() => document.querySelector(".studio-preview-frame")?.style.width === "820px", null, { timeout: 5000 })
    .catch(async () => { throw new Error(`tablet frame is ${await frameWidth()}`); });
  await page.getByRole("button", { name: "Phone preview" }).click();
  await page.waitForFunction(() => document.querySelector(".studio-preview-frame")?.style.width === "390px", null, { timeout: 5000 })
    .catch(async () => { throw new Error(`phone frame is ${await frameWidth()}`); });
});

await check("desktop preview fits the canvas and zoom can show it at full size", desktop, async page => {
  const scale = () => page.evaluate(() => Number(document.querySelector(".studio-preview-frame")?.getAttribute("data-scale")));
  if (!(await scale() < 1)) throw new Error("the 1200px desktop preview was not scaled to fit the canvas");
  const zoom = page.getByRole("group", { name: "Preview zoom" });
  const readout = zoom.getByRole("button", { name: /Fit to screen, \d+%/ });
  await readout.click();
  await page.waitForFunction(() => document.querySelector(".studio-preview-frame")?.getAttribute("data-scale") === "1.000");
  if (!(await zoom.getByRole("button", { name: "Zoom in" }).isDisabled())) throw new Error("Zoom in should stop at real size");
  await zoom.getByRole("button", { name: "Zoom out" }).click();
  await page.waitForFunction(() => document.querySelector(".studio-preview-frame")?.getAttribute("data-scale") === "0.750");
  // Z goes back to Fit, \ folds both side panels so Fit grows, and \ again brings them back.
  await page.evaluate(() => document.activeElement?.blur?.());
  await page.keyboard.press("z");
  await page.waitForFunction(() => Number(document.querySelector(".studio-preview-frame")?.getAttribute("data-scale")) < 1);
  const before = await scale();
  await page.keyboard.press("Backslash");
  await page.waitForFunction(b => Number(document.querySelector(".studio-preview-frame")?.getAttribute("data-scale")) > b, before);
  if (!(await page.getByRole("button", { name: "Show the side panel" }).isVisible())) throw new Error("\\ did not fold the side panel");
  await page.keyboard.press("Backslash");
  await page.getByRole("button", { name: "Hide the side panel" }).waitFor();
});

await check("page picker searches pages, collections and books, and keeps the workspace", desktop, async page => {
  await page.getByRole("button", { name: "Theme settings" }).click();
  await page.getByRole("button", { name: "Page to edit" }).click();
  await page.getByRole("combobox", { name: "Find a page, collection or book" }).fill("paper");
  await page.keyboard.press("Enter");
  await page.waitForFunction(() => document.querySelector("[aria-label='Page to edit']")?.textContent?.includes("Paper Weather"));
  const pressed = await page.getByRole("button", { name: "Theme settings" }).getAttribute("aria-pressed");
  if (pressed !== "true") throw new Error("switching page left Theme settings");
  await page.waitForFunction(() => document.querySelector("iframe[title=\"Live preview\"]")?.getAttribute("src")?.includes("/books/paper-weather"));
});

await check("find anything opens a setting", desktop, async page => {
  await page.keyboard.press(`${mod}+k`);
  const search = page.getByRole("dialog").getByRole("combobox");
  await search.fill("announcement");
  await page.getByRole("option").first().waitFor({ state: "attached", timeout: 5000 });
  await page.keyboard.press("Enter");
  await page.getByRole("dialog").waitFor({ state: "detached", timeout: 5000 });
});

await check("find anything opens an element setting at the size being previewed", desktop, async page => {
  await page.getByRole("button", { name: "Phone preview" }).click();
  await page.waitForFunction(() => document.querySelector(".studio-preview-frame")?.style.width === "390px", null, { timeout: 5000 });
  await page.keyboard.press(`${mod}+k`);
  await page.getByRole("dialog").getByRole("combobox").fill("newsletter button padding top");
  await page.getByRole("option").first().waitFor({ state: "attached", timeout: 5000 });
  await page.keyboard.press("Enter");
  await page.locator('[data-style-key="regions.newsletterButtonMobilePaddingTop"]').first().waitFor({ state: "attached", timeout: 8000 });
  const width = await page.evaluate(() => document.querySelector(".studio-preview-frame")?.style.width);
  if (width !== "390px") throw new Error(`the preview left phone size (${width})`);
  // From desktop, a search that names "phone" opens the phone setting and the phone preview.
  await page.getByRole("button", { name: "Computer preview" }).click();
  await page.waitForFunction(() => document.querySelector(".studio-preview-frame")?.style.width === "1200px", null, { timeout: 5000 });
  // Content width: a column wider than the 1200px preview screen widens the screen so the change shows.
  await page.keyboard.press(`${mod}+k`);
  await page.getByRole("dialog").getByRole("combobox").fill("content width");
  await page.getByRole("option").first().waitFor({ state: "attached", timeout: 5000 });
  await page.keyboard.press("Enter");
  const widthSlider = page.locator('[data-style-key="containerWidth"] input[type="range"]').first();
  await widthSlider.waitFor({ state: "attached", timeout: 8000 });
  await widthSlider.evaluate((el) => {
    const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
    set.call(el, "1400"); el.dispatchEvent(new Event("input", { bubbles: true })); el.dispatchEvent(new Event("change", { bubbles: true }));
  });
  await page.waitForFunction(() => document.querySelector(".studio-preview-frame")?.style.width === "1920px" || document.querySelector(".studio-preview-frame")?.style.width === "1440px", null, { timeout: 5000 });
  await page.getByLabel("Desktop preview screen width").selectOption("1200");
  await page.waitForFunction(() => document.querySelector(".studio-preview-frame")?.style.width === "1200px", null, { timeout: 5000 });
  if (!(await page.locator("[data-width-note]").first().textContent())?.includes("fills the 1200px")) throw new Error("Content width did not explain that the column fills the preview screen");
  await page.keyboard.press(`${mod}+k`);
  await page.getByRole("dialog").getByRole("combobox").fill("newsletter button phone padding top");
  await page.getByRole("option").first().waitFor({ state: "attached", timeout: 5000 });
  await page.keyboard.press("Enter");
  await page.locator('[data-style-key="regions.newsletterButtonMobilePaddingTop"]').first().waitFor({ state: "attached", timeout: 8000 });
  await page.waitForFunction(() => document.querySelector(".studio-preview-frame")?.style.width === "390px", null, { timeout: 5000 });
});

await check("find anything offers commands for the selected section, recent picks and > commands", desktop, async page => {
  await showList(page); await page.getByRole("button", { name: "Add section" }).first().click();
  await page.getByRole("button", { name: /^Newsletter/ }).first().click();
  await page.getByRole("button", { name: "Close settings" }).waitFor({ timeout: 5000 });
  await page.keyboard.press(`${mod}+k`);
  const dialog = page.getByRole("dialog");
  await dialog.getByText("For what you selected").waitFor({ timeout: 5000 });
  await dialog.getByRole("combobox").fill("hide");
  await dialog.getByRole("option", { name: /Hide this section/ }).first().click();
  await dialog.waitFor({ state: "detached", timeout: 5000 });
  await page.keyboard.press(`${mod}+k`);
  await page.getByRole("dialog").getByRole("option", { name: /Show this section/ }).first().waitFor({ timeout: 5000 });
  await page.getByRole("dialog").getByRole("combobox").fill("> phone");
  const options = page.getByRole("dialog").getByRole("option");
  await options.first().waitFor({ timeout: 5000 });
  const kinds = await options.locator(".studio-find-kind").allTextContents();
  if (kinds.some(k => !/^(do|go to)$/i.test(k.trim()))) throw new Error(`> showed non-commands: ${kinds.join(", ")}`);
  await page.keyboard.press("Enter");
  await page.waitForFunction(() => document.querySelector(".studio-preview-frame")?.style.width === "390px", null, { timeout: 5000 });
  await page.keyboard.press(`${mod}+k`);
  await page.getByRole("dialog").getByText("Recent").waitFor({ timeout: 5000 });
});

await check("clicking a section in the preview opens its settings", desktop, async page => {
  await showList(page); await page.getByRole("button", { name: "Add section" }).first().click();
  await page.getByRole("button", { name: /^Newsletter/ }).first().click();
  await page.getByRole("button", { name: "Close settings" }).click();
  await page.locator('[data-studio-left="structure"]').waitFor({ timeout: 5000 });
  await expectText(page, "Preview connected", 30000);
  // Studio sends its click-to-edit maps shortly after the preview connects.
  await page.waitForTimeout(1500);
  const frame = page.frameLocator("iframe[title=\"Live preview\"]").first();
  await frame.locator("[data-fm-section]").first().click({ position: { x: 8, y: 8 }, timeout: 15000 });
  await more(page);
  await page.getByRole("button", { name: "Close settings" }).waitFor({ timeout: 8000 });
});

await check("a slow preview never clears what the owner selected", desktop, async page => {
  await showList(page); await page.getByRole("button", { name: "Add section" }).first().click();
  await page.getByRole("button", { name: /^Newsletter/ }).first().click();
  await page.getByRole("button", { name: "Close settings" }).waitFor({ timeout: 5000 });
  await expectText(page, "Preview connected", 30000);
  await page.waitForTimeout(1500);
  if (!(await page.getByRole("button", { name: "Close settings" }).count())) throw new Error("the section was deselected when the preview connected");
}, "", page => page.route(/preview=true/, async route => { await new Promise(r => setTimeout(r, 5000)); await route.continue(); }));

await check("page structure lists the header, follows the pointer and opens the bag", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  const panel = page.locator(".studio-structure");
  await panel.locator("summary", { hasText: "Header" }).click();
  const masthead = panel.getByRole("button", { name: /^Masthead/ }).first();
  await masthead.waitFor({ timeout: 15000 });
  await masthead.hover();
  const frame = page.frameLocator("iframe[title=\"Live preview\"]").first();
  await frame.locator("[data-studio-overlay]", { hasText: "Masthead" }).first().waitFor({ state: "visible", timeout: 5000 });
  await panel.locator("summary", { hasText: "Pop-ups" }).click();
  await panel.getByRole("button", { name: "Open in preview" }).first().click();
  await frame.locator("[role=dialog][data-studio-label='Cart drawer']").waitFor({ state: "visible", timeout: 8000 });
  await panel.getByRole("button", { name: /^Shopping bag/ }).click();
  // Its settings take the page list's place in the one side panel.
  await page.locator('[data-studio-left="edit"]').waitFor({ timeout: 5000 }).catch(() => { throw new Error("Shopping bag did not open its settings"); });
});

await check("Back returns to where you were after a Find jump, and the path shows the workspace", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  const crumbs = () => page.locator("[data-studio-breadcrumb] .studio-crumbs").innerText().then(t => t.replace(/\s+/g, " ").trim());
  const pressed = name => page.locator(`nav[aria-label="Studio workspaces"] button[aria-label="${name}"]`).getAttribute("aria-pressed");
  const back = page.locator("[data-studio-back]");
  if (!(await back.isDisabled())) throw new Error("Back is enabled before the owner has gone anywhere");
  if (!(await crumbs()).startsWith("Page layout")) throw new Error(`the path does not start with the workspace: ${await crumbs()}`);
  await page.waitForTimeout(1000);
  await page.keyboard.press(`${mod}+k`);
  await page.getByRole("dialog").getByRole("combobox").fill("announcement");
  await page.getByRole("option").first().waitFor({ state: "attached", timeout: 5000 });
  await page.keyboard.press("Enter");
  await page.getByRole("dialog").waitFor({ state: "detached", timeout: 5000 });
  // Find opens the Header & announcement bar settings: the path names them, and Back returns to the page.
  await page.waitForFunction(() => /^Theme settings › Header & announcement bar/.test((document.querySelector("[data-studio-breadcrumb] .studio-crumbs")?.textContent || "").replace(/\s+/g, " ").trim()), null, { timeout: 5000 })
    .catch(async () => { throw new Error(`the path does not name the part Find opened: ${await crumbs()}`); });
  if (await back.isDisabled()) throw new Error("Back stayed disabled after a Find jump");
  await page.waitForTimeout(900);
  await back.click();
  await page.waitForFunction(() => /^Page layout › Home$/.test((document.querySelector("[data-studio-breadcrumb] .studio-crumbs")?.textContent || "").replace(/\s+/g, " ").trim()), null, { timeout: 5000 })
    .catch(async () => { throw new Error(`Back did not return to Page layout › Home: ${await crumbs()}`); });
  if ((await pressed("Page layout")) !== "true") throw new Error("Back did not keep Page layout on the rail");
  if (!await back.isDisabled()) throw new Error("Back is still enabled with nowhere left to go");
  // A rail change is a jump too; Alt+Left (from the keyboard) returns from it, and the path names the workspace.
  await page.waitForTimeout(900);
  await page.locator('nav[aria-label="Studio workspaces"] button[aria-label="Theme settings"]').click();
  await page.waitForFunction(() => (document.querySelector("[data-studio-breadcrumb] .studio-crumbs")?.textContent || "").trim() === "Theme settings", null, { timeout: 5000 })
    .catch(async () => { throw new Error(`the path does not name Theme settings: ${await crumbs()}`); });
  await page.waitForTimeout(900);
  await page.keyboard.press("Alt+ArrowLeft");
  await page.waitForFunction(() => /^Page layout › Home$/.test((document.querySelector("[data-studio-breadcrumb] .studio-crumbs")?.textContent || "").replace(/\s+/g, " ").trim()), null, { timeout: 5000 })
    .catch(async () => { throw new Error(`Alt+Left did not go back: ${await crumbs()}`); });
  if ((await pressed("Page layout")) !== "true") throw new Error("Alt+Left did not reopen Page layout on the rail");
});

await check("Back closes a page part opened by clicking the preview", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  const frame = page.frameLocator("iframe[title=\"Live preview\"]").first();
  const crumbs = () => page.locator("[data-studio-breadcrumb] .studio-crumbs").innerText().then(t => t.replace(/\s+/g, " ").trim());
  await page.waitForTimeout(1000);
  await frame.locator("header [data-studio-copy='navSearch']").first().click({ timeout: 15000 });
  await more(page);
  await page.locator("[data-studio-element-inspector]").waitFor({ timeout: 8000 });
  if (!/^Page layout › Home › \S/.test(await crumbs())) throw new Error(`the path does not name the clicked part: ${await crumbs()}`);
  await page.waitForTimeout(900);
  await page.locator("[data-studio-back]").click();
  await page.locator('[data-studio-left="structure"]').waitFor({ timeout: 5000 });
  if ((await crumbs()) !== "Page layout › Home") throw new Error(`Back left the path at: ${await crumbs()}`);
});

await check("one panel: Theme settings and a part take the page list's place, and Back returns to it", desktop, async page => {
  await page.getByRole("button", { name: "Theme settings", exact: true }).first().click();
  await page.locator(".studio-inspector").getByRole("heading", { name: "Whole site" }).waitFor({ timeout: 5000 });
  if (await page.locator(".studio-sidebar").isVisible()) throw new Error("the page list still shows beside Theme settings");
  if ((await page.locator(".studio-inspector:visible").count()) !== 1) throw new Error("more than one settings panel shows");
  // Back (← Home) returns to the page list; a new section opens in the same panel, and Layout brings the list back.
  await page.locator(".studio-settings-head .studio-back").first().click();
  await page.locator('[data-studio-left="structure"]').waitFor({ timeout: 5000 });
  await page.locator(".studio-sidebar").getByRole("button", { name: "Add section" }).first().click();
  await page.getByRole("button", { name: /^Newsletter/ }).first().click();
  await page.getByRole("button", { name: "Back to Home" }).waitFor({ timeout: 5000 });
  await page.locator(".studio-rail button").filter({ hasText: "Layout" }).first().click();
  await page.locator('[data-studio-left="structure"]').waitFor({ timeout: 5000 });
  await page.getByRole("button", { name: "Theme settings", exact: true }).first().click();
  await page.locator("[data-studio-whole-site=colors]").click();
  await page.locator('.studio-inspector [data-studio-panel="style:colors"]').waitFor({ timeout: 5000 });
});

await check("Theme settings lists the shop top to bottom, and the Where-is-it map jumps to a part", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  await page.getByRole("button", { name: "Theme settings", exact: true }).first().click();
  await page.getByText("Where is it on the shop?").first().waitFor({ timeout: 5000 });
  const titles = await page.locator(".studio-settings-heading h3").allTextContents();
  const want = ["Top of every page", "Shop & book pages", "Bag, checkout & accounts", "Custom pages & features", "Bottom of every page", "Pop-ups & notices"];
  if (JSON.stringify(titles.slice(0, want.length)) !== JSON.stringify(want)) throw new Error(`headings are ${titles.join(" | ")}`);
  const footerCards = await page.locator("section[aria-labelledby=studio-heading-bottom] .studio-category-card strong").allTextContents();
  if (!footerCards.includes("Footer & social links")) throw new Error(`Bottom of every page holds ${footerCards.join(", ")}`);
  const topCards = await page.locator("section[aria-labelledby=studio-heading-top] .studio-category-card strong").allTextContents();
  if (!topCards.includes("Logo & wordmark")) throw new Error(`Top of every page holds ${topCards.join(", ")}`);
  await page.getByRole("button", { name: "Jump to Bottom of every page" }).click();
  await page.waitForFunction(() => {
    const heading = document.getElementById("studio-heading-bottom");
    const scroller = document.querySelector(".studio-settings-body");
    if (!heading || !scroller) return false;
    const h = heading.getBoundingClientRect(), s = scroller.getBoundingClientRect();
    return h.top >= s.top - 2 && h.top < s.top + s.height / 2;
  }, null, { timeout: 5000 });
});

await check("Page layout: Style / Words on a part open its settings, and Help opens the guide", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  const panel = page.locator(".studio-structure");
  await panel.locator("summary", { hasText: "Header" }).click();
  await panel.getByRole("button", { name: /^Header/ }).first().waitFor({ timeout: 15000 });
  await panel.getByRole("button", { name: "Words for Header", exact: true }).click();
  await page.locator("[data-studio-settings-inspector=text]").waitFor({ timeout: 5000 });
  await page.getByRole("button", { name: "Page layout", exact: true }).first().click();
  const headerGroup = panel.locator("summary", { hasText: "Header" });
  if (!(await panel.getByRole("button", { name: "Style settings for Header", exact: true }).isVisible().catch(() => false))) await headerGroup.click();
  await panel.getByRole("button", { name: "Style settings for Header", exact: true }).click();
  await page.locator("[data-studio-panel=style-focus]").waitFor({ timeout: 5000 });
  await page.getByRole("button", { name: "Page layout", exact: true }).first().click();
  await page.getByRole("button", { name: "Help, tips and shortcuts" }).click();
  const helpDialog = page.getByRole("dialog", { name: "Help & keyboard shortcuts" });
  await helpDialog.waitFor({ timeout: 5000 });
  await helpDialog.getByText("How Studio works").waitFor({ timeout: 5000 });
});

await check("a page part opens in the inspector with its words, and an edit shows in the preview", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  const panel = page.locator(".studio-structure");
  await panel.locator("summary", { hasText: "Header" }).click();
  await panel.getByRole("button", { name: /^Header/ }).first().click();
  const inspector = page.locator("[data-studio-element-inspector]");
  await inspector.waitFor({ timeout: 5000 });
  await inspector.getByRole("tab", { name: "Words" }).waitFor({ timeout: 5000 });
  await inspector.getByRole("tab", { name: "Style" }).waitFor({ timeout: 5000 });
  await inspector.getByRole("tab", { name: "Words" }).click();
  const fields = inspector.locator(".studio-copy-field input");
  let edited = null;
  for (let i = 0; i < await fields.count(); i++) {
    const value = await fields.nth(i).inputValue();
    if (value.length >= 3 && !value.includes("{")) { edited = { i, value }; break; }
  }
  if (!edited) throw new Error("no plain word to edit in the Header words");
  await fields.nth(edited.i).fill(edited.value + " Zq");
  const frame = page.frameLocator("iframe[title=\"Live preview\"]").first();
  await frame.getByText(edited.value + " Zq").first().waitFor({ state: "attached", timeout: 8000 });
  await page.getByRole("button", { name: "Undo (Ctrl+Z)" }).click();
  if ((await fields.nth(edited.i).inputValue()) !== edited.value) throw new Error("Undo did not restore the word");
  await page.keyboard.press("Escape");
  await page.locator('[data-studio-left="structure"]').waitFor({ timeout: 5000 });
});

await check("a section's Style, Layout and Visibility tabs save its look", desktop, async page => {
  await showList(page); await page.getByRole("button", { name: "Add section" }).first().click();
  await page.getByRole("button", { name: /^Newsletter/ }).first().click();
  const tabs = page.getByRole("tablist", { name: "Section settings" });
  for (const name of ["Content", "Style", "Layout", "Visibility"]) await tabs.getByRole("tab", { name }).waitFor({ timeout: 5000 });
  await tabs.getByRole("tab", { name: "Visibility" }).click();
  await page.getByRole("switch", { name: "Hide on tablets", exact: true }).waitFor({ timeout: 5000 });
  await tabs.getByRole("tab", { name: "Style" }).click();
  await page.locator("[data-section-style-key=bgColor] input:not([type=color])").fill("#112233");
  await page.getByRole("button", { name: "Save draft" }).click();
  await page.waitForFunction(() => window.__studioFixture.calls.some(c => c.method === "saveDesign"));
  const saved = (await calls(page)).filter(c => c.method === "saveDesign").pop();
  const section = saved.args[0].design.heroPage.sections.find(s => s.type === "NewsletterSection");
  if (section?.settings?.bgColor !== "#112233") throw new Error(`saved bgColor is ${section?.settings?.bgColor}`);
  await page.getByRole("button", { name: "Reset Solid colour" }).click();
  if (await page.getByRole("button", { name: "Reset Solid colour" }).count()) throw new Error("Reset did not clear the colour");
});

await check("link and book pickers save the same strings as typed links", desktop, async page => {
  await showList(page); await page.getByRole("button", { name: "Add section" }).first().click();
  await page.getByRole("button", { name: /^Image with Text/ }).first().click();
  await page.getByRole("button", { name: "Choose link: CTA link" }).click();
  await page.getByRole("combobox", { name: "Find a page, category or book" }).fill("about");
  await page.keyboard.press("Enter");
  await page.getByLabel("CTA link (address)").waitFor({ timeout: 5000 });
  if ((await page.getByLabel("CTA link (address)").inputValue()) !== "/page/about") throw new Error("the picked page did not fill the link");
  await showList(page); await page.getByRole("button", { name: "Add section" }).first().click();
  await page.getByRole("button", { name: /^Showcase Product Grid/ }).first().click();
  await page.getByLabel("Which books").selectOption("manual");
  await page.getByRole("button", { name: /^Add a book: / }).click();
  await page.getByRole("combobox", { name: "Find a book to add" }).fill("paper");
  await page.keyboard.press("Enter");
  await page.getByRole("button", { name: "Save draft" }).click();
  await page.waitForFunction(() => window.__studioFixture.calls.some(c => c.method === "saveDesign"));
  const saved = (await calls(page)).filter(c => c.method === "saveDesign").pop();
  const sections = saved.args[0].design.heroPage.sections;
  const banner = sections.find(s => s.type === "ImageWithTextSection");
  if (banner?.settings?.ctaUrl !== "/page/about") throw new Error(`saved ctaUrl is ${banner?.settings?.ctaUrl}`);
  const grid = sections.find(s => s.type === "ProductShowcaseGridSection");
  if (grid?.settings?.productSource !== "manual" || grid?.settings?.manualSlugs !== "paper-weather") throw new Error(`saved grid source ${grid?.settings?.productSource} / ${grid?.settings?.manualSlugs}`);
  // The preview shows only the picked book.
  const frame = page.frameLocator("iframe[title=\"Live preview\"]").first();
  await frame.locator("[data-fm-section] .fm-card-title", { hasText: "Paper Weather" }).first().waitFor({ timeout: 15000 });
  if (await frame.locator("[data-fm-section] .fm-card-title", { hasText: "Night Pages" }).count()) throw new Error("the grid still shows a book that was not picked");
});

await check("right-click a section to move it to another page, and Undo brings it back", desktop, async page => {
  await showList(page); await page.getByRole("button", { name: "Add section" }).first().click();
  await page.getByRole("button", { name: /^Newsletter/ }).first().click();
  await expectList(page, "Home · 1 section");
  await page.locator(".studio-outline .studio-tree-row").first().click({ button: "right" });
  await page.getByRole("button", { name: "Move to another page…" }).click();
  const dialog = page.getByRole("dialog", { name: /Move section to another page/ });
  await dialog.getByLabel("Page").selectOption({ label: "About" });
  await dialog.getByRole("button", { name: "Move", exact: true }).click();
  await expectList(page, "Home · 0 sections");
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expectList(page, "Home · 1 section");
});

await check("pick several sections and hide them together", desktop, async page => {
  for (let i = 0; i < 2; i++) {
    await showList(page); await page.getByRole("button", { name: "Add section" }).first().click();
    await page.getByRole("button", { name: /^Newsletter/ }).first().click();
  }
  await expectList(page, "Home · 2 sections");
  const labels = page.locator(".studio-outline .studio-tree-row > .studio-tree-label");
  await labels.nth(0).click({ modifiers: [mod] });
  await labels.nth(1).click({ modifiers: [mod] });
  const bar = page.getByRole("toolbar", { name: "Selected sections" });
  await bar.getByText("2 selected").waitFor({ timeout: 5000 });
  await bar.getByRole("button", { name: "Hide" }).click();
  await page.waitForFunction(() => document.querySelectorAll(".studio-outline .studio-tree-row[data-hidden=true]").length === 2);
});

await check("Theme settings › Show on page selects that part, opening the bag when needed", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  await page.getByRole("button", { name: "Theme settings", exact: true }).first().click();
  await page.getByText("Where is it on the shop?").first().waitFor({ timeout: 5000 });
  await page.getByRole("button", { name: "Show Header & announcement bar on the page" }).click();
  await page.locator("[data-studio-element-inspector]").waitFor({ timeout: 10000 });
  await page.getByRole("button", { name: "Theme settings", exact: true }).first().click();
  await page.getByRole("button", { name: "Show Cart drawer (shopping bag) on the page" }).click();
  const frame = page.frameLocator("iframe[title=\"Live preview\"]").first();
  await frame.locator("[role=dialog][data-studio-label='Cart drawer']").waitFor({ state: "visible", timeout: 10000 });
  await page.locator("[data-studio-element-inspector][aria-label='Cart drawer settings']").waitFor({ timeout: 10000 });
});

await check("every Show on page button selects its part or opens its settings, never a dead end", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  const openHome = async () => {
    await page.getByRole("button", { name: "Theme settings", exact: true }).first().click();
    const back = page.getByRole("button", { name: /^(Whole site|Back to Whole site)$/ }).first();
    if (await back.isVisible().catch(() => false)) await back.click();
    await page.getByText("Where is it on the shop?").first().waitFor({ timeout: 5000 });
  };
  await openHome();
  const names = await page.getByRole("button", { name: /^Show .+ on the page$/ }).evaluateAll(els => els.map(e => e.getAttribute("aria-label")));
  // These parts always render on their page in the fixture, so they must open in the inspector.
  const mustSelect = ["Header & announcement bar", "Customer accounts", "Badges & shop labels", "Custom pages", "Checkout"];
  const outcomes = [];
  for (const name of names) {
    await openHome();
    await page.getByRole("button", { name, exact: true }).click();
    const title = name.replace(/^Show /, "").replace(/ on the page$/, "");
    const outcome = await Promise.race([
      page.locator("[data-studio-element-inspector]").waitFor({ timeout: 12000 }).then(() => "selected"),
      page.getByText(`${title} isn't showing on this page right now`).waitFor({ timeout: 12000 }).then(() => "settings"),
    ]).catch(() => "nothing");
    outcomes.push(`${title}: ${outcome}`);
    if (outcome === "nothing") throw new Error(`Show on page did nothing for ${title}`);
    if (mustSelect.some(m => title.startsWith(m)) && outcome !== "selected") throw new Error(`${title} opened its settings instead of the part`);
    if (outcome === "selected") await page.getByRole("button", { name: "Close settings" }).click().catch(() => {});
  }
  console.log("    " + outcomes.join(" · "));
});

await check("Show on page works when that custom page is already open", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  await page.getByRole("button", { name: "Page to edit" }).click();
  await page.getByRole("option", { name: /^About/ }).first().click();
  await expectText(page, "Preview connected", 30000);
  await page.getByRole("button", { name: "Theme settings", exact: true }).first().click();
  await page.getByRole("button", { name: /^Show Custom pages/ }).click();
  await page.locator("[data-studio-element-inspector]").waitFor({ timeout: 12000 });
  const picked = await page.getByRole("button", { name: "Page to edit" }).textContent();
  if (!/About/.test(picked || "")) throw new Error(`Page to edit changed to ${picked}`);
});

await check("long text groups open as short sub-sections", desktop, async page => {
  await page.getByRole("button", { name: "Text & labels", exact: true }).first().click();
  await page.getByRole("button", { name: /^Checkout/ }).first().click();
  await page.getByRole("button", { name: /^Pay button/ }).waitFor({ timeout: 5000 });
  await page.getByRole("button", { name: /^Payment didn’t work/ }).waitFor({ timeout: 5000 });
});

await check("page-only overrides are listed and can follow all pages", desktop, async page => {
  await page.getByRole("button", { name: "Theme settings" }).click();
  await page.getByRole("button", { name: "Page to edit" }).click();
  await page.getByRole("combobox", { name: "Find a page, collection or book" }).fill("catalog");
  await page.keyboard.press("Enter");
  const card = page.locator("[data-studio-page-overrides]");
  await card.locator("summary").click();
  const count = async () => Number(await card.locator(".studio-overrides-count").textContent());
  const before = await count();
  if (!(before > 0)) throw new Error("no page overrides listed for the live catalog page");
  await card.getByRole("button", { name: "Use the all-pages value" }).first().click();
  await page.waitForFunction(n => Number(document.querySelector("[data-studio-page-overrides] .studio-overrides-count")?.textContent) === n - 1, before);
}, "?live=1");

await check("deleting a section is instant and Undo brings it back", desktop, async page => {
  await showList(page); await page.getByRole("button", { name: "Add section" }).first().click();
  await page.getByRole("button", { name: /^Newsletter/ }).first().click();
  await page.getByRole("button", { name: "Delete section" }).click();
  await expectList(page, "Home · 0 sections");
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expectList(page, "Home · 1 section");
  const title = await page.getByRole("button", { name: "Undo (Ctrl+Z)" }).getAttribute("title");
  if (!/Undo: Add Newsletter/.test(title || "")) throw new Error(`undo button says "${title}"`);
});

await check("? opens the keyboard shortcuts", desktop, async page => {
  await page.locator("body").press("?");
  await page.getByRole("dialog", { name: "Keyboard shortcuts" }).waitFor({ timeout: 5000 });
});

await check("a Studio link opens the right page and tool", desktop, async page => {
  await page.waitForFunction(() => document.querySelector("[aria-label='Page to edit']")?.textContent?.includes("Paper Weather"));
  const pressed = await page.getByRole("button", { name: "Theme settings" }).getAttribute("aria-pressed");
  if (pressed !== "true") throw new Error("the link did not open Theme settings");
}, "#designer?b=paper-weather&tab=style");

await check("Media lists a library image and opens its details", desktop, async page => {
  await page.getByRole("button", { name: "Media", exact: true }).click();
  const card = page.locator("[data-media-id='m-riso-print']");
  await card.waitFor({ timeout: 10000 });
  const thumbLoaded = await card.locator("img").evaluate(img => img.complete && img.naturalWidth > 0);
  if (!thumbLoaded) throw new Error("the fixture image thumbnail did not load");
  await page.getByRole("button", { name: /^No description/ }).click();
  await card.waitFor({ timeout: 5000 });
  await card.click();
  await expectText(page, "Where it's used");
  await expectText(page, "Not used anywhere yet");
  await page.getByRole("table", { name: "Sizes shoppers download" }).waitFor({ timeout: 5000 });
  await page.getByLabel("Picture description").fill("Red dot on yellow paper");
  await page.getByRole("button", { name: "Save description" }).click();
  await page.waitForFunction(() => window.__studioFixture.calls.some(c => c.method === "saveMedia" && c.args[0].alt === "Red dot on yellow paper"));
});

await check("an image field picks from the library; the preview gets srcset", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  await showList(page); await page.getByRole("button", { name: "Add section" }).first().click();
  await page.getByRole("button", { name: /^Image Banner/ }).first().click();
  await page.locator("[data-media-choose='imageUrl']").click();
  const dialog = page.getByRole("dialog", { name: /Choose an image/ });
  await dialog.locator("[data-media-id='m-riso-print']").click();
  await dialog.waitFor({ state: "detached", timeout: 5000 });
  const frame = page.frameLocator("iframe[title=\"Live preview\"]").first();
  await frame.locator("img[srcset*='480w']").first().waitFor({ state: "attached", timeout: 15000 });
});

await check("Media explains a library whose rules aren't deployed", desktop, async page => {
  await page.getByRole("button", { name: "Media", exact: true }).click();
  await expectText(page, "The media library isn't switched on yet");
}, "?media=denied");

await check("Motion: blocks set to appear as you scroll get the motion CSS, and Play this section's motion replays it", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  await showList(page); await page.getByRole("button", { name: "Add section" }).first().click();
  await page.getByRole("dialog").getByRole("button", { name: /^Flexible composition/ }).first().click();
  await page.getByRole("tablist", { name: "Section settings" }).getByRole("tab", { name: "Style" }).click();
  const motionHead = page.locator('[data-studio-style-group="Motion"] > button');
  if ((await motionHead.getAttribute("aria-expanded")) === "false") await motionHead.click();
  await page.locator("[data-section-style-key=revealBlocks] select").selectOption("fade-up");
  const frame = page.frames().find(f => /preview=true/.test(f.url()));
  if (!frame) throw new Error("no preview frame");
  await frame.waitForFunction(() => [...document.querySelectorAll("style")].some(s => s.textContent.includes('[data-motion="armed"] [data-fm-block]{opacity:0')), null, { timeout: 10000 });
  const sectionId = await frame.evaluate(() => document.querySelector("[data-motion-watch]")?.parentElement?.getAttribute("data-fm-section"));
  if (!sectionId) throw new Error("the section has no motion watcher");
  // Replay: the section is armed (blocks hidden) and then shown again.
  await frame.evaluate(id => { window.__motionSeen = []; const el = document.querySelector(`[data-fm-section="${id}"]`); new MutationObserver(() => window.__motionSeen.push(el.getAttribute("data-motion"))).observe(el, { attributes: true, attributeFilter: ["data-motion"] }); }, sectionId);
  await page.locator("[data-studio-panel='motion-preview']").getByRole("button", { name: "Play this section's motion" }).click();
  await frame.waitForFunction(() => (window.__motionSeen || []).includes("armed") && window.__motionSeen.at(-1) === "shown", null, { timeout: 5000 });
  await frame.waitForFunction(id => getComputedStyle(document.querySelector(`[data-fm-section="${id}"] [data-fm-block]`)).opacity === "1", sectionId, { timeout: 5000 });
});

await check("Arrange on page: a Flexible composition block moves on the grid by keyboard and by dragging, and Undo restores it", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  await showList(page); await page.getByRole("button", { name: "Add section" }).first().click();
  await page.getByRole("dialog").getByRole("button", { name: /^Flexible composition/ }).first().click();
  const card = page.locator("[data-studio-panel='grid-arrange']");
  await card.waitFor({ timeout: 5000 });
  await card.getByRole("button", { name: "Arrange on page" }).click();
  const frame = page.frames().find(f => /preview=true/.test(f.url()));
  if (!frame) throw new Error("no preview frame");
  const box = frame.locator("[data-studio-grid] [data-grid-block]").first();
  await box.waitFor({ timeout: 10000 });
  const lastDesign = async () => {
    await page.getByRole("button", { name: "Save draft" }).click();
    await page.waitForTimeout(400);
    return (await calls(page)).filter(c => c.method === "saveDesign").pop().args[0].design;
  };
  const composition = d => d.heroPage.sections.filter(s => s.type === "CompositionSection").pop();
  // Keyboard: Shift + Right makes the block one column wider (an unplaced block starts one column wide).
  await box.focus();
  await page.keyboard.press("Shift+ArrowRight");
  await page.waitForFunction(() => document.querySelector("button[aria-label^='Undo']")?.getAttribute("title")?.includes("Resize block on grid"), null, { timeout: 5000 });
  let saved = await lastDesign();
  const first = composition(saved).settings.items[0];
  if (first.grid?.desktop?.span !== 2) throw new Error(`keyboard resize saved ${JSON.stringify(first.grid)}`);
  // Mouse: drag the resize corner right by about a third of the grid (four more columns).
  const handle = frame.locator("[data-studio-grid] [data-grid-block] [data-grid-resize]").first();
  await handle.waitFor({ timeout: 5000 });
  const hb = await handle.boundingBox();
  const gb = await frame.locator("[data-studio-grid]").boundingBox();
  if (!hb || !gb) throw new Error("no handle box");
  await page.mouse.move(hb.x + hb.width / 2, hb.y + hb.height / 2);
  await page.mouse.down();
  await page.mouse.move(hb.x + gb.width / 3, hb.y + hb.height / 2, { steps: 8 });
  await page.mouse.up();
  await page.waitForFunction(() => document.querySelector("button[aria-label^='Undo']")?.getAttribute("title")?.includes("Place block on grid"), null, { timeout: 5000 });
  saved = await lastDesign();
  const dragged = composition(saved).settings.items[0].grid.desktop.span;
  if (!(dragged >= 5 && dragged <= 7)) throw new Error(`drag saved span ${dragged}`);
  // Undo twice brings back the original placement.
  await page.getByRole("button", { name: /^Undo/ }).click();
  await page.getByRole("button", { name: /^Undo/ }).click();
  saved = await lastDesign();
  if (composition(saved)?.settings.items[0].grid?.desktop?.span) throw new Error("Undo did not restore the placement");
  await card.getByRole("button", { name: "Stop arranging" }).click();
  await frame.locator("[data-studio-grid]").waitFor({ state: "detached", timeout: 5000 });
});

await check("Brand kit: a logo's colour becomes a palette, the canvas previews it, Apply is one undoable change", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  const lastDesign = async () => {
    await page.getByRole("button", { name: "Save draft" }).click();
    await page.waitForTimeout(400);
    return (await calls(page)).filter(c => c.method === "saveDesign").pop().args[0].design;
  };
  await page.getByRole("button", { name: "Theme actions" }).click();
  await page.getByRole("menuitem", { name: "Brand kit…" }).click();
  const kit = page.locator("[data-studio-brand-kit]");
  await kit.waitFor({ timeout: 5000 });
  // A red square on white, drawn in the page and handed to the file input like a real upload.
  const b64 = await page.evaluate(() => {
    const c = document.createElement("canvas"); c.width = c.height = 40;
    const x = c.getContext("2d"); x.fillStyle = "#ffffff"; x.fillRect(0, 0, 40, 40); x.fillStyle = "#e8402a"; x.fillRect(8, 8, 24, 24);
    return c.toDataURL("image/png").split(",")[1];
  });
  await kit.locator('input[aria-label="Upload your logo"]').setInputFiles({ name: "logo.png", mimeType: "image/png", buffer: Buffer.from(b64, "base64") });
  await kit.getByText("Colours found").waitFor({ timeout: 15000 });
  await kit.getByRole("button", { name: "Next" }).click();
  await kit.locator("[data-palette='logo-light']").click();
  const frame = page.frames().find(f => /preview=true/.test(f.url()));
  if (!frame) throw new Error("no preview frame");
  await frame.waitForFunction(() => /250, 248, 244/.test(document.querySelector("header[data-fm-header]")?.getAttribute("style") || ""), null, { timeout: 10000 });
  await kit.getByRole("button", { name: "Next" }).click();
  await kit.locator("[data-personality='bold']").click();
  await kit.getByRole("button", { name: "Next" }).click();
  await kit.locator("[data-home='keep']").click();
  await kit.getByRole("button", { name: "Next" }).click();
  await kit.locator("[data-brand-summary]").getByText(/Anton headings/).waitFor({ timeout: 5000 });
  const homeBefore = await page.evaluate(() => { const f = window.__studioFixture.settings; return ((f.draftDesign || f.design || {}).heroPage?.sections || []).length; });
  await kit.getByRole("button", { name: "Apply brand kit" }).click();
  await page.waitForFunction(() => document.querySelector("button[aria-label^='Undo']")?.getAttribute("title")?.includes("Apply brand kit"), null, { timeout: 5000 });
  let saved = await lastDesign();
  if (saved.backgroundColor !== "#faf8f4" || saved.headingFont !== "Anton" || !/^#e8402a$/i.test(saved.primaryColor)) {
    throw new Error(`brand kit saved ${JSON.stringify({ bg: saved.backgroundColor, font: saved.headingFont, accent: saved.primaryColor })}`);
  }
  if (!String(saved.logoUrl || "").includes("example.invalid")) throw new Error("the uploaded logo was not set");
  if ((saved.heroPage?.sections || []).length !== homeBefore) throw new Error("Keep my Home page changed Home");
  if (!(saved.colorSchemes || []).some(s => s.id === "brand-accent")) throw new Error("no Brand colour scheme");
  await page.getByRole("button", { name: /^Undo/ }).click();
  saved = await lastDesign();
  if (saved.backgroundColor === "#faf8f4") throw new Error("Undo did not take the brand kit back");
});

await check("Block picker: pointing at a block tries it on the page, clicking adds it, and Undo removes it", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  await showList(page); await page.getByRole("button", { name: "Add section" }).first().click();
  await page.getByRole("dialog").getByRole("button", { name: /^Flexible composition/ }).first().click();
  await page.locator("[data-studio-panel='block-clipboard']").getByRole("button", { name: "Add block…" }).click();
  const picker = page.locator("[data-studio-block-picker]");
  await picker.getByText(/Adding to/).waitFor({ timeout: 5000 });
  await picker.locator("[data-block-choice='new:image']").hover();
  const frame = page.frameLocator("iframe[title=\"Live preview\"]").first();
  await frame.locator("[data-fm-block='__studio-block-candidate']").first().waitFor({ state: "attached", timeout: 10000 });
  await picker.getByText("Showing Picture on the page").waitFor({ timeout: 5000 });
  await picker.locator("[data-block-choice='new:image']").click();
  await page.waitForFunction(() => document.querySelector("button[aria-label^='Undo']")?.getAttribute("title")?.includes("Add Picture"), null, { timeout: 5000 });
  await frame.locator("[data-fm-block='__studio-block-candidate']").waitFor({ state: "detached", timeout: 10000 });
  const lastDesign = async () => {
    await page.getByRole("button", { name: "Save draft" }).click();
    await page.waitForTimeout(400);
    return (await calls(page)).filter(c => c.method === "saveDesign").pop().args[0].design;
  };
  const composition = d => d.heroPage.sections.filter(s => s.type === "CompositionSection").pop();
  let saved = await lastDesign();
  const items = composition(saved).settings.items;
  if (items[items.length - 1]?.type !== "image") throw new Error(`no picture block added: ${JSON.stringify(items.map(b => b.type))}`);
  if (JSON.stringify(saved).includes("__studio-block-candidate")) throw new Error("the try-on block leaked into the saved draft");
  await page.getByRole("button", { name: /^Undo/ }).click();
  saved = await lastDesign();
  if (composition(saved).settings.items.length !== items.length - 1) throw new Error("Undo did not remove the added block");
  // Closing the picker without adding takes the try-on block and its "not added yet" label off the page.
  await page.locator("[data-studio-panel='block-clipboard']").getByRole("button", { name: "Add block…" }).click();
  await picker.locator("[data-block-choice='new:button']").hover();
  await frame.locator("[data-fm-block='__studio-block-candidate']").first().waitFor({ state: "attached", timeout: 10000 });
  await frame.getByText("Preview · not added yet").first().waitFor({ timeout: 5000 });
  await picker.getByRole("button", { name: "Back to sections" }).click();
  await frame.locator("[data-fm-block='__studio-block-candidate']").waitFor({ state: "detached", timeout: 10000 });
  await page.waitForTimeout(500);
  if (await frame.getByText("Preview · not added yet").count()) throw new Error("the preview still labels the closed try-on block");
});

await check("Copy block in one section and paste it into another section of the same kind", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  const addComposition = async () => {
    await showList(page); await page.getByRole("button", { name: "Add section" }).first().click();
    await page.getByRole("dialog").getByRole("button", { name: /^Flexible composition/ }).first().click();
    await page.locator("[data-studio-panel='block-clipboard']").waitFor({ timeout: 5000 });
  };
  await addComposition();
  await page.locator("[data-studio-panel='block-clipboard']").getByRole("button", { name: "Add block…" }).click();
  await page.locator("[data-studio-block-picker] [data-block-choice='new:text']").click();
  await page.locator("[data-studio-panel='block-clipboard']").getByRole("button", { name: "Copy block" }).click();
  await expectText(page, "Block copied");
  await page.getByRole("button", { name: "Page layout", exact: true }).first().click();
  await addComposition();
  await page.locator("[data-studio-panel='block-clipboard']").getByRole("button", { name: "Paste copied block" }).click();
  await page.waitForFunction(() => document.querySelector("button[aria-label^='Undo']")?.getAttribute("title")?.includes("Paste block"), null, { timeout: 5000 });
  await page.getByRole("button", { name: "Save draft" }).click();
  await page.waitForTimeout(400);
  const sections = (await calls(page)).filter(c => c.method === "saveDesign").pop().args[0].design.heroPage.sections.filter(s => s.type === "CompositionSection");
  if (sections.length !== 2) throw new Error(`expected two compositions, got ${sections.length}`);
  const copied = sections[0].settings.items.find(b => b.title === "New heading");
  const pasted = sections[1].settings.items.find(b => b.title === "New heading");
  if (!copied || !pasted) throw new Error("the copied block was not pasted");
  if (copied.id === pasted.id) throw new Error("the pasted block kept the original's id");
});

await check("New page offers starters; FAQ opens as a draft with its headings", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  await page.getByRole("button", { name: "Pages", exact: true }).click();
  await page.getByRole("button", { name: "New page" }).click();
  const gallery = page.locator("[data-studio-page-starters]");
  await gallery.waitFor({ timeout: 5000 });
  await gallery.locator("[data-page-starter='faq']").click();
  await expectText(page, "FAQ page started as a draft");
  await page.locator(".studio-page-body .ql-editor").getByText("Orders").first().waitFor({ timeout: 5000 });
  if (await page.getByLabel(/Published/).isChecked()) throw new Error("the FAQ starter opened as published");
});

await check("Header and footer colour schemes reach the preview", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  await page.getByRole("button", { name: "Theme settings", exact: true }).first().click();
  await page.getByRole("button", { name: /^Colour schemes/ }).first().click();
  for (const part of ["header", "footer"]) {
    const select = page.locator(`[data-style-key="elementSchemes.${part}"] select`);
    await select.waitFor({ timeout: 5000 });
    const value = await select.locator("option").nth(1).getAttribute("value");
    await select.selectOption(value);
  }
  const frame = page.frames().find(f => /preview=true/.test(f.url()));
  if (!frame) throw new Error("no preview frame");
  await frame.waitForFunction(() => {
    const header = document.querySelector("header[data-fm-header]");
    const footer = document.querySelector("footer[data-fm-footer]");
    return header && footer && header.getAttribute("style")?.includes("var(--bg-color)") && getComputedStyle(header).getPropertyValue("--bg-color").trim()
      && footer.getAttribute("style")?.includes("var(--bg-color)");
  }, null, { timeout: 10000 });
});

await check("Design scales: a heading scale reaches the preview and a section's spacing step saves", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  await page.getByRole("button", { name: "Theme settings", exact: true }).first().click();
  await page.getByRole("button", { name: /^Design scales/ }).first().click();
  const preview = page.locator("[data-studio-scale-preview]");
  await preview.getByText(/Choose a heading size scale/).waitFor({ timeout: 5000 });
  await page.locator('[data-style-key="typeScale"] select').selectOption("perfect-fourth");
  await preview.getByText(/Page title \(h1\)/).waitFor({ timeout: 5000 });
  const frame = page.frames().find(f => /preview=true/.test(f.url()));
  if (!frame) throw new Error("no preview frame");
  await frame.waitForFunction(() => {
    const root = document.querySelector("[data-fm-store]");
    return root && getComputedStyle(root).getPropertyValue("--fm-step-4").includes("clamp(");
  }, null, { timeout: 10000 });
  // A section picks a spacing step on its Layout tab.
  await page.getByRole("button", { name: "Page layout", exact: true }).first().click();
  await showList(page); await page.getByRole("button", { name: "Add section" }).first().click();
  await page.getByRole("dialog").getByRole("button", { name: /^Newsletter/ }).first().click();
  await page.getByRole("tablist", { name: "Section settings" }).getByRole("tab", { name: "Layout" }).click();
  await page.locator("[data-section-style-key=spacingStep] select").selectOption("l");
  await page.getByRole("button", { name: "Save draft" }).click();
  await page.waitForFunction(() => window.__studioFixture.calls.some(c => c.method === "saveDesign"));
  const saved = (await calls(page)).filter(c => c.method === "saveDesign").pop().args[0].design;
  if (saved.typeScale !== "perfect-fourth") throw new Error("the type scale was not saved");
  if (saved.heroPage.sections.find(s => s.type === "NewsletterSection")?.settings?.spacingStep !== "l") throw new Error("the spacing step was not saved");
});

await check("a new colour scheme reaches a section in the preview, and deleting it warns", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  await page.getByRole("button", { name: "Theme settings", exact: true }).first().click();
  await page.getByRole("button", { name: /^Colour schemes/ }).first().click();
  const editor = page.locator("[data-studio-schemes]");
  await editor.getByRole("button", { name: "Add colour scheme" }).click();
  const scheme = editor.locator(".studio-scheme").last();
  const id = await scheme.getAttribute("data-scheme-id");
  await scheme.getByLabel("Scheme name").fill("Zine pink");
  await scheme.locator("[data-scheme-role=background] input:not([type=color])").fill("#ffdde1");
  await scheme.getByText(/Text on background \d/).waitFor({ timeout: 5000 });
  // Give a new section that scheme from its Style tab.
  await page.getByRole("button", { name: "Page layout", exact: true }).first().click();
  await showList(page); await page.getByRole("button", { name: "Add section" }).first().click();
  // (Page layout also lists the built-in "Newsletter …" parts, so pick from the Add section dialog.)
  await page.getByRole("dialog").getByRole("button", { name: /^Newsletter/ }).first().click();
  await page.getByRole("tablist", { name: "Section settings" }).getByRole("tab", { name: "Style" }).click();
  await page.locator("[data-section-style-key=colorSchemeId] select").selectOption({ label: "Zine pink" });
  const preview = () => page.frames().find(f => /preview=true/.test(f.url()));
  const frame = preview();
  if (!frame) throw new Error("no preview frame");
  await frame.waitForFunction(schemeId => {
    const el = document.querySelector(`[data-fm-section][data-scheme="${schemeId}"]`);
    return el && getComputedStyle(el).getPropertyValue("--bg-color").trim() === "#ffdde1";
  }, id, { timeout: 10000 });
  await page.getByRole("button", { name: "Save draft" }).click();
  await page.waitForFunction(() => window.__studioFixture.calls.some(c => c.method === "saveDesign"));
  const saved = (await calls(page)).filter(c => c.method === "saveDesign").pop().args[0].design;
  if (!saved.colorSchemes?.some(s => s.id === id && s.name === "Zine pink" && s.v === 2)) throw new Error("saved draft is missing the new scheme");
  if (saved.heroPage.sections.find(s => s.type === "NewsletterSection")?.settings?.colorSchemeId !== id) throw new Error("the section did not save its scheme");
  // Deleting a scheme in use asks first; the section then falls back to the theme colours.
  await page.getByRole("button", { name: "Theme settings", exact: true }).first().click();
  // Theme settings reopens on the category it was showing.
  await page.locator("[data-studio-schemes]").waitFor({ timeout: 5000 });
  const again = page.locator(`[data-studio-schemes] .studio-scheme[data-scheme-id="${id}"]`);
  await again.getByText("Used by 1 section").waitFor({ timeout: 5000 });
  await again.locator(".studio-scheme-head").click();
  await again.getByRole("button", { name: "Delete" }).click();
  const dialog = page.getByRole("dialog", { name: "Delete colour scheme?" });
  await dialog.waitFor({ timeout: 5000 });
  await dialog.getByRole("button", { name: "Delete scheme" }).click();
  await frame.waitForFunction(() => document.querySelector("[data-fm-section]") && !document.querySelector("[data-fm-section][data-scheme]"), null, { timeout: 10000 });
});

await check("the wishlist page shows the one shop header and footer, listed in Page layout", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  const frame = page.frameLocator("iframe[title=\"Live preview\"]").first();
  await frame.locator("header[data-section=navigation] [data-studio-label='Category bar']").first().waitFor({ state: "attached", timeout: 15000 });
  await frame.locator("footer[data-studio-label='Footer']").waitFor({ state: "attached", timeout: 5000 });
  // The wishlist's own title bar sits under the shop header as a plain row, not a second <header>.
  if (await frame.locator("header [data-store-region=wishlistHeader], header[data-store-region=wishlistHeader]").count()) throw new Error("the wishlist bar is still a header");
  const panel = page.locator(".studio-structure");
  await panel.locator("summary", { hasText: "Header" }).click();
  await panel.getByRole("button", { name: /^Logo/ }).first().waitFor({ timeout: 15000 });
}, "#designer?t=wishlistPage");

await check("a Newsletter in the Pop-up group opens as a pop-up in the preview and saves to overlaySections", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  const panel = page.locator(".studio-structure");
  await panel.locator("summary", { hasText: "Pop-ups" }).click();
  await panel.getByRole("button", { name: /^Pop-up sections/ }).click();
  await panel.locator("summary", { hasText: "Every page · Pop-up" }).waitFor({ timeout: 5000 });
  await showList(page); await page.getByRole("button", { name: "Add section" }).first().click();
  await page.getByRole("dialog").getByRole("button", { name: /^Newsletter/ }).first().click();
  const frame = page.frameLocator("iframe[title=\"Live preview\"]").first();
  await frame.locator("[role=dialog][data-studio-label='Pop-up'] [data-fm-section]").first().waitFor({ state: "visible", timeout: 10000 });
  await page.getByRole("button", { name: "Save draft" }).click();
  await page.waitForFunction(() => window.__studioFixture.calls.some(c => c.method === "saveDesign"));
  const save = (await calls(page)).find(c => c.method === "saveDesign");
  if (!save.args[0].design.overlaySections?.some(s => s.type === "NewsletterSection")) throw new Error("the pop-up section was not saved to overlaySections");
  if (save.args[0].design.heroPage?.sections?.some(s => s.type === "NewsletterSection")) throw new Error("the pop-up section also landed on the page");
});

await check("two announcement messages take turns in the preview", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  await page.getByRole("button", { name: "Theme settings", exact: true }).first().click();
  await page.getByRole("button", { name: /^Header & announcement bar/ }).first().click();
  const editor = page.locator("[data-studio-panel=announcements]");
  await editor.getByRole("button", { name: "Add message" }).click();
  await editor.getByLabel("Message 1", { exact: true }).fill("First message");
  await editor.getByRole("button", { name: "Add message" }).click();
  await editor.getByLabel("Message 2", { exact: true }).fill("Second message");
  const frame = page.frameLocator("iframe[title=\"Live preview\"]").first();
  const bar = frame.locator("[data-studio-label='Announcement bar']").first();
  await bar.getByText("First message").first().waitFor({ timeout: 10000 });
  await bar.getByText("Second message").first().waitFor({ timeout: 10000 });
});

await check("a header link with sub-links can become a mega menu with a featured card", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  await page.getByRole("button", { name: "Navigation", exact: true }).first().click();
  const links = page.locator("[data-studio-panel='menus:links']");
  await links.getByRole("button", { name: "Add link" }).click();
  await links.getByRole("button", { name: "+ Add sub-link" }).last().click();
  await links.getByLabel("Show sub-links as a mega menu (columns)").last().check();
  await links.getByLabel("Featured card title").last().fill("New this month");
  await page.getByRole("button", { name: "Save draft" }).click();
  await page.waitForFunction(() => window.__studioFixture.calls.some(c => c.method === "saveDesign"));
  const save = (await calls(page)).find(c => c.method === "saveDesign");
  const item = save.args[0].design.menus?.header?.at(-1);
  if (!item?.mega || item.featuredTitle !== "New this month") throw new Error(`mega menu not saved: ${JSON.stringify(item)}`);
});

await check("Add section tries a section on the page while pointing at it, and adds it on click", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  await showList(page); await page.getByRole("button", { name: "Add section" }).first().click();
  const library = page.locator("[data-studio-library]");
  await library.getByText(/position 1 of 1/).waitFor({ timeout: 5000 });
  await library.locator("[data-library-type=PraiseQuotesSection] .studio-library-card").hover();
  const frame = page.frameLocator("iframe[title=\"Live preview\"]").first();
  await frame.locator("[data-fm-section='__studio-candidate']").first().waitFor({ state: "visible", timeout: 10000 });
  await library.getByText("Showing Praise & press quotes on the page").waitFor({ timeout: 5000 });
  await library.locator("[data-library-type=PraiseQuotesSection] .studio-library-card").click();
  await expectList(page, "Home · 1 section");
  await frame.locator("[data-fm-section='__studio-candidate']").waitFor({ state: "detached", timeout: 10000 });
  await page.getByRole("button", { name: "Save draft" }).click();
  await page.waitForFunction(() => window.__studioFixture.calls.some(c => c.method === "saveDesign"));
  const save = (await calls(page)).find(c => c.method === "saveDesign");
  const saved = save.args[0].design.heroPage.sections;
  if (!saved.some(s => s.type === "PraiseQuotesSection")) throw new Error("the section was not added");
  if (JSON.stringify(save.args[0].design).includes("__studio-candidate")) throw new Error("the try-on candidate leaked into the saved draft");
});

await check("+ Section above on the canvas opens Add section at that spot", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  await showList(page); await page.getByRole("button", { name: "Add section" }).first().click();
  await page.locator("[data-library-type=NewsletterSection] .studio-library-card").click();
  const frame = page.frameLocator("iframe[title=\"Live preview\"]").first();
  await frame.getByRole("button", { name: "+ Section above" }).click({ timeout: 10000 });
  await page.locator("[data-studio-library]").getByText(/position 1 of 2/).waitFor({ timeout: 5000 });
});

await check("a Promo strip goes under the header on every page with Add it there instead", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  await showList(page); await page.getByRole("button", { name: "Add section" }).first().click();
  const item = page.locator("[data-library-type=PromoStripSection]");
  await item.getByText("Best under the header, on every page").waitFor({ timeout: 5000 });
  await item.getByRole("button", { name: "Add it there instead" }).click();
  await showList(page);
  await page.locator(".studio-structure summary", { hasText: "Every page · Under the header" }).waitFor({ timeout: 5000 });
  const frame = page.frameLocator("iframe[title=\"Live preview\"]").first();
  await frame.getByText("New releases every month").first().waitFor({ timeout: 10000 });
});

await check("a section title on book pages connects to a custom book field", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  await showList(page); await page.getByRole("button", { name: "Add section" }).first().click();
  await page.locator("[data-library-type=TextContentSection] .studio-library-card").click();
  await page.getByLabel("Connect Title to a detail", { exact: true }).selectOption({ label: "Series" });
  await page.locator("[data-connected-field='book.custom.series']").getByText("Connected to Book › Series").waitFor({ timeout: 5000 });
  const frame = page.frameLocator("iframe[title=\"Live preview\"]").first();
  await frame.getByText("The Night Series").first().waitFor({ timeout: 10000 });
  await page.getByRole("button", { name: "Save draft" }).click();
  await page.waitForFunction(() => window.__studioFixture.calls.some(c => c.method === "saveDesign"));
  const save = (await calls(page)).find(c => c.method === "saveDesign");
  const sec = save.args[0].design.productPage.sections.find(s => s.type === "TextContentSection");
  if (sec?.settings?.title?.$dyn !== "book.custom.series") throw new Error(`not connected: ${JSON.stringify(sec?.settings?.title)}`);
}, "#designer?t=productPage");

await check("a new book page template gets its own sections and is listed in the page picker", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  const card = page.locator("[data-studio-panel=template]");
  await card.getByRole("button", { name: "New template from this one" }).click();
  await page.getByRole("dialog").getByLabel("Name (e.g. Poetry)").fill("Poetry");
  await page.getByRole("dialog").getByRole("button", { name: "Create template" }).click();
  await card.getByLabel("Book page template to edit").waitFor({ timeout: 5000 });
  if ((await card.getByLabel("Book page template to edit").inputValue()) !== "productPage~poetry") throw new Error("did not switch to the new template");
  await showList(page); await page.getByRole("button", { name: "Add section" }).first().click();
  await page.locator("[data-library-type=PromoStripSection] .studio-library-card").click();
  const frame = page.frameLocator("iframe[title=\"Live preview\"]").first();
  await frame.getByText("New releases every month").first().waitFor({ timeout: 10000 });
  await page.getByRole("button", { name: "Save draft" }).click();
  await page.waitForFunction(() => window.__studioFixture.calls.some(c => c.method === "saveDesign"));
  const design = (await calls(page)).find(c => c.method === "saveDesign").args[0].design;
  if (!design.alternateTemplates?.productPage?.some(t => t.id === "poetry")) throw new Error("template not registered");
  if (!design["productPage~poetry"]?.sections?.some(s => s.type === "PromoStripSection")) throw new Error("section not on the template");
  if (design.productPage?.sections?.some(s => s.type === "PromoStripSection")) throw new Error("section leaked onto the default template");
}, "#designer?t=productPage");

await check("the buy box follows Buy box blocks, and Add to bag still adds to the bag", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  const panel = page.locator("[data-studio-panel=product-blocks]");
  await panel.getByRole("button", { name: "Move Price, sale end & stock up", exact: true }).click();
  await panel.getByRole("button", { name: "Hide Category tag", exact: true }).click();
  await panel.locator(".studio-pdp-add select").selectOption("collapsible");
  const frame = page.frames().find(f => /preview=true/.test(f.url()));
  if (!frame) throw new Error("no preview frame");
  await frame.waitForFunction(() => {
    const card = document.querySelector(".fm-pdp-card");
    if (!card) return false;
    const price = card.querySelector(".fm-pdp-price"), title = card.querySelector(".fm-pdp-title");
    return !!price && !!title && !!card.querySelector("details.fm-pdp-collapsible") && !card.querySelector(".fm-pdp-tag")
      && !!(price.compareDocumentPosition(title) & Node.DOCUMENT_POSITION_FOLLOWING);
  }, undefined, { timeout: 15000 });
  await page.getByRole("button", { name: "Save draft" }).click();
  await page.waitForFunction(() => window.__studioFixture.calls.some(c => c.method === "saveDesign"));
  const design = (await calls(page)).find(c => c.method === "saveDesign").args[0].design;
  const saved = design.productPage?.productInfoBlocks || [];
  if (!saved.some(b => b.type === "collapsible") || !saved.find(b => b.type === "tag")?.hidden) throw new Error(`blocks not saved: ${JSON.stringify(saved)}`);
  // Commerce safety: the moved buy box still buys.
  await page.getByRole("button", { name: "Browse", exact: true }).click();
  await frame.evaluate(() => localStorage.removeItem("fm_cart"));
  await frame.locator(".fm-pdp-card [data-section=buttons]").click();
  await frame.waitForFunction(() => (JSON.parse(localStorage.getItem("fm_cart") || "[]")).length === 1, undefined, { timeout: 10000 });
}, "#designer?t=productPage");

await check("Version history compares a version with the draft and takes one section back", desktop, async page => {
  await showList(page); await page.getByRole("button", { name: "Add section" }).first().click();
  await page.getByRole("button", { name: /^Newsletter/ }).first().click();
  await expectList(page, "Home · 1 section");
  await page.getByRole("button", { name: "Theme actions" }).click();
  await page.getByRole("menuitem", { name: "Version history" }).click();
  const dialog = page.getByRole("dialog", { name: "Version history" });
  await dialog.waitFor({ timeout: 5000 });
  // A named checkpoint of the current draft.
  await dialog.getByRole("button", { name: "Save checkpoint…" }).click();
  await page.getByRole("dialog", { name: "Save checkpoint" }).getByRole("textbox").fill("Before the newsletter");
  await page.getByRole("dialog", { name: "Save checkpoint" }).getByRole("button", { name: "Save checkpoint" }).click();
  await dialog.getByText("Before the newsletter").waitFor({ timeout: 5000 });
  if (!(await calls(page)).some(c => c.method === "saveThemeCheckpoint" && c.args[0] === "Before the newsletter")) throw new Error("checkpoint not saved");
  // Compare the published version with the draft: the new section is listed, in Studio's words.
  await dialog.locator('[data-version-id="v-published"]').getByRole("button", { name: "Compare" }).click();
  const compare = page.getByRole("dialog", { name: /^Compare/ });
  const item = compare.locator('[data-diff-id^="section:"]').first();
  await item.waitFor({ timeout: 5000 });
  if (!/Newsletter/.test(await item.textContent()) || !/Added/.test(await item.textContent())) throw new Error(`diff item reads "${await item.textContent()}"`);
  await item.getByRole("button", { name: "Use this version's" }).click();
  await compare.getByText("No differences").waitFor({ timeout: 5000 });
  await compare.getByRole("button", { name: "Close dialog" }).click();
  await expectList(page, "Home · 0 sections");
  // The restore is one undoable draft change.
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expectList(page, "Home · 1 section");
});

await check("a save in another tab shows a live banner, and both sets of changes can be kept", desktop, async page => {
  await showList(page); await page.getByRole("button", { name: "Add section" }).first().click();
  await page.getByRole("button", { name: /^Newsletter/ }).first().click();
  await expectList(page, "Home · 1 section");
  // Another tab saves a different Home page section list and a new accent colour.
  await page.evaluate(() => {
    const f = window.__studioFixture;
    f.remoteSave({ ...JSON.parse(JSON.stringify(f.settings.draftDesign)), accentColor: "#123456", heroPage: { sections: [{ id: "theirs", type: "RichTextSection", settings: {} }] } });
  });
  const banner = page.locator("[data-studio-incoming]");
  await banner.waitFor({ timeout: 5000 });
  if (!/You both changed/.test(await banner.textContent())) throw new Error(`banner reads "${await banner.textContent()}"`);
  await banner.getByRole("button", { name: "Bring in theirs, keep mine" }).click();
  await banner.waitFor({ state: "detached", timeout: 5000 });
  await expectList(page, "Home · 1 section");
  await page.getByRole("button", { name: "Save draft" }).click();
  await page.waitForFunction(() => window.__studioFixture.calls.some(c => c.method === "saveDesign"));
  const save = (await calls(page)).find(c => c.method === "saveDesign");
  if (save.args[0].design.accentColor !== "#123456") throw new Error("their accent colour was lost");
  const kept = (save.args[0].design.heroPage.sections || []).map(x => x.type);
  if (kept.length !== 1 || kept[0] !== "NewsletterSection") throw new Error(`Home sections saved as ${kept.join(", ")}`);
});

await check("a save conflict keeps both tabs' other changes, and a conflict during Publish publishes nothing", desktop, async page => {
  await showList(page); await page.getByRole("button", { name: "Add section" }).first().click();
  await page.getByRole("button", { name: /^Newsletter/ }).first().click();
  await expectList(page, "Home · 1 section");
  // Another tab saves a new accent colour and its own Home sections; this tab never hears about it (no live sync).
  await page.evaluate(() => {
    const f = window.__studioFixture;
    const watchers = f.watchers; f.watchers = [];
    f.remoteSave({ ...JSON.parse(JSON.stringify(f.settings.draftDesign)), accentColor: "#123456", heroPage: { sections: [{ id: "theirs", type: "RichTextSection", settings: {} }] } });
    f.watchers = watchers;
  });
  // Publish meets a real conflict (both changed Home): the dialog asks, and Keep mine publishes nothing by itself.
  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await page.getByRole("button", { name: "Publish now" }).click();
  await expectText(page, "Saved in another tab or device");
  await page.getByRole("button", { name: "Keep mine, then review" }).click();
  await expectText(page, "Nothing is published yet");
  if ((await calls(page)).some(c => c.method === "saveDesign")) throw new Error("a conflicted Publish still wrote something");
  // Reviewed: Publish again goes out with their accent colour and my Home section.
  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await page.getByRole("button", { name: "Publish now" }).click();
  await page.waitForFunction(() => window.__studioFixture.calls.some(c => c.method === "saveDesign"));
  const publish = (await calls(page)).find(c => c.method === "saveDesign");
  if (!publish.args[1].publish) throw new Error("expected a publish");
  if (publish.args[0].design.accentColor !== "#123456") throw new Error("their accent colour was lost");
  const kept = (publish.args[0].design.heroPage.sections || []).map(x => x.type);
  if (kept.join() !== "NewsletterSection") throw new Error(`Home sections published as ${kept.join(", ")}`);
});

await check("Studio Health checks the previewed page, shows a finding and opens its part", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  // A known problem inside a built-in part (a nameless 12×12 button in the footer), so the check doesn't depend on
  // what the shop's live content happens to contain.
  await page.frames().find(f => f !== page.mainFrame()).evaluate(() => {
    const footer = document.querySelector("footer") || document.body;
    const part = document.createElement("div");
    part.setAttribute("data-studio-target", "style:footer|copy:Footer");
    part.setAttribute("data-studio-label", "Footer");
    part.innerHTML = '<button type="button" data-e2e-health style="width:12px;height:12px;padding:0;border:0"></button>';
    footer.appendChild(part);
  });
  await page.getByRole("button", { name: "Theme actions" }).click();
  await page.getByRole("menuitem", { name: "Studio Health" }).click();
  // On a computer Health opens in the Workbench docked under the preview (3.0 phase 1), not a dialog.
  const dialog = page.locator("[data-studio-workbench]");
  await dialog.getByText("Checking Home at desktop size").waitFor({ timeout: 5000 });
  const finding = dialog.locator('[data-health-id^="noname:"]').first();
  await finding.waitFor({ timeout: 5000 });
  // Show me closes Health, scrolls the preview to it and offers the way back.
  await finding.getByRole("button", { name: "Show me" }).click();
  await page.getByRole("button", { name: "Back to Health" }).click();
  await dialog.locator("[data-health-id]").first().waitFor({ timeout: 5000 });
  await dialog.locator('[data-health-id^="noname:"]').first().getByRole("button", { name: "Edit this part" }).click();
  await page.locator("[data-studio-element-inspector], [data-studio-panel='section-inspector'], .studio-inspector [role=tab]").first().waitFor({ timeout: 5000 });
  if (await page.getByRole("heading", { name: "Whole site" }).isVisible()) throw new Error("Edit this part opened nothing");
  // Publish says how the page checks out.
  await page.keyboard.press("Escape");
  await showList(page); await page.getByRole("button", { name: "Add section" }).first().click();
  await page.getByRole("button", { name: /^Newsletter/ }).first().click();
  await page.getByRole("button", { name: "Publish", exact: true }).click();
  const line = page.locator("[data-publish-health]");
  await line.waitFor({ timeout: 5000 });
  if (!/Studio Health checked Home on desktop only/.test(await line.textContent())) throw new Error(`publish line reads "${await line.textContent()}"`);
});

await check("Check every page: audits each kind of page in a hidden preview, Stop works, Open this page switches the canvas", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  await page.getByRole("button", { name: "Theme actions" }).click();
  await page.getByRole("menuitem", { name: "Studio Health" }).click();
  const wb = page.locator("[data-studio-workbench]");
  const panel = wb.locator("[data-studio-site-health-panel]");
  await panel.waitFor({ timeout: 5000 });
  // Stop ends a run part-way and removes the hidden page.
  await panel.getByRole("button", { name: "Check every page" }).click();
  await panel.getByRole("button", { name: "Stop" }).click();
  await panel.getByRole("button", { name: /^Check every page/ }).waitFor({ timeout: 15000 });
  await page.waitForFunction(() => !document.querySelector("iframe[data-studio-site-health]"), null, { timeout: 5000 });
  // A full run lists Home, a book page and a custom page, each with its own count.
  await panel.getByRole("button", { name: /^Check every page/ }).click();
  await panel.getByText(/Checking \d+ of \d+/).waitFor({ timeout: 5000 });
  await panel.locator("[data-site-health-summary]").waitFor({ timeout: 5000 });
  await panel.getByRole("button", { name: "Stop" }).waitFor({ state: "detached", timeout: 240000 });
  for (const id of ["home", "book:default", "wishlist", "404"]) await panel.locator(`[data-site-page="${id}"]`).waitFor({ timeout: 2000 });
  if (!(await panel.locator('[data-site-page^="page:"]').count())) throw new Error("no custom page was checked");
  const summary = await panel.locator("[data-site-health-summary]").textContent();
  if (!/pages? checked/.test(summary)) throw new Error(`summary reads "${summary}"`);
  if (await page.locator("iframe[data-studio-site-health]").count()) throw new Error("a hidden page was left behind");
  if (!(await page.evaluate(() => Object.keys(localStorage).some(k => k.startsWith("studio-site-health-v1:"))))) throw new Error("the run wasn't remembered");
  // Nothing was written while checking.
  if ((await calls(page)).some(c => c.method === "saveDesign")) throw new Error("checking every page wrote the design");
  // Open this page shows the book page on the canvas.
  const book = panel.locator('[data-site-page="book:default"]');
  // Open the row directly: an open <details> has open="" (falsy), so toggling on the attribute would close it.
  await book.locator("details").evaluate(d => { d.open = true; });
  await book.getByRole("button", { name: "Open this page" }).click();
  await page.waitForFunction(() => /\/books\//.test(document.querySelector('iframe[title="Live preview"]')?.getAttribute("src") || ""), null, { timeout: 10000 });
});

await check("Check every page scrolls through so sections that fade in lower down are checked; Open this page on the current page re-checks it", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  await page.evaluate(() => {
    const f = window.__studioFixture;
    const draft = JSON.parse(JSON.stringify(f.settings.draftDesign || f.settings.design || {}));
    const filler = Array.from({ length: 5 }, (_, i) => ({ id: `filler${i}`, type: "RichTextSection", settings: { html: "<p>Filler</p>".repeat(12) } }));
    f.remoteSave({ ...draft, showHero: true, heroPage: { sections: [...filler, { id: "lowest", type: "RichTextSection", settings: { animation: "fade-up", html: '<p><a href="#">Go nowhere</a></p>' } }] } });
  });
  await page.frameLocator('iframe[title="Live preview"]').getByText("Go nowhere").first().waitFor({ state: "attached", timeout: 15000 });
  await page.getByRole("button", { name: "Theme actions" }).click();
  await page.getByRole("menuitem", { name: "Studio Health" }).click();
  const panel = page.locator("[data-studio-site-health-panel]");
  await panel.getByRole("button", { name: "Check every page" }).click();
  await panel.getByRole("button", { name: "Stop" }).waitFor({ state: "detached", timeout: 240000 });
  await panel.locator('[data-site-page="home"] [data-site-finding="nowhere:s:lowest"]').waitFor({ state: "attached", timeout: 2000 });
  // The canvas already shows Home: Open this page checks it again straight away instead of waiting for a reload.
  const stamp = page.locator("[data-studio-workbench] .studio-health > .studio-health-bar span").first();
  const before = await stamp.textContent();
  await page.waitForTimeout(1100);
  await panel.locator('[data-site-page="home"]').getByRole("button", { name: "Open this page" }).click();
  await page.waitForFunction(([sel, old]) => document.querySelector(sel)?.textContent !== old, ["[data-studio-workbench] .studio-health > .studio-health-bar span", before], { timeout: 5000 });
});

await check("Rewrite with AI: a section title is rewritten as one undoable change, and a Text & labels {placeholder} is kept", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  // The fixture answers AI requests itself (setAiTransport), so nothing reaches Google.
  await page.evaluate(() => {
    window.__studioFixture.aiAnswer = body => body.task === "rewrite"
      ? { status: 200, data: { result: { text: body.input.text.includes("{year}") ? "Copyright {year}, the press" : "Letters from the press" } } }
      : undefined;
  });
  await showList(page); await page.getByRole("button", { name: "Add section" }).first().click();
  await page.getByRole("button", { name: /^Newsletter/ }).first().click();
  const rewrite = page.getByRole("button", { name: "Rewrite Title with AI" });
  await rewrite.click();
  await page.getByRole("button", { name: "Friendlier" }).click();
  const frame = page.frameLocator('iframe[title="Live preview"]');
  await frame.getByText("Letters from the press").first().waitFor({ timeout: 10000 });
  const asked = (await calls(page)).find(c => c.method === "aiWrite").args[0];
  if (asked.task !== "rewrite" || asked.input.how !== "friendlier" || !/Newsletter/.test(asked.input.where)) throw new Error(`asked ${JSON.stringify(asked)}`);
  await page.getByRole("button", { name: "Undo" }).first().click();
  await frame.getByText("Letters from the press").first().waitFor({ state: "detached", timeout: 10000 });
  // Text & labels: the {year} placeholder survives, and an answer that drops it changes nothing.
  await page.getByRole("button", { name: "Text & labels", exact: true }).first().click();
  await page.getByRole("button", { name: /^Footer/ }).first().click();
  await page.getByRole("button", { name: /^Bottom row/ }).click();
  const field = page.locator('[data-copy-key="footerCopyright"]');
  // The button shows while the pointer is on its field, wherever the list has put it.
  await field.hover();
  await field.getByRole("button", { name: /^Rewrite .* with AI$/ }).click();
  await field.getByRole("button", { name: "Improve" }).click();
  await page.waitForFunction(() => document.querySelector('[data-copy-key="footerCopyright"] input, [data-copy-key="footerCopyright"] textarea')?.value === "Copyright {year}, the press", null, { timeout: 10000 });
  await page.evaluate(() => { window.__studioFixture.aiAnswer = () => ({ status: 200, data: { result: { text: "No placeholder here" } } }); });
  await field.getByRole("button", { name: /^Rewrite .* with AI$/ }).click();
  await field.getByRole("button", { name: "Shorter" }).click();
  await expectText(page, "dropped a {placeholder}");
  const value = await field.locator("input, textarea").first().inputValue();
  if (value !== "Copyright {year}, the press") throw new Error(`the field changed to "${value}"`);
});

await check("Rewrite with AI on rich text: the toast's Undo puts the old words back even after the editor tidies the HTML", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  await page.evaluate(() => {
    window.__studioFixture.aiAnswer = body => body.task === "rewrite"
      ? { status: 200, data: { result: { text: "<p><b>Our</b> story, told <a href=\"/page/about\">here</a>.</p>" } } }
      : undefined;
  });
  await showList(page); await page.getByRole("button", { name: "Add section" }).first().click();
  await page.getByRole("button", { name: /^Text Content/ }).first().click();
  await page.getByRole("button", { name: "Rewrite Content with AI" }).click();
  await page.getByRole("button", { name: "Improve" }).click();
  const frame = page.frameLocator('iframe[title="Live preview"]');
  await frame.getByText("story, told").first().waitFor({ timeout: 10000 });
  await page.waitForTimeout(400);
  await page.getByRole("button", { name: "Undo" }).first().click();
  await frame.getByText("story, told").first().waitFor({ state: "detached", timeout: 10000 });
  await frame.getByText("Add your mission statement").first().waitFor({ timeout: 10000 });
});

await check("Draft a section with AI: the draft shows on the page, Add to page saves one section with its blocks, and a missing key points at the AI settings", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  await showList(page); await page.getByRole("button", { name: "Add section" }).first().click();
  // No key yet: the fixture answers like the real server does.
  const draft = page.locator("[data-studio-ai-draft]");
  await draft.locator("summary").click();
  await draft.getByRole("combobox", { name: "Kind of section to draft" }).selectOption("FAQSection");
  await draft.getByRole("textbox", { name: "What should the section say" }).fill("Shipping and pre-orders");
  await draft.getByRole("button", { name: "Draft it" }).click();
  await draft.getByRole("link", { name: "Open AI settings" }).waitFor({ timeout: 5000 });
  await page.evaluate(() => {
    window.__studioFixture.aiAnswer = body => body.task === "sectionDraft"
      ? { status: 200, data: { result: { title: "Shipping, simply", subtitle: "", items: [{ question: "Where do you ship?", answer: "Canada and abroad." }, { question: "When do pre-orders ship?", answer: "On release day." }] } } }
      : undefined;
  });
  await draft.getByRole("button", { name: "Draft it" }).click();
  const frame = page.frameLocator('iframe[title="Live preview"]');
  await frame.getByText("Shipping, simply").first().waitFor({ timeout: 10000 });
  if ((await calls(page)).some(c => c.method === "saveDesign")) throw new Error("a draft was saved before Add to page");
  await draft.getByRole("button", { name: "Add to page" }).click();
  await page.getByRole("button", { name: "Save draft" }).click();
  await page.waitForFunction(() => window.__studioFixture.calls.some(c => c.method === "saveDesign"));
  const saved = (await calls(page)).filter(c => c.method === "saveDesign").pop().args[0].design;
  const faqs = (saved.heroPage?.sections || []).filter(x => x.type === "FAQSection" && x.settings.title === "Shipping, simply");
  if (faqs.length !== 1) throw new Error(`expected one drafted FAQ, got ${faqs.length}`);
  if ((faqs[0].settings.items || []).map(b => b.question).join("|") !== "Where do you ship?|When do pre-orders ship?") throw new Error(`items ${JSON.stringify(faqs[0].settings.items)}`);
  if ((faqs[0].settings.items || []).some(b => !b.id)) throw new Error("drafted blocks have no ids");
});

await check("Workbench: W opens it, Changes jumps back through edits, Setup's Show me opens Theme settings, G then T switches workspace", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  const wb = page.locator("[data-studio-workbench]");
  await wb.waitFor({ timeout: 5000 });
  // Three named edits: add three sections.
  for (let i = 0; i < 3; i++) {
    await showList(page); await page.getByRole("button", { name: "Add section" }).first().click();
    await page.getByRole("button", { name: /^Newsletter/ }).first().click();
    await page.keyboard.press("Escape");
  }
  const count = async () => page.evaluate(() => document.querySelectorAll(".studio-tree-section").length);
  await wb.getByRole("tab", { name: /Changes/ }).click();
  const steps = wb.locator(".studio-workbench-steps li");
  if ((await steps.count()) < 4) throw new Error(`expected at least 4 rows in Changes, got ${await steps.count()}`);
  const current = wb.locator('.studio-workbench-steps li[data-state="current"]');
  const before = await count();
  // Jump back two steps in one click.
  const rows = await steps.count();
  await steps.nth(rows - 3).getByRole("button").click();
  await wb.locator('.studio-workbench-steps li[data-state="future"]').nth(1).waitFor({ timeout: 5000 });
  if ((await current.count()) !== 1) throw new Error("no current step after the jump");
  const after = await count();
  if (after !== before - 2) throw new Error(`jumping back two steps left ${after} sections (was ${before})`);
  await wb.getByText("Different from the live shop").waitFor({ timeout: 5000 });
  // W closes and reopens the Workbench (plain keys work when no field has focus).
  await page.evaluate(() => (document.activeElement)?.blur?.());
  await page.keyboard.press("w");
  await page.locator('[data-studio-workbench][data-open="false"]').waitFor({ timeout: 5000 });
  await page.keyboard.press("w");
  await page.locator('[data-studio-workbench][data-open="true"]').waitFor({ timeout: 5000 });
  // Setup: Show me on the logo item opens Theme settings at Logo & wordmark.
  await wb.getByRole("tab", { name: /Setup/ }).click();
  await wb.getByText(/of \d+ done/).waitFor({ timeout: 5000 });
  const themeRow = wb.locator(['logo', 'colors', 'fonts', 'share'].map(id => `[data-setup-id="${id}"][data-done="false"]`).join(", ")).first();
  if (!(await themeRow.count())) throw new Error("expected an open Theme settings item in Setup");
  await themeRow.getByRole("button", { name: "Show me" }).click();
  await page.locator('.studio-rail button[aria-pressed="true"]', { hasText: "Theme" }).waitFor({ timeout: 5000 });
  // G then L goes to Page layout; G then T back to Theme settings.
  await page.evaluate(() => (document.activeElement)?.blur?.());
  await page.keyboard.press("g"); await page.keyboard.press("l");
  await page.locator('.studio-rail button[aria-pressed="true"]', { hasText: "Layout" }).waitFor({ timeout: 5000 });
  await page.keyboard.press("g"); await page.keyboard.press("t");
  await page.locator('.studio-rail button[aria-pressed="true"]', { hasText: "Theme" }).waitFor({ timeout: 5000 });
});

await check("Themes saves the draft as a theme, previews a look without changing the draft, and creates a share link", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  await page.getByRole("button", { name: "Themes", exact: true }).click();
  const panel = page.locator("[data-studio-panel='themes']");
  await panel.locator("[data-theme-card='live']").waitFor({ timeout: 5000 });
  // Save as a theme.
  await panel.getByRole("button", { name: "Save as a theme…" }).click();
  const ask = page.getByRole("dialog", { name: "Save to My themes" });
  await ask.getByRole("textbox").fill("Autumn test");
  await ask.getByRole("button", { name: "Save theme" }).click();
  await panel.getByText("Autumn test").waitFor({ timeout: 5000 });
  // Preview a ready-made look: the canvas changes, the draft doesn't.
  const before = JSON.stringify((await page.evaluate(() => window.__studioFixture.calls)).filter(c => c.method === "saveDesign"));
  const preset = panel.locator("[data-theme-card^='preset:']").first();
  await preset.getByRole("button", { name: "Preview" }).click();
  await page.locator("[data-studio-theme-preview]").waitFor({ timeout: 5000 });
  if (await page.locator("[data-studio-status=\"unsaved\"]").isVisible()) throw new Error("previewing a look changed the draft");
  await page.locator("[data-studio-theme-preview]").getByRole("button", { name: "Stop preview" }).click();
  await page.locator("[data-studio-theme-preview]").waitFor({ state: "detached", timeout: 5000 });
  if (JSON.stringify((await page.evaluate(() => window.__studioFixture.calls)).filter(c => c.method === "saveDesign")) !== before) throw new Error("preview saved something");
  // Share a preview link of the draft.
  await panel.locator("[data-theme-card='draft']").getByRole("button", { name: "Share a preview link" }).click();
  const share = page.getByRole("dialog", { name: /Share a preview/ });
  await share.getByRole("button", { name: "Create link" }).click();
  const link = await share.locator("[data-share-link] input").inputValue();
  if (!/\?themePreview=fixtureToken/.test(link)) throw new Error(`share link reads "${link}"`);
  if (!(await calls(page)).some(c => c.method === "createPreviewLink" && c.args[1] === 7)) throw new Error("no 7-day link was created");
  await share.locator("[data-preview-link]").first().getByRole("button", { name: "Turn off" }).click();
  await page.getByRole("dialog", { name: "Turn off this preview link?" }).getByRole("button", { name: "Turn off link" }).click();
  await page.waitForFunction(() => window.__studioFixture.calls.some(c => c.method === "revokePreviewLink"));
});

await check("Schedule publishing saves a campaign in Toronto time and lists it, from the Publish dialog", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  await showList(page); await page.getByRole("button", { name: "Add section" }).first().click();
  await page.getByRole("button", { name: /^Newsletter/ }).first().click();
  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await page.getByRole("button", { name: "Schedule instead…" }).click();
  const dialog = page.getByRole("dialog", { name: "Schedule publishing" });
  await dialog.locator("[data-scheduler-health='never']").waitFor({ timeout: 5000 });
  await dialog.getByLabel("Campaign: from a time until a time, then switch back").check();
  const fields = dialog.locator('input[type="datetime-local"]');
  await fields.nth(0).fill("2031-03-02T09:00");
  await fields.nth(1).fill("2031-03-09T18:30");
  await dialog.getByRole("button", { name: "Schedule campaign" }).click();
  await dialog.locator("[data-schedule-id]").first().waitFor({ timeout: 5000 });
  const add = (await calls(page)).find(c => c.method === "addThemeSchedule");
  if (add?.args[0].startAt !== "2031-03-02T14:00:00.000Z" || add?.args[0].endAt !== "2031-03-09T22:30:00.000Z") throw new Error(`saved ${JSON.stringify(add?.args[0])}`);
  if ((await calls(page)).some(c => c.method === "saveDesign")) throw new Error("scheduling published or saved the draft");
  await dialog.locator("[data-schedule-id]").first().getByRole("button", { name: "Cancel" }).click();
  await page.getByRole("dialog", { name: /^Cancel “/ }).getByRole("button", { name: "Cancel schedule" }).click();
  await page.waitForFunction(() => window.__studioFixture.calls.some(c => c.method === "cancelThemeSchedule"));
});

await check("an edit while a theme preview is showing ends the preview, and the canvas shows the edit", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  await showList(page); await page.getByRole("button", { name: "Add section" }).first().click();
  await page.getByRole("button", { name: /^Newsletter/ }).first().click();
  await expectList(page, "Home · 1 section");
  await page.getByRole("button", { name: "Themes", exact: true }).click();
  const panel = page.locator("[data-studio-panel='themes']");
  await panel.locator("[data-theme-card^='preset:']").first().getByRole("button", { name: "Preview" }).click();
  await page.locator("[data-studio-theme-preview]").waitFor({ timeout: 5000 });
  // Undo changes the draft: the canvas must stop showing the previewed look and follow the draft.
  await page.locator("[data-studio-theme-preview]").click({ position: { x: 24, y: 6 } }); // inside the strip's rounded corner
  await page.keyboard.press(`${mod}+z`);
  await page.locator("[data-studio-theme-preview]").waitFor({ state: "detached", timeout: 5000 });
  await page.getByRole("button", { name: "Page layout", exact: true }).first().click();
  await expectList(page, "Home · 0 sections");
});

await check("Pages shows the page being edited in the canvas, with unsaved words", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  await page.getByRole("button", { name: "Pages", exact: true }).click();
  await page.getByRole("button", { name: "Edit About" }).click();
  await page.waitForFunction(() => document.querySelector("iframe[title=\"Live preview\"]")?.getAttribute("src")?.includes("/page/about"), null, { timeout: 5000 });
  await expectText(page, "Preview connected", 30000);
  await page.locator(".studio-page-body .ql-editor").click();
  await page.keyboard.type(" Unsaved canvas words");
  await page.frameLocator("iframe[title=\"Live preview\"]").first().getByText("Unsaved canvas words").first().waitFor({ timeout: 10000 });
});

await check("a page that loads after the draft changed still shows the unsaved draft", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  await page.evaluate(() => {
    const f = window.__studioFixture;
    const draft = JSON.parse(JSON.stringify(f.settings.draftDesign || f.settings.design || {}));
    f.remoteSave({ ...draft, copy: { ...(draft.copy || {}), trackTitle: "Where is my parcel" } });
  });
  await page.getByRole("button", { name: "Page to edit" }).click();
  await page.getByRole("combobox", { name: "Find a page, collection or book" }).fill("Order tracking");
  await page.keyboard.press("Enter");
  await page.waitForFunction(() => document.querySelector("iframe[title=\"Live preview\"]")?.getAttribute("src")?.includes("/track"), null, { timeout: 5000 });
  await page.frameLocator("iframe[title=\"Live preview\"]").first().getByText("Where is my parcel").first().waitFor({ timeout: 15000 });
});

await check("a single click on header words opens that header part, not the search", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  const frame = page.frameLocator("iframe[title=\"Live preview\"]").first();
  await frame.locator("header [data-studio-copy='navSearch']").first().click({ timeout: 15000 });
  await more(page);
  await page.locator("[data-studio-element-inspector]").waitFor({ timeout: 8000 });
  if (await frame.locator("[role=dialog]").count()) throw new Error("the click opened the search instead of selecting the header");
});

await check("Pop-ups opens the cookie banner in the preview even after it was answered", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  const frame = page.frameLocator("iframe[title=\"Live preview\"]").first();
  if (await frame.getByText("your call.").count()) throw new Error("the answered cookie banner showed before Studio asked for it");
  const panel = page.locator(".studio-structure");
  await panel.locator("summary", { hasText: "Pop-ups" }).click();
  await panel.locator(".studio-structure-row", { hasText: "Cookie banner" }).getByRole("button", { name: "Open in preview" }).click();
  await frame.getByText("your call.").first().waitFor({ timeout: 8000 });
  // Answering it in the preview never changes this browser's real answer.
  await frame.getByRole("button", { name: /accept/i }).first().click();
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("lm:cookie-consent") || "null")?.decidedAt);
  if (saved !== "2026-01-01T00:00:00.000Z") throw new Error(`the preview changed the saved cookie answer (${saved})`);
}, "", page => page.addInitScript(() => {
  try { localStorage.setItem("lm:cookie-consent", JSON.stringify({ necessary: true, analytics: false, marketing: false, decidedAt: "2026-01-01T00:00:00.000Z" })); } catch { /* blocked */ }
}));

await check("a full-page link inside the preview moves Studio to that page", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  await page.frames().find(f => f !== page.mainFrame()).evaluate(() => { location.assign("/page/about?preview=true"); });
  await page.waitForFunction(() => document.querySelector("[aria-label='Page to edit']")?.textContent?.includes("About"), null, { timeout: 15000 });
});

await check("a custom page takes uploaded and pasted pictures, with size, position and description", desktop, async page => {
  await page.getByRole("button", { name: "Pages", exact: true }).click();
  await page.getByRole("button", { name: "Edit About" }).click();
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAFElEQVR4nGP4z8DAwMDAxMDAwAAAGQAD/7+5zQAAAABJRU5ErkJggg==", "base64");
  await page.locator('input[aria-label="Upload pictures"]').setInputFiles({ name: "spread.png", mimeType: "image/png", buffer: png });
  const tools = page.getByRole("group", { name: "Selected picture" });
  await tools.waitFor({ timeout: 10000 });
  await tools.getByRole("button", { name: "Medium" }).click();
  await tools.getByRole("button", { name: "Line up centre" }).click();
  await tools.getByLabel("Picture description").pressSequentially("Open book spread");
  if (await tools.getByLabel("Picture description").inputValue() !== "Open book spread") throw new Error("typing a description closed the picture tools");
  // A pasted picture is uploaded too, never kept as data: text.
  await page.locator(".studio-page-body .ql-editor").click();
  await page.evaluate(b64 => {
    const bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
    const data = new DataTransfer();
    data.items.add(new File([bytes], "pasted.png", { type: "image/png" }));
    document.querySelector(".studio-page-body .ql-editor").dispatchEvent(new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true }));
  }, png.toString("base64"));
  await page.waitForFunction(() => document.querySelectorAll(".studio-page-body .ql-editor img").length === 2, null, { timeout: 10000 });
  await expectText(page, "2 pictures");
  await page.getByRole("button", { name: "Save page" }).click();
  await page.waitForFunction(() => window.__studioFixture.calls.some(c => c.method === "updatePage"), null, { timeout: 10000 });
  const body = (await calls(page)).find(c => c.method === "updatePage").args[1].body;
  if (/src="data:/.test(body)) throw new Error("a picture was saved inline as data: text");
  const placed = body.match(/<p class="ql-align-center"><img [^>]*alt="Open book spread"[^>]*><\/p>/)?.[0] || "";
  if (!/src="https:\/\/example\.invalid\//.test(placed) || !placed.includes('alt="Open book spread"') || !placed.includes('width="50%"')) throw new Error(`saved body ${body}`);
  if (!body.startsWith("<p>We publish books.</p>")) throw new Error(`the picture's position moved the text: ${body}`);
  if ((body.match(/<img /g) || []).length !== 2) throw new Error(`expected two pictures in ${body}`);
});

await check("Rewrite with AI on a custom page keeps its picture and centring, with its own Undo", desktop, async page => {
  await page.getByRole("button", { name: "Pages", exact: true }).click();
  await page.getByRole("button", { name: "Edit About" }).click();
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAFElEQVR4nGP4z8DAwMDAxMDAwAAAGQAD/7+5zQAAAABJRU5ErkJggg==", "base64");
  await page.locator('input[aria-label="Upload pictures"]').setInputFiles({ name: "spread.png", mimeType: "image/png", buffer: png });
  const tools = page.getByRole("group", { name: "Selected picture" });
  await tools.waitFor({ timeout: 10000 });
  await tools.getByRole("button", { name: "Line up centre" }).click();
  // The fixture's AI rewrites only the words it is sent; the picture never goes to it.
  await page.evaluate(() => {
    window.__studioFixture.aiAnswer = body => body.task === "rewrite"
      ? { status: 200, data: { result: { text: body.input.text.replace("We publish books.", "We print and publish books.") } } }
      : undefined;
  });
  const editor = page.locator(".studio-page-body .ql-editor");
  const rewrite = async how => {
    await page.getByRole("button", { name: "Rewrite Page text with AI" }).click();
    await page.getByRole("button", { name: how }).click();
  };
  await rewrite("Improve");
  await page.waitForFunction(() => document.querySelector(".studio-page-body .ql-editor")?.textContent.includes("We print and publish books."), null, { timeout: 10000 });
  const asked = (await calls(page)).filter(c => c.method === "aiWrite").pop().args[0];
  if (/<img|https?:|data:/.test(asked.input.text) || !asked.input.text.includes("[[keep-1]]") || asked.input.where !== "Pages › About") throw new Error(`sent to the AI: ${JSON.stringify(asked.input)}`);
  if (await editor.locator("p.ql-align-center img").count() !== 1) throw new Error(`the centred picture was lost: ${await editor.innerHTML()}`);
  // The toast's Undo puts the old words back (page edits aren't in Studio's history).
  await page.getByRole("status").filter({ hasText: "Rewrote" }).getByRole("button", { name: "Undo" }).click();
  await page.waitForFunction(() => !document.querySelector(".studio-page-body .ql-editor")?.textContent.includes("We print"), null, { timeout: 10000 });
  if (await editor.locator("p.ql-align-center img").count() !== 1) throw new Error("Undo lost the picture");
  // An answer that drops the picture changes nothing.
  await page.evaluate(() => { window.__studioFixture.aiAnswer = () => ({ status: 200, data: { result: { text: "<p>Only words now.</p>" } } }); });
  await rewrite("Shorter");
  await expectText(page, "moved or dropped a picture");
  if ((await editor.textContent()).includes("Only words now")) throw new Error("an answer without the picture replaced the page");
  await page.evaluate(() => {
    window.__studioFixture.aiAnswer = body => ({ status: 200, data: { result: { text: body.input.text.replace("We publish books.", "We print and publish books.") } } });
  });
  await rewrite("Improve");
  await page.waitForFunction(() => document.querySelector(".studio-page-body .ql-editor")?.textContent.includes("We print and publish books."), null, { timeout: 10000 });
  await page.getByRole("button", { name: "Save page" }).click();
  await page.waitForFunction(() => window.__studioFixture.calls.some(c => c.method === "updatePage"), null, { timeout: 10000 });
  const body = (await calls(page)).find(c => c.method === "updatePage").args[1].body;
  if (!body.startsWith("<p>We print and publish books.</p>") || !/<p class="ql-align-center"><img [^>]*src="https:\/\/example\.invalid\//.test(body)) throw new Error(`saved body ${body}`);
});

await check("a custom page's search listing fills in from the page", desktop, async page => {
  await page.getByRole("button", { name: "Pages", exact: true }).click();
  await page.getByRole("button", { name: "Edit About" }).click();
  await page.getByRole("button", { name: "Auto-fill from page" }).click();
  if (await page.getByLabel("Title on Google").inputValue() !== "About") throw new Error("search title wasn't filled from the page title");
  const preview = page.getByLabel("Search result preview");
  if (!/About — /.test(await preview.innerText()) || !(await preview.innerText()).includes("We publish books.")) throw new Error(`search preview: ${await preview.innerText()}`);
  await expectText(page, "with the shop name");
  if (await page.getByLabel("Description on Google").inputValue() !== "We publish books.") throw new Error("description wasn't filled from the page text");
  if ((await calls(page)).some(c => c.method === "updatePage")) throw new Error("auto-fill saved before Save page");
  await page.locator(".studio-sidebar").getByRole("button", { name: "All pages" }).click();
  await page.getByRole("button", { name: "Discard changes" }).click();
  // Find anything › "Fill in missing search listings" runs the same fill.
  await page.keyboard.press(`${mod}+k`);
  await page.getByRole("dialog").getByRole("combobox").fill("fill in missing search");
  await page.getByRole("dialog").getByRole("option", { name: /Fill in missing search listings/ }).first().click();
  await page.getByRole("button", { name: /^Fill in \d+ pages?$/ }).click();
  await page.waitForFunction(() => window.__studioFixture.calls.some(c => c.method === "updatePage"), null, { timeout: 10000 });
  const about = (await calls(page)).find(c => c.method === "updatePage" && c.args[0] === "p1")?.args[1];
  if (about?.seoTitle !== "About" || about?.metaDescription !== "We publish books.") throw new Error(`saved ${JSON.stringify(about)}`);
  if ("body" in about) throw new Error("bulk fill rewrote the page body");
  await page.getByRole("button", { name: /Fill in missing search listings/ }).waitFor({ state: "detached", timeout: 5000 });
});

await check("a page can be hidden from search engines and says so in the page list", desktop, async page => {
  await page.getByRole("button", { name: "Pages", exact: true }).click();
  await page.getByRole("button", { name: "Edit About" }).click();
  await page.getByLabel(/Hide from search engines/).check();
  await page.getByRole("button", { name: "Save page" }).click();
  await page.waitForFunction(() => window.__studioFixture.calls.some(c => c.method === "updatePage"), null, { timeout: 10000 });
  const about = (await calls(page)).find(c => c.method === "updatePage" && c.args[0] === "p1")?.args[1];
  if (about?.seoNoindex !== true) throw new Error(`saved ${JSON.stringify(about)}`);
  if (process.env.STUDIO_SHOTS) await page.screenshot({ path: `${process.env.STUDIO_SHOTS}/page-hidden-from-search.png` });
  await page.locator(".studio-sidebar").getByRole("button", { name: "All pages" }).click();
  await expectText(page, "Hidden from search");
});

// Theme settings helpers: open a category card on the Theme settings home, then set one control.
const openStyleCategory = async (page, title) => {
  await page.getByRole("button", { name: "Theme settings", exact: true }).first().click();
  const back = page.getByRole("button", { name: "Whole site", exact: true });
  if (await back.count()) await back.first().click();
  await page.getByText("Where is it on the shop?").first().waitFor({ timeout: 5000 });
  await page.getByRole("button", { name: new RegExp("^" + title.replace(/[.*+?^${}()|[\]\\&]/g, "\\$&")) }).first().click();
};
const styleControl = (page, key, tag) => page.locator(`[data-style-key="${key}"] ${tag}`).first();
// Search Theme settings for a control by its label and wait for its field.
const findStyleField = async (page, label, key) => {
  await page.getByRole("button", { name: "Theme settings", exact: true }).first().click();
  const back = page.getByRole("button", { name: "Whole site", exact: true });
  if (await back.count()) await back.first().click();
  await page.getByLabel("Search style settings").fill(label);
  await page.locator(`[data-style-key="${key}"]`).first().waitFor({ timeout: 5000 });
};
const openStyleField = async (page, key) => {
  if (await page.locator(`[data-style-key="${key}"]`).count()) return;
  // The field may sit in a folded sub-section: open them all.
  // Click the first folded one each time: positions shift as they open, so a list taken up front skips every other one.
  const folded = page.locator(".studio-subsection-toggle[aria-expanded=false]");
  for (let i = 0; i < 40 && await folded.count() && !(await page.locator(`[data-style-key="${key}"]`).count()); i++) {
    await folded.first().click({ timeout: 5000 }).catch(() => {});
  }
  await page.locator(`[data-style-key="${key}"]`).first().waitFor({ timeout: 5000 });
};

await check("full width and the shop filter bar: off until switched on, then the shop runs to the edges with All · categories · In stock (no numbers)", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  const preview = () => page.frames().find(f => /preview=true/.test(f.url()));
  const frame = page.frameLocator("iframe[title=\"Live preview\"]").first();
  await frame.locator("[data-studio-label='Product grid']").first().waitFor({ timeout: 15000 });
  if (await frame.locator(".fm-filter-bar").count()) throw new Error("the filter bar shows before it is switched on");
  const toggle = async (label, key) => { await findStyleField(page, label, key); await page.locator(`[data-style-key="${key}"] [role=switch]`).first().click(); };
  await toggle("full screen width", "fullWidth");
  await preview().waitForFunction(() => { const m = document.querySelector("[data-catalog-container]"); return !!m && getComputedStyle(m).maxWidth === "100%"; }, null, { timeout: 10000 });
  await toggle("shop filter bar beside", "showShopFilterBar");
  await findStyleField(page, "Heading (leave empty", "catalogHeading");
  await styleControl(page, "catalogHeading", "input").fill("Publications");
  await findStyleField(page, "Heading case", "catalogHeadingCase");
  await styleControl(page, "catalogHeadingCase", "select").selectOption("none");
  const bar = frame.locator(".fm-filter-bar");
  await bar.waitFor({ timeout: 10000 });
  const words = (await bar.locator("a, button").allInnerTexts()).join(" ");
  // Category chips are real links to their collection pages (crawlable); In stock stays a button.
  if (!(await bar.locator("a[href*=\"/collections/\"]").count())) throw new Error("the filter bar category chips are not links");
  if (/\d/.test(words)) throw new Error(`the filter bar shows numbers: ${words}`);
  if (!/in stock/i.test(words)) throw new Error(`no In stock button: ${words}`);
  await preview().waitForFunction(() => { const h = document.querySelector(".fm-catalog-heading"); return !!h && getComputedStyle(h).textTransform === "none"; }, null, { timeout: 10000 });
});

await check("the default shop header follows the Header menu, link colour, sticker pills and the category limit", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  const frame = page.frameLocator("iframe[title=\"Live preview\"]").first();
  const bar = frame.locator("header [data-studio-label='Category bar']");
  await bar.waitFor({ timeout: 15000 });
  // Navigation › Header menu: a new link shows in the Reference header (it used to show only in Modern).
  await page.getByRole("button", { name: "Navigation", exact: true }).first().click();
  await page.locator("[data-studio-panel='menus:links']").getByRole("button", { name: "Add link" }).click();
  await bar.locator("nav a").first().waitFor({ timeout: 10000 });
  // Shop categories says how many the Reference header shows.
  await page.locator("[data-reference-limit='1']").waitFor({ timeout: 5000 });
  const before = await bar.locator(":scope > button, :scope > a").count();
  await openStyleCategory(page, "Shop page masthead & covers");
  if (await styleControl(page, "catalogLayoutStyle", "select").inputValue() !== "reference") throw new Error("Layout control does not show the Reference layout the shop uses");
  await openStyleField(page, "referenceCategoryLimit");
  await styleControl(page, "referenceCategoryLimit", "input[type=range]").fill("4");
  await bar.locator(":scope > button, :scope > a").nth(before).waitFor({ timeout: 10000 });
  await openStyleCategory(page, "Navigation links");
  await styleControl(page, "navLinkColor", "input:not([type=color])").fill("#ff0000");
  await page.frames().find(f => /preview=true/.test(f.url())).waitForFunction(() => {
    const b = document.querySelector("header [data-studio-label='Category bar'] > button, header [data-studio-label='Category bar'] > a");
    return b && getComputedStyle(b).color === "rgb(255, 0, 0)";
  }, undefined, { timeout: 10000 });
  await findStyleField(page, "Nav link style", "navStyle");
  await styleControl(page, "navStyle", "select").selectOption("stickers");
  await bar.locator(".fm-sticker-pill").first().waitFor({ timeout: 10000 });
});

await check("A category's Google listing previews and stays with the category", desktop, async page => {
  // Navigation › Shop categories › Edit › Search engine listing (Shopify's per-collection SEO title and description).
  await page.getByRole("button", { name: "Navigation", exact: true }).first().click();
  const panel = page.locator("[data-studio-panel='menus:categories']");
  await panel.getByRole("button", { name: /^Edit / }).first().click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Title on Google").fill("Photobooks from Toronto");
  await dialog.getByLabel("Description on Google").fill("Small-run photobooks.");
  const preview = dialog.getByLabel("Search result preview");
  await preview.getByText("Photobooks from Toronto", { exact: false }).waitFor({ timeout: 5000 });
  await preview.getByText("Small-run photobooks.").waitFor({ timeout: 5000 });
  await dialog.getByRole("button", { name: "Apply category details" }).click();
  await panel.getByRole("button", { name: /^Edit / }).first().click();
  if (await page.getByRole("dialog").getByLabel("Title on Google").inputValue() !== "Photobooks from Toronto") throw new Error("The Google title was not kept on the category");
});

await check("Theme settings switches start in the state the shop shows", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  await openStyleCategory(page, "Badges & shop labels");
  const sale = page.getByRole("switch", { name: "Sale badge", exact: true }).first();
  if (await sale.getAttribute("aria-checked") !== "true") throw new Error("Sale badge switch shows Off while the shop draws the badge");
  await findStyleField(page, "Line above card title", "catalogCardRuleWidth");
  if (await styleControl(page, "catalogCardRuleWidth", "input[type=range]").inputValue() !== "2") throw new Error("Line above card title shows 0 while the shop draws 2px");
});

await check("the bag's own background wins over the checkout background", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  await openStyleCategory(page, "Checkout");
  await openStyleField(page, "checkoutBgColor");
  await styleControl(page, "checkoutBgColor", "input:not([type=color])").fill("#000000");
  await page.getByRole("button", { name: "Whole site", exact: true }).first().click();
  await page.getByRole("button", { name: "Show Cart drawer (shopping bag) on the page" }).click();
  const frame = page.frames().find(f => /preview=true/.test(f.url()));
  await frame.waitForSelector(".fm-bag", { timeout: 10000 });
  await openStyleCategory(page, "Cart drawer (shopping bag)");
  await openStyleField(page, "cartDrawerBg");
  await styleControl(page, "cartDrawerBg", "input:not([type=color])").fill("#ff0000");
  await frame.waitForFunction(() => getComputedStyle(document.querySelector(".fm-bag")).backgroundColor === "rgb(255, 0, 0)", undefined, { timeout: 10000 });
});

await check("the checkout preview shows a sample book so its look can be edited, and saves no bag", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  const frame = page.frames().find(f => /preview=true/.test(f.url()));
  await frame.waitForFunction(() => location.pathname.endsWith("/checkout") && !!document.querySelector("[data-fm-checkout] form"), undefined, { timeout: 20000 });
  const bag = await frame.evaluate(() => JSON.parse(localStorage.getItem("fm_cart") || "[]"));
  if (bag.length) throw new Error(`the preview put the sample book in the bag: ${JSON.stringify(bag)}`);
}, "#designer?t=cartPage");

await check("a built-in part of the page moves in the list and on the page", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  await showList(page);
  for (let i = 0; i < 2; i++) await page.getByRole("button", { name: "Move Newsletter box up" }).click();
  const frame = page.frames().find(f => /preview=true/.test(f.url()));
  await frame.waitForFunction(() => [...document.querySelectorAll("[data-fm-part]")][0]?.getAttribute("data-fm-part") === "newsletter", undefined, { timeout: 10000 });
}, "#designer?t=storefront");

await check("Escape cancels a spacing drag even when Studio had the keyboard focus", desktop, async page => {
  await showList(page); await page.getByRole("button", { name: "Add section" }).first().click();
  await page.getByRole("button", { name: /^Newsletter/ }).first().click();
  await expectText(page, "Preview connected", 30000);
  await page.waitForTimeout(1500);
  await showList(page);
  await page.locator(".studio-outline .studio-tree-label").first().click();
  const frame = page.frameLocator("iframe[title=\"Live preview\"]").first();
  await frame.locator("[data-studio-overlay][role=toolbar] button").filter({ hasText: /^Spacing$/ }).first().click({ timeout: 10000 });
  const handle = frame.locator('[role=slider][data-spacing-key="paddingBottom"]').first();
  await handle.waitFor({ timeout: 5000 });
  await page.getByRole("button", { name: "Save draft" }).click();
  await page.waitForFunction(() => window.__studioFixture.calls.some(c => c.method === "saveDesign"));
  const saved = () => page.evaluate(() => window.__studioFixture.calls.filter(c => c.method === "saveDesign").pop().args[0].design.heroPage.sections[0].settings.paddingBottom);
  const start = await saved();
  const box = await handle.boundingBox();
  const x = box.x + box.width / 2, y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  for (let i = 1; i <= 8; i++) await page.mouse.move(x, y - i * 4);
  await page.keyboard.press("Escape");
  await page.mouse.up();
  await page.waitForTimeout(800);
  if (!(await page.getByRole("button", { name: "Save draft" }).isDisabled())) throw new Error("Escape did not cancel the drag: the padding change was kept");
  if (await saved() !== start) throw new Error("the cancelled drag was saved");
});

await check("a sticky add-to-bag bar off a book page is marked as showing only on book pages", desktop, async page => {
  await showList(page); await page.getByRole("button", { name: "Add section" }).first().click();
  await page.getByRole("button", { name: /^Sticky add-to-bag bar/ }).first().click();
  await showList(page);
  await page.locator(".studio-outline").getByText("Shows only on book pages").first().waitFor({ timeout: 5000 });
});

await check("adding a section to a custom page makes its text a movable Page content section", desktop, async page => {
  await page.getByRole("button", { name: "Page to edit" }).click();
  await page.getByRole("combobox", { name: /Find a page/ }).fill("About");
  await page.keyboard.press("Enter");
  await page.locator("[data-studio-panel=page-content]").waitFor({ timeout: 10000 });
  await showList(page); await page.getByRole("button", { name: "Add section" }).first().click();
  await page.getByRole("button", { name: /^Newsletter/ }).first().click();
  await showList(page);
  const rows = page.locator(".studio-outline");
  await rows.getByText("2. Page content").waitFor({ timeout: 5000 });
  await rows.getByText("1. Newsletter").waitFor({ timeout: 5000 });
  if (await page.locator("[data-studio-panel=page-content]").count()) throw new Error("the fixed-text card is still shown");
});

await check("a custom page takes a page layout, key facts and a button, and the preview draws them", desktop, async page => {
  await page.getByRole("button", { name: "Page to edit" }).click();
  await page.getByRole("combobox", { name: /Find a page/ }).fill("About");
  await page.keyboard.press("Enter");
  const layouts = page.locator("[data-studio-panel=page-layouts]");
  await layouts.first().waitFor({ timeout: 10000 });
  await layouts.first().getByRole("button", { name: /^Poster/ }).click();
  const preview = page.frameLocator("iframe[title=\"Live preview\"]").first();
  await preview.locator('[data-page-layout="poster"] .pl-picture[data-empty]').waitFor({ timeout: 15000 });
  const settings = page.locator(".studio-inspector");
  await settings.getByRole("textbox", { name: "Opening line", exact: true }).fill("Send us your book.");
  await settings.getByRole("textbox", { name: "Button (blank = no button)", exact: true }).fill("How to submit");
  await preview.locator(".pl-intro").getByText("Send us your book.").waitFor({ timeout: 10000 });
  await preview.locator('a.pl-btn[href^="#page-text-"]').waitFor({ timeout: 10000 });
  await settings.getByRole("button", { name: "Add block…" }).click();
  await page.getByRole("button", { name: /^New fact/ }).click();
  await preview.locator(".pl-fact dt").first().waitFor({ timeout: 10000 });
  await page.getByRole("button", { name: "Save draft" }).click();
  await page.waitForFunction(() => window.__studioFixture.calls.some(c => c.method === "saveDesign"));
  const saved = (await calls(page)).find(c => c.method === "saveDesign").args[0].design["page:about"].sections.find(s => s.type === "PageContentSection").settings;
  if (saved.pageLayout !== "poster" || saved.layoutIntro !== "Send us your book." || saved.items.length !== 1) throw new Error(`saved page layout is wrong: ${JSON.stringify(saved)}`);
  await showList(page);
  await page.locator(".studio-outline").getByText("1. Page content").click();
  await settings.getByRole("button", { name: /^Index/ }).click();
  await preview.locator('[data-page-layout="index"]').waitFor({ timeout: 10000 });
  if (await settings.getByLabel("Picture description (for screen readers)").count()) throw new Error("picture settings are shown for a layout without a picture");
  await settings.getByRole("button", { name: /^Classic/ }).click();
  await preview.locator("[data-page-layout]").waitFor({ state: "detached", timeout: 10000 });
});

await check("mode button names what it does, and the inspector keeps its tab and can move a section", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  const toBrowse = page.getByRole("button", { name: "Browse", exact: true });
  const toEdit = page.getByRole("button", { name: "Edit", exact: true });
  await toBrowse.click();
  if ((await toBrowse.getAttribute("aria-pressed")) !== "true") throw new Error("the Browse button is not marked pressed in Browse mode");
  await page.locator("[data-studio-browse-banner]").waitFor({ state: "visible", timeout: 5000 });
  await toEdit.click();
  if ((await toEdit.getAttribute("aria-pressed")) !== "true") throw new Error("the Edit button is not marked pressed in Edit mode");
  await page.locator("[data-studio-browse-banner]").waitFor({ state: "detached", timeout: 5000 });
  for (let i = 0; i < 2; i++) {
    await showList(page); await page.getByRole("button", { name: "Add section" }).first().click();
    await page.getByRole("button", { name: /^Newsletter/ }).first().click();
  }
  const labels = page.locator(".studio-outline .studio-tree-label");
  await showList(page);
  await labels.first().click();
  await page.locator(".studio-inspector").getByRole("tab", { name: "Style" }).click();
  await showList(page);
  await labels.nth(1).click();
  const selected = await page.locator(".studio-inspector").getByRole("tab", { name: "Style" }).getAttribute("aria-selected");
  if (selected !== "true") throw new Error("the inspector went back to Content when another section of the same kind was selected");
  const actions = page.locator(".studio-inspector-actions");
  if (!(await actions.getByRole("button", { name: "Move down" }).isDisabled())) throw new Error("Move down is enabled on the last section");
  await actions.getByRole("button", { name: "Move up" }).click();
  await page.waitForFunction(() => document.querySelector(".studio-inspector-actions button[aria-label='Move up'], .studio-inspector-actions button[title='Move up']")?.disabled === true, null, { timeout: 5000 }).catch(() => {});
  if (!(await actions.getByRole("button", { name: "Move up" }).isDisabled())) throw new Error("Move up did not move the section to the top");
  // One side panel: Back returns to the page list, with the moved section first.
  await page.getByRole("button", { name: "Back to Home" }).click();
  await page.locator('.studio-outline .studio-tree-label').first().getByText(/^1\./).waitFor({ timeout: 5000 });
});

await check("View website opens the shop in a new tab with the draft and says whether it is saved", desktop, async page => {
  await expectText(page, "Preview connected", 30000);
  await showList(page); await page.getByRole("button", { name: "Add section" }).first().click();
  await page.getByRole("button", { name: /^Newsletter/ }).first().click();
  await expectList(page, "Home · 1 section");
  const [tab] = await Promise.all([page.context().waitForEvent("page"), page.getByRole("button", { name: "View website" }).click()]);
  if (!/[?&]preview=true/.test(tab.url())) throw new Error(`View website opened ${tab.url()}`);
  await tab.locator('[data-draft-preview-banner="unsaved"]').waitFor({ timeout: 30000 });
  // The newsletter section exists only in the unsaved draft, so seeing it proves the tab shows the draft.
  const added = await page.evaluate(() => document.querySelector("iframe[title=\"Live preview\"]")?.contentDocument?.querySelector("[data-fm-section]")?.getAttribute("data-fm-section"));
  if (!added) throw new Error("the canvas has no section to look for");
  await tab.locator(`[data-fm-section="${added}"]`).waitFor({ timeout: 15000 });
  await page.getByRole("button", { name: "Save draft" }).click();
  await tab.locator('[data-draft-preview-banner="draft"]').waitFor({ timeout: 15000 });
  if (shots) await tab.screenshot({ path: join(shots, "View-website-tab.png") }).catch(() => {});
  await tab.close();
});

// Every part listed in Page layout: its row, its Style / Words shortcuts and every link button in the inspector
// must open a settings panel, and a Theme settings element panel must hold at least one control.
// `part` of `parts` takes every parts-th row, so the longest checks can run side by side.
async function checkPartButtons(page, part = 0, parts = 1) {
  const dead = [];
  const openLayout = async () => {
    await page.locator('nav[aria-label="Studio workspaces"] button[aria-label="Page layout"]').click();
    await page.locator(".studio-structure").waitFor({ timeout: 8000 });
    for (const d of await page.locator(".studio-structure details.studio-structure-group, .studio-structure details.studio-structure-builtin").all()) await d.evaluate(el => { el.open = true; });
  };
  let clicked = 0;
  const landed = async (what) => {
    clicked++;
    await page.waitForTimeout(1500);
    const result = await page.evaluate(() => {
      const links = window.__studioDeadLinks || []; window.__studioDeadLinks = [];
      const focus = document.querySelector('[data-studio-panel="style-focus"]');
      const count = focus ? Number((focus.querySelector(".studio-settings-head p")?.textContent.match(/^(\d+) settings?$/) || [])[1] ?? -1) : -1;
      return { links, emptyFocus: count === 0 };
    });
    if (result.links.length) dead.push(`${what} (${result.links.join(", ")})`);
    if (result.emptyFocus) dead.push(`${what} (Theme settings opened with no settings)`);
  };
  await openLayout();
  const rows = await page.locator(".studio-structure-row").count();
  for (let i = part; i < rows; i += parts) {
    await openLayout();
    const row = page.locator(".studio-structure-row").nth(i);
    if (!await row.count()) break;
    const label = ((await row.locator(".studio-tree-label").innerText().catch(() => "")) || "").split("\n")[0].trim();
    const shortcuts = await row.locator(".studio-structure-actions button").allTextContents();
    for (const name of shortcuts) {
      await openLayout();
      await page.locator(".studio-structure-row").nth(i).locator(".studio-structure-actions button", { hasText: name }).click();
      await landed(`${label} › ${name}`);
    }
    await openLayout();
    await page.locator(".studio-structure-row").nth(i).locator(".studio-tree-label").click();
    await landed(label);
    const inspector = page.locator("[data-studio-element-inspector]");
    if (!await inspector.isVisible().catch(() => false)) continue;
    const buttons = await inspector.locator(".studio-element-links button").allTextContents();
    for (const name of buttons) {
      await openLayout();
      await page.locator(".studio-structure-row").nth(i).locator(".studio-tree-label").click();
      await inspector.waitFor({ timeout: 5000 });
      await inspector.locator(".studio-element-links button", { hasText: name }).first().click();
      await landed(`${label} › ${name}`);
    }
  }
  if (rows < 5 || clicked < 20 / parts) throw new Error(`Page layout listed only ${rows} parts (${clicked} buttons tried)`);
  console.log(`  checked ${clicked} buttons on ${Math.ceil((rows - part) / parts)} of ${rows} parts`);
  if (dead.length) throw new Error(`buttons that open nothing: ${dead.join(" · ")}`);
}

for (let part = 0; part < 3; part++) {
  await check(`every part's Style, Words and inspector buttons open real settings (Home, part ${part + 1} of 3)`, desktop, async page => {
    await expectText(page, "Preview connected", 30000);
    await page.waitForTimeout(1500);
    await checkPartButtons(page, part, 3);
  }, "?live=1");
}

for (let part = 0; part < 4; part++) {
  await check(`every part's Style, Words and inspector buttons open real settings (book page, part ${part + 1} of 4)`, desktop, async page => {
    await expectText(page, "Preview connected", 30000);
    const frame = page.frames().find(f => /preview=true/.test(f.url()));
    const slug = await frame.evaluate(() => window.__studioPreviewState?.books?.[0]?.slug);
    await frame.goto(new URL(`/books/${slug}?preview=true`, frame.url()).href);
    await page.waitForTimeout(3000);
    await checkPartButtons(page, part, 4);
  }, "?live=1");
}

await check("a part's look can be copied onto another part, counted and reset in one step", desktop, async page => {
  const tools = () => page.locator("[data-studio-part-tools]").innerText().then(t => t.replace(/\s+/g, " ").trim());
  const part = async name => {
    await page.locator('nav[aria-label="Studio workspaces"] button[aria-label="Page layout"]').click();
    await page.locator(".studio-structure").waitFor({ timeout: 8000 });
    for (const d of await page.locator(".studio-structure details.studio-structure-group, .studio-structure details.studio-structure-builtin").all()) await d.evaluate(el => { el.open = true; });
    await page.locator(".studio-tree-label", { hasText: new RegExp(`^${name}`) }).first().click();
  };
  await expectText(page, "Preview connected", 30000);
  await page.waitForTimeout(1500);
  await part("Footer brand");
  await page.getByRole("tab", { name: "Style" }).click();
  await page.locator(".studio-swatch").nth(2).click();
  if (!/1 changed/.test(await tools())) throw new Error(`the button's change was not counted: ${await tools()}`);
  await page.getByRole("button", { name: "Copy look" }).click();
  await page.getByRole("button", { name: /^Back to/ }).first().click();
  await part("Footer link groups");
  await page.getByRole("button", { name: "Paste look" }).click();
  if (!/1 changed/.test(await tools())) throw new Error(`Paste look did not reach the heading: ${await tools()}`);
  await page.getByRole("button", { name: "Reset part" }).click();
  if (!/Default look/.test(await tools())) throw new Error(`Reset part left settings behind: ${await tools()}`);
  await page.keyboard.press("Control+z");
  if (!/1 changed/.test(await tools())) throw new Error("Undo did not bring the pasted look back");
  // Pasting a look that changes nothing says so and offers no Undo (which would undo an earlier edit).
  await part("Footer bottom bar");
  await page.getByRole("button", { name: "Copy look" }).click();
  await part("Footer legal links");
  await page.getByRole("button", { name: "Paste look" }).click();
  await expectText(page, "already looks like Footer bottom bar", 5000);
}, "?live=1");

await check("phone-sized editor loads without errors", { width: 390, height: 844 }, async page => {
  await page.waitForTimeout(1500);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  if (overflow > 1) throw new Error(`editor scrolls sideways by ${overflow}px`);
});

// ── The new screen (30 December 2026) ──
const bar = (page, name) => page.getByRole("button", { name, exact: true });
const panelShown = page => page.locator("#studio-left").isVisible();
const previewFrame = async page => {
  await page.getByText("Preview connected").first().waitFor({ state: "attached", timeout: 30000 });
  const frame = page.frameLocator("iframe[title=\"Live preview\"]").first();
  await frame.getByText("Night Pages").first().waitFor({ timeout: 15000 });
  return frame;
};
const savedDesigns = async page => (await calls(page)).filter(c => c.method === "saveDesign");

await check("new screen: the page fills the window and one panel comes and goes", { width: 1440, height: 900 }, async page => {
  await page.getByText("Preview connected").first().waitFor({ state: "attached" });
  if (await panelShown(page)) throw new Error("a panel is open before anything was picked");
  const width = await page.locator(".studio-canvas-col").evaluate(el => el.getBoundingClientRect().width);
  if (width < 1439) throw new Error(`the page has ${width}px of 1440`);
  for (const [name, shows] of [["Parts", "Section tools"], ["Add", "Find a part"], ["Look", "Search style settings"]]) {
    await bar(page, name).click();
    await page.getByLabel(shows).first().waitFor();
    if (await bar(page, name).getAttribute("aria-pressed") !== "true") throw new Error(`${name} doesn't show as open`);
    // Add is a window over the page, so it is closed before the next one is pressed.
    if (name === "Add") await page.locator("[data-studio-add]").getByRole("button", { name: "Close", exact: true }).click();
  }
  await bar(page, "Look").click(); // pressing the open one closes it
  if (await panelShown(page)) throw new Error("Look didn't close");
  await bar(page, "Parts").click();
  await page.keyboard.press("Escape");
  if (await panelShown(page)) throw new Error("Escape didn't close the panel");
  await bar(page, "Theme actions").click();
  for (const item of ["Text & labels", "Pages", "Navigation", "Media", "Themes", "Version history", "Plan changes…", "Studio Health", "Use the old designer"])
    if (!await page.getByRole("menuitem", { name: item }).count()) throw new Error(`${item} is missing from the menu`);
}, "?live=1");

await check("new screen: a click opens the part and types in it, and it all saves as a draft", { width: 1440, height: 900 }, async page => {
  const frame = await previewFrame(page);
  const heading = frame.getByText(/^join the catalogue$/i).first();
  await heading.click();
  const field = page.locator("#studio-left").getByLabel("Heading", { exact: true });
  await field.waitFor();
  await field.fill("Letters from the press");
  await page.waitForTimeout(300);
  if (!await field.isVisible()) throw new Error("the field went away while typing in it");
  await page.waitForTimeout(700); // the preview learns which words are whose a moment after they change
  await frame.getByText(/^letters from the press$/i).first().click();
  await page.waitForTimeout(400);
  await page.keyboard.press("Control+a");
  await page.keyboard.type("Hello readers");
  await bar(page, "Parts").click(); // pressing the bar keeps the words first
  await page.getByLabel("Section tools").first().waitFor();
  await page.waitForFunction(() => window.__studioFixture.calls.some(c => c.method === "saveDesign" && JSON.stringify(c.args[0].design).includes("Hello readers")), undefined, { timeout: 15000 });
  if ((await savedDesigns(page)).some(c => c.args[1]?.publish)) throw new Error("it published by itself");
  await expectText(page, "Draft saved");
  // Leaving with a change that isn't saved yet saves it first and asks nothing.
  await frame.getByText(/^hello readers$/i).first().click();
  await field.fill("One last thing");
  await bar(page, "Exit").click();
  await page.waitForFunction(() => window.__studioExited, undefined, { timeout: 10000 });
  if (!JSON.stringify((await savedDesigns(page)).pop().args[0].design).includes("One last thing")) throw new Error("the last change was lost on Exit");
});

await check("new screen: the bar above the words changes their size, style and colour", { width: 1440, height: 900 }, async page => {
  const frame = await previewFrame(page);
  const words = frame.locator("footer [data-studio-copy]:visible").first();
  await words.scrollIntoViewIfNeeded();
  const key = await words.getAttribute("data-studio-copy"), tools = frame.getByRole("toolbar", { name: "Edit preview text" });
  const look = () => words.evaluate(el => { const s = getComputedStyle(el); return { zoom: s.zoom, style: s.fontStyle, color: s.color }; });
  const before = await look();
  await words.click();
  await tools.getByRole("button", { name: "Bigger", exact: true }).click();
  await tools.getByRole("button", { name: "Italic", exact: true }).click();
  await page.waitForTimeout(300);
  let now = await look();
  if (now.zoom !== "1.3" || now.style !== "italic") throw new Error(`the page shows ${JSON.stringify(now)} while typing`);
  // A colour of its own: the box never lies over the words, and Escape closes only the box.
  await tools.getByRole("button", { name: "Your own colour", exact: true }).click();
  const box = page.getByRole("dialog", { name: /colour/i });
  await box.waitFor();
  const [a, b] = [await box.boundingBox(), await words.boundingBox()];
  if (a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y) throw new Error("the colour box covers the words");
  await box.getByRole("textbox").first().fill("#3366cc");
  await page.keyboard.press("Enter");
  await page.waitForTimeout(400);
  await page.keyboard.press("Escape");
  await box.waitFor({ state: "detached" });
  now = await look();
  if (now.color !== "rgb(51, 102, 204)") throw new Error(`the words are ${now.color}, not the picked colour`);
  await page.waitForFunction(k => window.__studioFixture.calls.some(c => c.method === "saveDesign" && c.args[0].design.siteWords?.[k]?.color?.toLowerCase() === "#3366cc" && c.args[0].design.siteWords[k].size === "L"), key, { timeout: 15000 });
  // Two visits, two steps back.
  for (let i = 0; i < 2; i++) await page.getByRole("button", { name: /^Undo/ }).first().click();
  await page.waitForTimeout(500);
  now = await look();
  if (JSON.stringify(now) !== JSON.stringify(before)) throw new Error(`undo left ${JSON.stringify(now)}`);
});

await check("new screen: settings are lists of things, and one opens at a time", { width: 1440, height: 900 }, async page => {
  await bar(page, "Look").click();
  await page.locator("#studio-left").getByRole("button", { name: /^Fonts/ }).first().click();
  const left = page.locator("#studio-left");
  await left.locator('[data-topic="size"], .studio-topic-row').nth(1).click();
  await left.locator('[data-style-key="baseFontSize"]').waitFor();
  if (await left.locator('[data-style-key="headingFont"]').count()) throw new Error("two things are open at once");
  await left.locator("[data-topic-head] .studio-back").click();
  await left.locator(".studio-topic-row").first().waitFor();
  // Find goes straight to the setting, inside its thing.
  await page.keyboard.press("Control+k");
  await page.getByRole("combobox", { name: /^Find a setting/ }).fill("hide prices");
  await page.getByText("Most likely", { exact: true }).waitFor();
  await page.keyboard.press("Enter");
  await left.locator('[data-topic-page] [data-style-key="showCardPrice"]').waitFor();
});

await check("new screen: a section's words come first, its look is a list, and a setting saves", { width: 1440, height: 900 }, async page => {
  await page.keyboard.press("Control+k");
  await page.getByRole("combobox", { name: /^Find a setting/ }).fill("questions");
  await page.getByRole("option", { name: /FAQ/ }).first().click(); // Find adds it to the page
  const left = page.locator("#studio-left");
  await left.getByRole("heading", { name: "FAQ" }).waitFor();
  if (await left.getByRole("tab").count()) throw new Error("the old tabs are back");
  await left.locator('[data-topic="space"]').click();
  await left.locator('[data-section-style-key="containerWidth"] select').selectOption("sm");
  await left.locator("[data-topic-head] .studio-back").click();
  await left.locator('[data-topic="space"] .studio-topic-changed').waitFor();
  await page.waitForFunction(() => window.__studioFixture.calls.some(c => c.method === "saveDesign" && JSON.stringify(c.args[0].design).includes('"containerWidth":"sm"')), undefined, { timeout: 15000 });
});

await check("new screen: right click opens a menu for what is under the pointer", { width: 1440, height: 900 }, async page => {
  const frame = await previewFrame(page), menu = page.locator("[data-studio-page-menu]");
  await frame.getByText(/^join the catalogue$/i).first().click({ button: "right" });
  await menu.getByRole("menuitem", { name: "Edit the words" }).click();
  await page.waitForTimeout(300);
  await page.keyboard.type("Typed from the menu");
  await page.keyboard.press("Enter");
  await frame.getByText(/^typed from the menu$/i).first().waitFor();
  if (await page.locator("#studio-left").isVisible()) throw new Error("typing opened the panel");
  await frame.getByText(/^typed from the menu$/i).first().click({ button: "right" });
  await menu.getByRole("menuitem", { name: "Change its look" }).click();
  await menu.getByRole("menuitem", { name: "Letters" }).click();
  await page.locator('#studio-left [data-topic-page="region-letters"]').waitFor();
  // A section: add one, then hide it from the menu and undo.
  await page.keyboard.press("Control+k");
  await page.getByRole("combobox", { name: /^Find a setting/ }).fill("add faq");
  await page.keyboard.press("Enter");
  const section = frame.locator("[data-section-id]").last();
  await section.waitFor();
  await section.click({ button: "right", position: { x: 40, y: 40 } });
  await menu.getByRole("menuitem", { name: "Remove", exact: true }).click();
  await section.waitFor({ state: "detached" });
  // Escape closes it; while words are being typed the browser's own menu stays.
  await frame.getByText(/^typed from the menu$/i).first().click({ button: "right" });
  // The menu comes a moment after the click and then takes the keys. Pressed before that, Escape goes to the page underneath.
  await page.waitForFunction(() => document.activeElement?.closest("[data-studio-page-menu]"));
  await page.keyboard.press("Escape");
  await menu.waitFor({ state: "detached" });
});

await check("new screen: opening Studio or looking around saves nothing", { width: 1440, height: 900 }, async page => {
  await previewFrame(page);
  await bar(page, "Parts").click(); await bar(page, "Look").click(); await page.keyboard.press("Escape");
  await page.waitForTimeout(6000);
  if ((await savedDesigns(page)).length) throw new Error("saved without a change");
}, "?live=1");

await check("new screen: a refused save says so and is tried again", { width: 1440, height: 900 }, async page => {
  const frame = await previewFrame(page);
  await frame.getByText(/^join the catalogue$/i).first().click();
  await page.evaluate(() => { window.__studioFixture.saveError = new Error("Failed to fetch"); });
  await page.locator("#studio-left").getByLabel("Heading", { exact: true }).fill("Kept anyway");
  await expectText(page, "Couldn't save", 15000);
  await expectText(page, "Draft saved", 30000);
});

await check("new screen: see it as a shopper, then back; the old designer is one click away", { width: 1440, height: 900 }, async page => {
  await previewFrame(page);
  await bar(page, "See it as a shopper").click();
  await expectText(page, "You're seeing it as a shopper");
  await bar(page, "Back to editing").click();
  await bar(page, "Theme actions").click();
  await page.getByRole("menuitem", { name: "Use the old designer" }).click();
  await page.locator('[data-screen="old"] .studio-rail').waitFor();
  await page.reload();
  await page.locator('[data-screen="old"]').waitFor();
  await bar(page, "Theme actions").click();
  await page.getByRole("menuitem", { name: "Try the new designer" }).click();
  await page.locator('[data-screen="new"] [data-studio-nav]').waitFor();
});

await check("new screen: a page being written survives closing its panel", { width: 1440, height: 900 }, async page => {
  await previewFrame(page);
  await bar(page, "Theme actions").click();
  await page.getByRole("menuitem", { name: "Pages" }).click();
  await page.getByRole("button", { name: "New page" }).click();
  await page.getByRole("button", { name: /^Blank page/ }).click();
  const title = page.getByPlaceholder("e.g. About the press");
  await title.fill("Studio visits");
  await bar(page, "Close").click();
  await bar(page, "Theme actions").click();
  await page.getByRole("menuitem", { name: "Pages" }).click();
  if (await title.inputValue() !== "Studio visits") throw new Error("the page being written was lost");
  // Changing designer asks first, and Cancel keeps the page.
  await bar(page, "Theme actions").click();
  await page.getByRole("menuitem", { name: "Use the old designer" }).click();
  const ask = page.getByRole("alertdialog").or(page.getByRole("dialog")).filter({ hasText: "Change designer without saving this page?" });
  await ask.getByRole("button", { name: "Cancel" }).click();
  await ask.waitFor({ state: "detached" });
  if (await title.inputValue() !== "Studio visits") throw new Error("Cancel lost the page being written");
  await bar(page, "Theme actions").click();
  await page.getByRole("menuitem", { name: "Use the old designer" }).click();
  await ask.getByRole("button", { name: "Change without saving" }).click();
  await page.locator('[data-screen="old"] .studio-rail').waitFor();
});

// Own fonts and the photo editor (30 December 2026) are in both screens.
const OWN_FONT = fileURLToPath(new URL("../src/app/admin/look/fonts/PermanentMarker-label.woff2", import.meta.url));
for (const fresh of [true, false]) await check(`${fresh ? "new screen: " : ""}your own font can be added, used and removed`, { width: 1440, height: 900 }, async page => {
  await page.context().route("**/shopFont?**", route => route.fulfill({ path: OWN_FONT, contentType: "font/woff2", headers: { "access-control-allow-origin": "*" } }));
  await page.keyboard.press("Control+k");
  await page.getByRole("combobox", { name: /^Find a setting/ }).fill("use your own font");
  await page.getByRole("option", { name: /Use your own font/ }).first().click();
  await page.getByLabel("Your own font files").setInputFiles(OWN_FONT);
  const card = page.locator("[data-own-font]");
  await card.waitFor();
  const name = await card.getAttribute("data-own-font");
  await card.getByRole("button", { name: "Headings", exact: true }).click();
  const frame = await page.locator("iframe[title=\"Live preview\"]").first().elementHandle().then(el => el.contentFrame());
  await frame.waitForFunction(font => [...document.fonts].some(f => f.family.replace(/"/g, "") === font && f.status === "loaded"), name, { timeout: 15000 });
  await page.getByRole("button", { name: `Remove ${name}` }).click();
  await card.waitFor({ state: "detached" });
});

for (const fresh of [true, false]) await check(`${fresh ? "new screen: " : ""}a photo can be turned, cropped and saved as a copy`, { width: 1440, height: 900 }, async page => {
  await page.keyboard.press("Control+k");
  await page.getByRole("combobox", { name: /^Find a setting/ }).fill("edit photo");
  await page.getByRole("option", { name: /Edit a photo/ }).first().click();
  await page.locator(".studio-media-card").first().click();
  await page.locator("[data-photo-edit]").click();
  const picture = page.locator("[data-photo-preview] canvas"), shape = () => picture.evaluate(c => c.width / c.height);
  await picture.waitFor();
  if (!await page.locator("[data-photo-copy]").isDisabled()) throw new Error("it can be saved before anything changed");
  await page.locator('[data-crop-shape="wide"]').click();
  await page.waitForFunction(() => { const c = document.querySelector("[data-photo-preview] canvas"); return Math.abs(c.width / c.height - 16 / 9) < 0.05; });
  await page.getByRole("button", { name: "Right", exact: true }).click();
  if (Math.abs(await shape() - 16 / 9) > 0.05) throw new Error("the crop shape was lost when the photo turned");
  await page.locator("[data-photo-copy]").click();
  await expectText(page, "Edited copy added to your library.");
  if (!(await calls(page)).some(c => c.method === "uploadFile")) throw new Error("the edited photo was not uploaded");
});

for (const fresh of [true, false]) await check(`${fresh ? "new screen: " : ""}Add shows each section as the shop draws it, and adds that one`, { width: 1440, height: 900 }, async page => {
  await page.getByRole("button", { name: fresh ? "Add" : "Add section", exact: true }).first().click();
  if (fresh) await page.locator("[data-add-view=story]").click();
  const card = page.locator('[data-library-type="ImageWithTextSection"]');
  await card.scrollIntoViewIfNeeded();
  await card.locator('[data-picture="real"] .studio-page-picture[data-drawn] iframe').waitFor({ timeout: 30000 });
  const drawn = card.frameLocator("iframe");
  await drawn.getByText("About the collection").waitFor();
  const alt = await drawn.locator("img").first().getAttribute("alt");
  if (!/^Cover of /.test(alt)) throw new Error(`the picture doesn't use a book's photo: ${alt}`);
  if (await drawn.locator("script").count()) throw new Error("a picture can run code");
  if ((await calls(page)).some(c => c.method === "saveDesign")) throw new Error("taking pictures saved something");
  await card.locator(".studio-library-card").click();
  await page.locator(".studio-library").waitFor({ state: "detached" });
  if (!fresh) await page.getByRole("button", { name: "Save draft" }).click();
  await page.waitForFunction(text => window.__studioFixture.calls.some(c => c.method === "saveDesign" && JSON.stringify(c.args[0].design).includes(text)), alt, { timeout: 15000 });
}, "?photos=1");

/** Adds a part to the page on screen and leaves it picked. */
const addPart = async (page, view, design) => {
  await previewFrame(page);
  await page.getByRole("button", { name: "Add", exact: true }).first().click();
  await page.locator(`[data-studio-add] [data-add-view=${view}]`).click();
  await page.locator(`[data-library-design="${design}"] .studio-library-card`).click();
  await page.locator("[data-studio-add]").waitFor({ state: "detached" });
};
await check("new screen: Add asks what the part should do, and adds the design in the picture", { width: 1440, height: 900 }, async page => {
  await page.getByRole("button", { name: "Add", exact: true }).first().click();
  const add = page.locator("[data-studio-add]");
  await add.getByRole("heading", { name: "What should this part do?" }).waitFor();
  await add.locator("[data-add-view=photos]").click();
  await add.locator('[data-library-design="ImageCollageSection~strip"]').waitFor();
  // Search looks through every kind, and an empty answer says so.
  await add.getByLabel("Find a part").fill("zzzz");
  await add.getByText(/Nothing matches/).waitFor();
  await add.getByLabel("Find a part").fill("team one under");
  await add.locator('[data-library-design="TeamSection~rows"] .studio-library-card').click();
  await add.waitFor({ state: "detached" });
  await page.waitForFunction(() => window.__studioFixture.calls.some(c => c.method === "saveDesign" && JSON.stringify(c.args[0].design).includes('"type":"TeamSection"') && JSON.stringify(c.args[0].design).includes('"layout":"rows"')), null, { timeout: 15000 });
});

await check("new screen: dates, big steps and a story are added and saved", { width: 1440, height: 900 }, async page => {
  const preview = await previewFrame(page);
  const add = async (view, design) => {
    await page.getByRole("button", { name: "Add", exact: true }).first().click();
    await page.locator(`[data-studio-add] [data-add-view=${view}]`).click();
    await page.locator(`[data-library-design="${design}"] .studio-library-card`).click();
    await page.locator("[data-studio-add]").waitFor({ state: "detached" });
  };
  await add("announce", "DatesSection~down");
  await preview.locator('.fm-dates[data-layout="down"]').waitFor({ timeout: 15000 });
  // The part's own dates are the panel's first rows; one with its year stands out on the page.
  await page.locator('[data-studio-panel="block-clipboard"] .studio-block-rows').getByRole("button", { name: /^First date/ }).click();
  await page.getByRole("textbox", { name: /^Date/ }).first().fill("March 3, 2090");
  await preview.locator(".fm-dates > li[data-next]", { hasText: "March 3, 2090" }).waitFor({ timeout: 15000 });
  await add("answers", "StepsSection~cards");
  await preview.locator('.fm-steps[data-layout="cards"] .fm-step-number').nth(2).waitFor({ timeout: 15000 });
  await add("story", "StorySection~quote");
  await preview.locator(".fm-story-quote").waitFor({ timeout: 15000 });
  await page.waitForFunction(() => { const c = window.__studioFixture.calls.filter(x => x.method === "saveDesign").pop(); const d = c && JSON.stringify(c.args[0].design); return d && ["DatesSection", "StepsSection", "StorySection"].every(t => d.includes(t)); }, null, { timeout: 15000 });
});

await check("new screen: with Home switched off, the designer opens on the Shop page and a new part shows there", { width: 1440, height: 900 }, async page => {
  await page.waitForFunction(() => document.querySelector("[data-studio-editor]"));
  await page.locator(".studio-topbar").getByText("Shop page", { exact: true }).first().waitFor();
  await page.getByRole("button", { name: "Add", exact: true }).first().click();
  await page.locator('[data-add-view=announce]').click();
  await page.locator('[data-library-design="ColourBandSection"] .studio-library-card').click();
  await page.locator("[data-studio-add]").waitFor({ state: "detached" });
  await page.frameLocator('iframe[title="Live preview"]').first().locator(".fm-band").first().waitFor({ timeout: 15000 });
}, "?homeOff=1");

await check("new screen: a question form asks for the missing answer, then says thank you", { width: 1440, height: 900 }, async page => {
  const frame = await previewFrame(page), form = frame.locator(".fm-form");
  await page.getByRole("button", { name: "Add", exact: true }).first().click();
  await page.locator("[data-add-view=touch]").click();
  await page.locator('[data-library-design="QuestionFormSection"] .studio-library-card').click();
  await page.locator("[data-studio-add]").waitFor({ state: "detached" });
  await bar(page, "See it as a shopper").click();
  await form.locator("[autocomplete=name]").fill("Ana Example");
  await form.locator("[type=email]").fill("ana@example.com");
  await form.getByRole("button", { name: /send/i }).click();
  const alert = form.locator("[role=alert]").first();
  await alert.waitFor();
  await form.getByText("Other", { exact: true }).first().click();
  await form.locator("fieldset input[type=text]").first().fill("A poster");
  await alert.waitFor({ state: "detached" });
  await form.getByRole("button", { name: /send/i }).click();
  const thanks = form.locator("[role=status]");
  await thanks.waitFor();
  if (!await thanks.evaluate(el => { const r = el.getBoundingClientRect(); return r.top >= 0 && r.bottom <= window.innerHeight; })) throw new Error("the thank-you is out of sight");
});

await check("new screen: Look shows your own page in each ready look, and Undo brings yours back", { width: 1440, height: 900 }, async page => {
  await bar(page, "Look").click();
  const left = page.locator("#studio-left");
  await left.locator('[data-look="yours"] [data-picture="real"], [data-look][data-on] [data-picture="real"]').waitFor({ timeout: 30000 });
  await left.getByRole("button", { name: /^See all \d+ looks/ }).click();
  const look = left.locator('[data-look="editorial-luxe"]');
  await look.scrollIntoViewIfNeeded();
  await look.locator('.studio-page-picture[data-drawn] iframe').waitFor({ timeout: 30000 });
  await look.frameLocator("iframe").getByText("Night Pages").first().waitFor();
  await look.click();
  await expectText(page, "“Editorial Luxe” applied");
  await left.locator('[data-look="editorial-luxe"][data-on]').waitFor();
  await page.getByRole("button", { name: "Undo" }).first().click();
  await left.locator('button[data-look="editorial-luxe"]').waitFor();
});

await check("new screen: on a phone the tools sit at the bottom and a sheet slides up", { width: 390, height: 844 }, async page => {
  const frame = await previewFrame(page);
  const nav = await page.locator("[data-studio-nav]").boundingBox();
  if (nav.y < 700) throw new Error("the tools aren't at the bottom");
  await frame.getByText(/^join the catalogue$/i).first().click();
  // Tapping words types in them, with nothing over the page; the bar's own button opens their settings.
  await frame.getByRole("toolbar", { name: "Edit preview text" }).waitFor();
  await page.waitForTimeout(600);
  if (await page.locator("#studio-left").getByLabel("Heading", { exact: true }).isVisible()) throw new Error("the settings cover the words being typed");
  await frame.getByRole("toolbar", { name: "Edit preview text" }).getByRole("button", { name: "Settings", exact: true }).click();
  await page.locator("#studio-left").getByLabel("Heading", { exact: true }).waitFor();
  if (await page.locator("[data-studio-nav]").isVisible()) throw new Error("the tools cover the sheet");
  await bar(page, "Close").click();
  if (!await page.locator("[data-studio-nav]").isVisible()) throw new Error("the tools didn't come back");
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  if (overflow > 1) throw new Error(`Studio scrolls sideways by ${overflow}px`);
});

await check("new screen: on a phone a tapped part has its tools under the page, and its menu fits", { width: 390, height: 844 }, async page => {
  const frame = await previewFrame(page), tools = page.locator("[data-studio-phone-bar]");
  await frame.locator("[data-fm-footer]").first().scrollIntoViewIfNeeded();
  await frame.locator("[data-fm-footer]").first().click({ position: { x: 6, y: 6 } });
  await tools.waitFor();
  if (await panelShown(page)) throw new Error("the settings covered the page before they were asked for");
  if (await page.locator("[data-studio-nav]").isVisible()) throw new Error("the dock sits under the part's tools");
  const small = await tools.evaluate(el => [...el.querySelectorAll("button")].filter(b => b.getBoundingClientRect().height < 40).map(b => b.textContent || b.getAttribute("aria-label")));
  if (small.length) throw new Error(`too small for a thumb: ${small.join(", ")}`);
  await tools.getByRole("button", { name: "More", exact: true }).click();
  const menu = page.locator("[data-studio-page-menu]");
  await menu.waitFor(); await page.waitForTimeout(400);
  const box = await menu.evaluate(el => { const r = el.getBoundingClientRect(); return { left: r.left, right: r.right, bottom: r.bottom, over: el.scrollWidth - el.clientWidth }; });
  if (box.left > 1 || box.right < 389 || Math.abs(box.bottom - 844) > 1 || box.over > 1) throw new Error(`the menu isn't a sheet at the bottom: ${JSON.stringify(box)}`);
  await page.mouse.click(195, 90); await menu.waitFor({ state: "detached" });
  await tools.getByRole("button", { name: "Change", exact: true }).click();
  await page.locator("#studio-left").waitFor();
  await bar(page, "Close").click();
  await page.locator("[data-studio-nav]").waitFor();
  await bar(page, "Theme actions").click();
  const sheet = await page.locator("[data-studio-nav] [role=menu]").boundingBox();
  if (sheet.x > 1 || sheet.width < 389) throw new Error(`Theme actions isn't as wide as the phone (${sheet.width}px)`);
});

for (const width of [1024, 1280, 1720, 2400]) await check(`new screen: nothing in the bar overlaps at ${width}`, { width, height: 900 }, async page => {
  const clash = await page.evaluate(() => {
    const boxes = [...document.querySelectorAll(".studio-topbar-wide button, .studio-topbar-wide .studio-picker-trigger")].filter(b => b.offsetWidth).map(b => [b.getAttribute("aria-label") || b.textContent.trim(), b.getBoundingClientRect()]);
    for (const [a, x] of boxes) for (const [b, y] of boxes) if (a !== b && x.left < y.right - 1 && y.left < x.right - 1 && x.top < y.bottom - 1 && y.top < x.bottom - 1) return `${a} and ${b}`;
    return boxes.some(([, x]) => x.right > innerWidth || x.left < 0) ? "something is cut off" : "";
  });
  if (clash) throw new Error(`overlap: ${clash}`);
}, "?live=1");

const openHeaderPanel = async page => { await bar(page, "Parts").click(); await page.locator("[data-studio-header-open]").click(); await page.locator('[data-studio-header-panel="main"]').waitFor(); };
await check("new screen: a header picked from its picture shows on the page, and the first picture brings the old one back", desktop, async page => {
  await openHeaderPanel(page);
  const frame = await page.locator("iframe[title=\"Live preview\"]").first().elementHandle().then(el => el.contentFrame());
  const pick = async (id, layout) => {
    await page.locator(`[data-header-layout-choice="${id}"]`).click();
    await frame.waitForFunction(want => (document.querySelector("[data-fm-header]")?.getAttribute("data-hdr-layout") || "") === want, layout, { timeout: 10000 });
  };
  const layoutNow = () => frame.evaluate(() => document.querySelector("[data-fm-header]")?.getAttribute("data-hdr-layout") || "");
  await frame.waitForSelector("header");
  const was = await layoutNow();
  await pick("tabs", "tabs"); await pick("islands", "islands");
  await pick("now", was);
}, "?live=1");
await check("new screen: a menu link is renamed, moved to the phone menu and taken out from Header and menu", desktop, async page => {
  await openHeaderPanel(page);
  const panel = page.locator("[data-studio-header-panel]"), rows = panel.locator(".studio-tree-label");
  await rows.filter({ hasText: "Menu links" }).click();
  await panel.locator(".studio-tree-label", { hasText: "Page" }).first().click();
  await panel.locator("input").first().fill("Our story");
  const frame = page.frameLocator("iframe[title=\"Live preview\"]").first();
  await frame.locator("header").getByText("Our story").first().waitFor({ timeout: 10000 });
  await panel.getByRole("button", { name: "Take it out of the menu" }).click();
  await page.locator('[data-studio-header-panel="links"]').waitFor();
  await frame.locator("header").getByText("Our story").first().waitFor({ state: "detached", timeout: 10000 });
}, "?live=1");
await check("new screen: the phone beside the page follows the header, and can be put away", { width: 1440, height: 900 }, async page => {
  await openHeaderPanel(page);
  const phone = page.locator(".studio-phone-beside iframe");
  await phone.waitFor();
  await page.locator('[data-header-layout-choice="tabs"]').click();
  await page.frameLocator(".studio-phone-beside iframe").locator('[data-hdr-layout="tabs"]').waitFor({ timeout: 20000 });
  // "Menu" really opens the menu inside the phone.
  await page.frameLocator(".studio-phone-beside iframe").locator('[data-ga-menu="phone"] nav, .fm-menu-panel').first().waitFor({ state: "visible", timeout: 20000 });
  await page.locator(".studio-phone-beside-close").click();
  await phone.waitFor({ state: "detached" });
  await page.locator(".studio-phone-beside-show").waitFor();
}, "?live=1");
await check("new screen: Header and menu works on a phone", { width: 390, height: 844 }, async page => {
  await openHeaderPanel(page);
  await page.locator('[data-header-layout-choice="own"]').click();
  await page.locator('[data-board-spot="left"]').waitFor();
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  if (wide > 1) throw new Error(`Studio scrolls sideways by ${wide}px`);
}, "?live=1");

const openFooterPanel = async page => { await bar(page, "Parts").click(); await page.locator("[data-studio-footer-open]").click(); await page.locator('[data-studio-footer-panel="main"]').waitFor(); };
await check("new screen: a footer picked from its picture shows on the page with every link, and the first picture brings the old one back", desktop, async page => {
  await openFooterPanel(page);
  const frame = await page.locator("iframe[title=\"Live preview\"]").first().elementHandle().then(el => el.contentFrame());
  // The policies and pages arrive after the footer does.
  await frame.waitForSelector('[data-fm-footer] a[href*="policy-"]');
  await frame.waitForSelector('[data-fm-footer] a[href$="/page/about"]');
  const links = () => frame.evaluate(() => [...document.querySelectorAll("[data-fm-footer] a")].map(a => a.getAttribute("href")).filter(h => h && !h.startsWith("mailto:")).sort().join(" "));
  const was = await frame.evaluate(() => document.querySelector("[data-fm-footer]").innerHTML), linked = await links();
  for (const id of ["boxes", "ticket", "wordmark"]) {
    await page.locator(`[data-footer-layout-choice="${id}"]`).click();
    await frame.waitForFunction(want => document.querySelector("[data-fm-footer]")?.getAttribute("data-footer-design") === want, id, { timeout: 10000 });
    if ((await frame.waitForSelector("[data-fm-footer] .fm-fx, [data-fm-footer] .fm-footer-giant"), await links()) !== linked) throw new Error(`“${id}” lost or added a link`);
  }
  await page.locator('[data-footer-layout-choice="columns"]').click();
  await frame.waitForFunction(html => document.querySelector("[data-fm-footer]")?.innerHTML === html, was, { timeout: 10000 });
}, "?live=1");
await check("new screen: the rising dots go on and off, and the footer comes back as it was", desktop, async page => {
  await openFooterPanel(page);
  const frame = await page.locator("iframe[title=\"Live preview\"]").first().elementHandle().then(el => el.contentFrame());
  await frame.waitForSelector("[data-fm-footer]");
  const look = () => frame.evaluate(() => {
    const f = document.querySelector("[data-fm-footer]"), top = getComputedStyle(f, "::before");
    return `${getComputedStyle(f).backgroundColor} ${top.content} ${top.backgroundImage} ${top.maskImage}`;
  });
  const until = async (test, what) => {
    for (let i = 0; i < 40; i++) { if (test(await look())) return; await page.waitForTimeout(250); }
    throw new Error(`${what}: ${await look()}`);
  };
  const was = await look(), dots = page.locator('[data-studio-pills="dots"]');
  await dots.locator('[data-pill="on"]').click();
  await until(now => now !== was && /gradient|url\(/.test(now), "the dots never came");
  await dots.locator('[data-pill="off"]').click();
  await until(now => now === was, "the footer came back different");
}, "?live=1");
await check("new screen: a footer link is renamed and taken out, and the others stay where they were", desktop, async page => {
  await openFooterPanel(page);
  const panel = page.locator("[data-studio-footer-panel]");
  const frame = await page.locator("iframe[title=\"Live preview\"]").first().elementHandle().then(el => el.contentFrame());
  const words = () => frame.evaluate(() => [...document.querySelectorAll("[data-fm-footer] nav a, [data-fm-footer] [data-footer-group] a")].map(a => a.textContent.trim()));
  await panel.locator(".studio-tree-label").filter({ hasText: /^Links/ }).click();
  await frame.waitForSelector("[data-fm-footer] nav a"); // the page may still be drawing itself on a busy machine
  const before = await words(), row = panel.locator("[data-footer-link]").first(), name = (await row.locator("strong").innerText()).trim();
  await row.locator(".studio-tree-label").click();
  await panel.locator("[data-footer-word]").fill("Every book");
  await frame.waitForFunction(() => document.querySelector("[data-fm-footer]").textContent.includes("Every book"), null, { timeout: 10000 });
  await panel.getByRole("button", { name: "Take it out of the footer" }).click();
  await page.locator('[data-studio-footer-panel="links"]').waitFor();
  await frame.waitForFunction(() => !document.querySelector("[data-fm-footer]").textContent.includes("Every book"), null, { timeout: 10000 });
  const left = before.filter(w => w !== name), now = await words();
  if (now.join("|") !== left.join("|")) throw new Error(`links are now ${now.join(", ")} instead of ${left.join(", ")}`);
}, "?live=1");
await check("new screen: Footer works on a phone", { width: 390, height: 844 }, async page => {
  await openFooterPanel(page);
  await page.locator('[data-footer-layout-choice="tiles"]').click();
  await page.locator('[data-footer-own="tiles"]').waitFor();
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  if (wide > 1) throw new Error(`Studio scrolls sideways by ${wide}px`);
}, "?live=1");
/** The new screen's All pages: type its name, press Enter. */
const goToPage = async (page, name) => {
  await page.getByRole("button", { name: "Page to edit" }).click();
  await page.getByRole("combobox", { name: /Find a page/ }).fill(name);
  await page.getByRole("option").first().waitFor();
  await page.keyboard.press("Enter");
  await page.waitForFunction(n => document.querySelector("[aria-label='Page to edit']")?.textContent?.includes(n), name, { timeout: 10000 });
};
// The shop page's own panel (Studio › Shop page › Books).
const openShopPanel = async page => {
  await goToPage(page, "Shop");
  if (!(await page.locator(".studio-structure").isVisible())) await page.getByRole("button", { name: "Parts" }).first().click();
  await page.locator("[data-part=catalog] .studio-tree-label").first().click();
  await page.locator("[data-studio-shop-panel=main]").waitFor();
  const frame = await page.locator("iframe[title=\"Live preview\"]").first().elementHandle().then(el => el.contentFrame());
  await frame.waitForSelector('[data-studio-label="Product grid"] .fm-card');
  return frame;
};
await check("new screen: a way to show the books picked from its picture shows every book, and Grid brings the old page back", desktop, async page => {
  const frame = await openShopPanel(page);
  const grid = '[data-studio-label="Product grid"]', books = () => frame.evaluate(g => [...document.querySelectorAll(`${g} .fm-card-title`)].map(t => t.textContent.trim()).join("|"), grid);
  const drawn = () => frame.evaluate(g => document.querySelector(g)?.outerHTML || "", grid);
  let was = "";
  for (let now = await drawn(); now !== was || !now;) { was = now; await page.waitForTimeout(500); now = await drawn(); } // still drawing on a busy machine
  const names = await books();
  for (const id of ["wall", "rows", "halves", "list"]) {
    await page.locator(`[data-shop-layout-choice="${id}"]`).click();
    await frame.waitForSelector(`[data-shop-layout="${id}"] .fm-card`, { timeout: 10000 });
    if (await books() !== names) throw new Error(`“${id}” lost or moved a book`);
  }
  await page.locator('[data-shop-layout-choice="grid"]').click();
  await frame.waitForFunction(([g, html]) => document.querySelector(g)?.outerHTML === html, [grid, was], { timeout: 10000 });
}, "?live=1");
await check("new screen: a note among the books is added, written and taken out, and a click on the page opens its piece", desktop, async page => {
  const frame = await openShopPanel(page), panel = page.locator("[data-studio-shop-panel]");
  await panel.getByRole("button", { name: "Add a piece" }).click();
  await page.locator("[data-add-piece=text]").click();
  await panel.getByLabel("Words").fill("Parcels leave on Tuesdays");
  await frame.waitForFunction(() => document.querySelector(".fm-shop-note")?.textContent === "Parcels leave on Tuesdays", null, { timeout: 10000 });
  await frame.locator('[data-studio-label="Product grid"] .fm-card-title').first().click();
  await page.locator("[data-studio-shop-panel=cards]").waitFor();
  await frame.locator(".fm-shop-note").click();
  await page.locator("[data-studio-shop-panel=text]").waitFor();
  await panel.getByRole("button", { name: "Take it off the page" }).click();
  await frame.waitForFunction(() => !document.querySelector(".fm-shop-note"), null, { timeout: 10000 });
}, "?live=1");
await check("new screen: nothing in Parts is cut off, on any kind of page", { width: 1440, height: 900 }, async page => {
  for (const name of ["Home", "Shop", "All artists", "Bookshops page"]) {
    await goToPage(page, name);
    if (!(await page.locator(".studio-structure").isVisible())) await page.getByRole("button", { name: "Parts" }).first().click();
    await page.locator("[data-part]").first().waitFor({ timeout: 10000 }).catch(() => {});
    const over = await page.locator(".studio-structure").evaluate(e => e.parentElement.scrollWidth - e.parentElement.clientWidth);
    if (over > 1) throw new Error(`Parts of ${name} is ${over}px too wide`);
  }
}, "?live=1");
await check("new screen: Books works on a phone", { width: 390, height: 844 }, async page => {
  await openShopPanel(page);
  await page.locator('[data-shop-layout-choice="band"]').click();
  await page.locator('[data-shop-own="band"]').waitFor();
  const wide = await page.evaluate(() => Math.max(document.documentElement.scrollWidth - window.innerWidth, ...[...document.querySelectorAll(".studio-inspector-body")].map(e => e.scrollWidth - e.clientWidth)));
  if (wide > 1) throw new Error(`the panel scrolls sideways by ${wide}px`);
}, "?live=1");
// A book page's own panel (Studio › a book › Photos and buying).
const openBookPanel = async page => {
  await goToPage(page, "Night Pages");
  const at = () => page.locator("iframe[title=\"Live preview\"]").first().elementHandle().then(el => el.contentFrame());
  await page.waitForFunction(() => document.querySelector('iframe[title="Live preview"]')?.contentDocument?.querySelector("[data-pdp-piece=buy]"), null, { timeout: 15000 });
  if (!(await page.locator(".studio-structure").isVisible())) await page.getByRole("button", { name: "Parts" }).first().click();
  await page.locator("[data-part=book] .studio-tree-label").first().click();
  await page.locator("[data-studio-book-panel=main]").waitFor();
  return at();
};
await check("new screen: a book page layout picked from its picture keeps the photo, title and Add to bag, and the first one brings the old page back", desktop, async page => {
  const frame = await openBookPanel(page);
  const boxes = () => frame.evaluate(() => Object.fromEntries(["photos", "heading", "buy"].map(k => { const r = document.querySelector(`[data-pdp-piece=${k}]`)?.getBoundingClientRect(); return [k, r && [Math.round(r.left), Math.round(r.top + scrollY), Math.round(r.width)]]; })));
  const settle = test => frame.waitForFunction(test, null, { timeout: 10000 });
  const was = JSON.stringify(await boxes());
  const pick = id => page.locator(`[data-book-layout-choice="${id}"]`).click();
  const x = 'document.querySelector("[data-pdp-piece=photos]").getBoundingClientRect()', y = 'document.querySelector("[data-pdp-piece=buy]").getBoundingClientRect()';
  await pick("right"); await settle(`${x}.left > ${y}.right`);
  await pick("top"); await settle(`${y}.top > ${x}.bottom`);
  await pick("column"); await settle(`[...document.querySelectorAll("[data-pdp-piece=photos] img")].filter(i => i.getBoundingClientRect().width > 300).length > 0 && ${x}.left < ${y}.left`);
  for (const [k, box] of Object.entries(await boxes())) if (!box || !box[2]) throw new Error(`“${k}” is gone in the column`);
  await pick("left");
  await page.waitForTimeout(600);
  const now = JSON.stringify(await boxes());
  if (now !== was) throw new Error(`the page did not go back: ${was} became ${now}`);
}, "?live=1&photos=1");
await check("new screen: a note on the book page is added, written and taken out, and a click on the page opens its piece", desktop, async page => {
  const frame = await openBookPanel(page), panel = page.locator("[data-studio-book-panel]");
  await panel.getByRole("button", { name: "Add a piece" }).click();
  await page.locator("[data-add-piece=text]").click();
  await panel.locator("textarea").first().fill("Signed by hand in Toronto");
  await frame.waitForFunction(() => document.body.textContent.includes("Signed by hand in Toronto"), null, { timeout: 10000 });
  for (const [spot, piece] of [["heading", "heading"], ["price", "price"], ["photos", "photos"], ["buy", "buy"]]) {
    await frame.locator(`[data-pdp-piece=${spot}]`).first().click({ position: { x: 4, y: 4 } });
    await page.locator(`[data-studio-book-panel=${piece}]`).waitFor();
  }
  await page.locator("[data-book-button-words]").fill("PUT IT IN MY BAG");
  await frame.waitForFunction(() => document.querySelector("[data-pdp-piece=buy]").textContent.includes("PUT IT IN MY BAG"), null, { timeout: 10000 });
  await frame.getByText("Signed by hand in Toronto").click();
  await page.locator("[data-studio-book-panel=text]").waitFor();
  await panel.getByRole("button", { name: "Take it off the page" }).click();
  await frame.waitForFunction(() => !document.body.textContent.includes("Signed by hand in Toronto"), null, { timeout: 10000 });
}, "?live=1&photos=1");
await check("new screen: Photos and buying works on a phone", { width: 390, height: 844 }, async page => {
  await openBookPanel(page);
  await page.locator('[data-book-layout-choice="column"]').click();
  await page.locator('[data-book-layout-choice="column"][aria-pressed=true]').waitFor();
  await page.locator(".studio-piece-sometimes > summary").click();
  const wide = await page.evaluate(() => Math.max(document.documentElement.scrollWidth - window.innerWidth, ...[...document.querySelectorAll(".studio-inspector-body")].map(e => e.scrollWidth - e.clientWidth)));
  if (wide > 1) throw new Error(`the panel scrolls sideways by ${wide}px`);
}, "?live=1&photos=1");
// The panels of the smaller pages (Studio › Artist page, All artists, Bookshops page).
const openSmallPage = async (page, name, part) => {
  await goToPage(page, name);
  await page.waitForFunction(p => document.querySelector('iframe[title="Live preview"]')?.contentDocument?.querySelector(`[data-fm-part=${p}] :is(h1, h2, [role=heading])`), part, { timeout: 15000 });
  if (!(await page.locator(".studio-structure").isVisible())) await page.getByRole("button", { name: "Parts" }).first().click();
  await page.locator(`[data-part=${part}] .studio-tree-label`).first().click();
  await page.locator("[data-studio-page-panel=main]").waitFor();
  return page.locator('iframe[title="Live preview"]').first().elementHandle().then(el => el.contentFrame());
};
await check("new screen: an artist's page takes a layout, hides a piece on that page only, and a click opens the piece", desktop, async page => {
  const frame = await openSmallPage(page, "Artist page", "artist"), panel = page.locator("[data-studio-page-panel]");
  const place = id => frame.evaluate(i => { const r = document.querySelector(`[data-store-region=${i}]`)?.getBoundingClientRect(); return r ? [Math.round(r.left), Math.round(r.top + scrollY)] : null; }, id);
  const was = JSON.stringify([await place("artistBio"), await place("artistBooks")]);
  await page.locator('[data-page-layout-choice="beside"]').click();
  await frame.waitForFunction(() => document.querySelector("[data-store-region=artistBooks]").getBoundingClientRect().left > document.querySelector("[data-store-region=artistBio]").getBoundingClientRect().right, null, { timeout: 10000 });
  await page.locator('[data-page-layout-choice="usual"]').click();
  await page.waitForTimeout(600);
  const now = JSON.stringify([await place("artistBio"), await place("artistBooks")]);
  if (now !== was) throw new Error(`the page did not go back: ${was} became ${now}`);
  await panel.getByRole("button", { name: "Hide Path at the top" }).click();
  await frame.waitForFunction(() => { const n = document.querySelector("[data-store-region=artistBreadcrumb]"); return !n || !n.getBoundingClientRect().height; }, null, { timeout: 10000 });
  await frame.locator("[data-store-region=artistBio]").click({ position: { x: 4, y: 4 } });
  await page.locator("[data-studio-page-panel=about]").waitFor();
  await page.locator("[data-page-region=artistBio]").click();
  await page.getByRole("button", { name: "Back to About the artist" }).click();
  await page.locator("[data-studio-page-panel=about]").waitFor();
  await openSmallPage(page, "All artists", "artists");
  await page.getByRole("button", { name: "Hide Path at the top" }).waitFor();
});
await check("new screen: the Bookshops page shows the screen of the piece that is open", desktop, async page => {
  const frame = await openSmallPage(page, "Bookshops page", "trade"), has = id => frame.waitForFunction(i => document.querySelector(`[data-store-region=${i}]`), id, { timeout: 10000 });
  for (const [piece, region] of [["signin", "tradeSignIn"], ["ask", "tradeAsk"], ["check", "tradeCheck"], ["done", "tradeDone"]]) {
    await page.locator(`[data-piece-row=${piece}] .studio-tree-label`).click();
    await page.locator(`[data-studio-page-panel=${piece}]`).waitFor();
    await has(region);
    await page.getByRole("button", { name: "Back to Bookshops page" }).click();
  }
  await page.locator('[data-page-layout-choice="cards"]').click();
  await has("tradeBooks");
  await frame.waitForFunction(() => document.querySelector('.fm-trade[data-list="cards"] .tr-rows'), null, { timeout: 10000 });
});
await check("new screen: the panels of the smaller pages fit a phone", { width: 390, height: 844 }, async page => {
  for (const [name, part] of [["Artist page", "artist"], ["Bookshops page", "trade"], ["Customer account", "account"], ["Page not found", "notfound"]]) {
    await openSmallPage(page, name, part);
    const wide = await page.evaluate(() => Math.max(document.documentElement.scrollWidth - window.innerWidth, ...[...document.querySelectorAll(".studio-inspector-body")].map(e => e.scrollWidth - e.clientWidth)));
    if (wide > 1) throw new Error(`the panel scrolls sideways by ${wide}px`);
  }
});

/** The page redraws a moment after Studio's change. */
const expectSoon = async (test, what) => { for (let i = 0; i < 40; i++) { if (await test()) return; await new Promise(r => setTimeout(r, 250)); } throw new Error(what); };
await check("new screen: account, tracking, wishlist and page not found take a photo and colours of their own", desktop, async page => {
  const left = page.locator("[data-studio-page-panel]");
  let frame = await openSmallPage(page, "Customer account", "account");
  await page.locator('[data-page-layout-choice="right"]').click();
  await frame.waitForFunction(() => { const at = s => document.querySelector(s)?.getBoundingClientRect(); const photo = at(".fm-beside-photo img"), card = at("[data-store-region=accountLogin]"); return photo?.width > 200 && card && photo.left >= card.right; }, null, { timeout: 10000 });
  await page.locator('[data-piece-row=orders] .studio-tree-label').click();
  await frame.getByText("Dana Reyes").first().waitFor();
  await page.getByRole("button", { name: "Back to Account page" }).click();
  await page.locator('[data-piece-row=photo] .studio-tree-label').click();
  await frame.locator(".fm-beside-photo").waitFor();
  await left.getByRole("button", { name: "Left", exact: true }).click();
  await frame.waitForFunction(() => /^(left|0%)/.test(getComputedStyle(document.querySelector(".fm-beside-photo img")).objectPosition), null, { timeout: 10000 });

  frame = await openSmallPage(page, "Wishlist", "wishlist");
  if (await frame.locator(".fm-beside").count()) throw new Error("the account's photo reached the wishlist");
  await page.locator('[data-page-layout-choice="top"]').click();
  await frame.locator(".fm-page-top img").waitFor();
  const paper = () => frame.evaluate(() => [...document.querySelectorAll('[data-studio-label="Wishlist page"], [data-fm-header]')].map(e => getComputedStyle(e).backgroundColor));
  const was = await paper();
  await left.locator('[data-scheme-tile="scheme-accent"]').click();
  await expectSoon(async () => { const now = await paper(); return now.some((c, i) => c !== was[i]); }, "the page did not take the colours");
  const now = await paper(), header = await frame.evaluate(() => [...document.querySelectorAll('[data-studio-label="Wishlist page"], [data-fm-header]')].findIndex(e => e.matches("[data-fm-header]")));
  if (now[header] !== was[header]) throw new Error("the header took the page's colours");

  frame = await openSmallPage(page, "Order tracking", "tracking");
  await page.locator('[data-page-layout-choice="left"]').click();
  await frame.locator(".fm-beside[data-side=left] [data-store-region=trackingForm]").waitFor();
  frame = await openSmallPage(page, "Page not found", "notfound");
  await page.locator('[data-page-layout-choice="large"]').click();
  await frame.waitForFunction(() => parseFloat(getComputedStyle(document.querySelector(".fm-lost-title") || document.body).fontSize) > 50, null, { timeout: 10000 });
  await page.locator('[data-page-layout-choice="behind"]').click();
  await frame.locator(".fm-lost-photo img").waitFor();
  await page.locator('[data-page-layout-choice="usual"]').click();
  await frame.locator(".fm-lost").waitFor({ state: "detached" });
}, "?photos=1");
await check("new screen: a photo layout with no photo to start from asks for one", desktop, async page => {
  await openSmallPage(page, "Wishlist", "wishlist");
  await page.locator('[data-page-layout-choice="top"]').click();
  await page.locator("[data-page-no-photo]").getByRole("button", { name: "Choose a photo" }).click();
  await page.locator("[data-studio-page-panel=photo]").waitFor();
});
await check("new screen: All pages shows every page as a picture, and the whole website moves and opens parts", { width: 1440, height: 900 }, async page => {
  await previewFrame(page);
  await page.getByRole("button", { name: "Page to edit" }).click();
  await expectSoon(async () => (await page.locator("[data-page-card]").count()) >= 12, "some pages are missing");
  await page.getByRole("button", { name: "Whole website" }).click();
  const part = (where, id) => page.locator(`[data-whole-page=${where}] [data-whole-part="${id}"]`);
  await part("productPage", "part:book").waitFor({ timeout: 30000 });
  const list = () => page.locator("[data-whole-page=productPage] [data-whole-part]").evaluateAll(x => x.map(e => e.dataset.wholePart));
  const drag = async (from, to, low) => {
    await from.scrollIntoViewIfNeeded();
    const a = await from.boundingBox(), b = await to.boundingBox();
    await page.mouse.move(a.x + 40, a.y + a.height / 2); await page.mouse.down();
    await page.mouse.move(a.x + 60, a.y + a.height / 2 + 12, { steps: 4 });
    await page.mouse.move(b.x + 40, b.y + b.height * (low ? .8 : .2), { steps: 8 });
    await page.waitForTimeout(200); await page.mouse.up();
  };
  const was = await list(), other = was.find(id => id !== "part:book");
  if (!other) throw new Error(`only ${was} on the book page`);
  await drag(part("productPage", other), part("productPage", "part:book"), was.indexOf(other) < was.indexOf("part:book"));
  await expectSoon(async () => String(await list()) !== String(was), "the part did not move");
  await part("productPage", "part:book").click();
  await page.locator("[data-studio-book-panel=main]").waitFor({ timeout: 15000 });
});
await check("new screen: Add a page adds a finished page as a draft, and it goes online when asked", { width: 1440, height: 900 }, async page => {
  await previewFrame(page);
  await page.getByRole("button", { name: "Page to edit" }).click();
  await page.locator("[data-add-page]").click();
  const add = page.locator("[data-studio-add-page]");
  await add.locator('[data-finished-page="questions"] img, [data-finished-page="questions"] .studio-page-shot:not([data-waiting])').first().waitFor({ timeout: 30000 });
  await add.locator('[data-finished-page="questions"]').click();
  await add.waitFor({ state: "detached" });
  const frame = page.frameLocator("iframe[title=\"Live preview\"]").first();
  await frame.getByText("Are the books signed or numbered?").first().waitFor({ timeout: 20000 });
  const made = await page.evaluate(() => window.__studioFixture.calls.find(c => c.method === "createPage")?.args[0]);
  if (made?.status !== "draft") throw new Error(`the page was made ${made?.status}, not as a draft`);
  await page.waitForFunction(() => window.__studioFixture.calls.some(c => c.method === "saveDesign" && c.args[0].design["page:questions"]?.sections.length === 3));
  await page.locator("[data-page-offline] button").click();
  await page.getByRole("dialog", { name: /Put “Questions” online/ }).getByText(/still say what to write/).waitFor();
  await page.getByRole("button", { name: "Put it online" }).last().click();
  await page.locator("[data-page-offline]").waitFor({ state: "detached" });
  await page.waitForFunction(() => window.__studioFixture.calls.some(c => c.method === "updatePage" && JSON.stringify(c.args).includes('"published"')));
});
await check("new screen: another layout keeps a part's words and photo, and going back brings everything home", { width: 1440, height: 900 }, async page => {
  await addPart(page, "photos", "ImageCollageSection");
  const saved = () => page.evaluate(() => { const d = window.__studioFixture.calls.filter(c => c.method === "saveDesign").at(-1)?.args[0].design; return Object.values(d || {}).flatMap(v => v?.sections || []).find(s => /Collage|Gallery/.test(s.type)); });
  await expectSoon(async () => Boolean(await saved()), "the part was not saved");
  const before = await saved(), photos = s => (s.settings.items || []).map(i => i.imageUrl).join();
  await page.locator("[data-part-layout] button").first().click();
  const first = await page.locator('[data-layout-pick][aria-pressed="true"]').getAttribute("data-layout-pick");
  await page.locator('[data-layout-pick][aria-pressed="false"]').first().click();
  await expectSoon(async () => JSON.stringify(await saved()) !== JSON.stringify(before), "the layout did not change");
  if (photos(await saved()) !== photos(before)) throw new Error("the photos did not come along");
  await page.locator(`[data-layout-pick="${first}"]`).click();
  await expectSoon(async () => JSON.stringify((await saved()).settings) === JSON.stringify(before.settings), "going back did not bring the part back as it was");
});
await check("new screen: finishing touches cut an edge and shape a photo", { width: 1440, height: 900 }, async page => {
  await addPart(page, "story", "ImageWithTextSection");
  const fold = page.locator("[data-studio-finish] button").first();
  await fold.click();
  await page.locator("[data-finish=edge] [data-pick=wave]").click();
  await page.locator("[data-finish=frame] [data-pick=arch]").click();
  const frame = page.frameLocator("iframe[title=\"Live preview\"]").first();
  await expectSoon(async () => frame.locator("[data-photo-frame]").first().evaluate(e => {
    const part = e.closest("[data-fm-section]");
    return getComputedStyle(e).borderTopLeftRadius === "999px" && getComputedStyle(part).maskImage.includes("svg");
  }), "the page did not take the edge and the shape");
});
await check("new screen: a title in a second ink, a torn edge, dots and a taped photo", { width: 1440, height: 900 }, async page => {
  await addPart(page, "story", "ImageWithTextSection");
  await page.locator("[data-studio-finish] button").first().click();
  for (const [what, pick] of [["title", "offset"], ["touch", "tape"], ["edge", "torn"], ["ground", "fine"]]) await page.locator(`[data-finish=${what}] [data-pick=${pick}]`).click();
  const frame = page.frameLocator("iframe[title=\"Live preview\"]").first();
  await expectSoon(async () => frame.locator("[data-photo-frame]").first().evaluate(e => {
    const part = e.closest("[data-fm-section]"), look = (el, at) => getComputedStyle(el, at);
    return look(part.querySelector("h2")).textShadow !== "none" && look(e, "::before").content === '""' && look(part).maskImage.includes("svg") && look(part.querySelector("section")).backgroundImage.includes("radial");
  }), "the page did not take all four");
  const saved = () => page.evaluate(() => { const d = window.__studioFixture.calls.filter(c => c.method === "saveDesign").at(-1)?.args[0].design; return Object.values(d || {}).flatMap(v => v?.sections || []).find(s => s.settings?.titleLook)?.settings; });
  await expectSoon(async () => { const s = await saved(); return s?.titleLook === "offset" && s.photoTouch === "tape" && s.edgeShape === "torn" && s.dotGround === "fine"; }, "the four were not saved");
  // The second colour is offered once something is printed in it.
  await page.locator("[data-studio-finish]").getByText("Second colour").first().waitFor();
});
await check("new screen: a sticker is added, dragged, undone, and placed again for phones only", { width: 1440, height: 900 }, async page => {
  await addPart(page, "story", "ImageWithTextSection");
  await page.locator("[data-studio-stickers] button").first().click();
  await page.locator("[data-add-sticker=star]").click();
  // The words are ready to type over.
  await page.keyboard.type("Last few");
  const frame = page.frameLocator("iframe[title=\"Live preview\"]").first(), star = frame.locator("[data-sticker=star]");
  await star.getByText("Last few").waitFor();
  const saved = () => page.evaluate(() => { const d = window.__studioFixture.calls.filter(c => c.method === "saveDesign").at(-1)?.args[0].design; return Object.values(d || {}).flatMap(v => v?.sections || []).find(s => s.settings?.stickers)?.settings.stickers[0]; });
  const drag = async (dx, dy) => {
    await star.scrollIntoViewIfNeeded();
    const b = await star.boundingBox(), x = b.x + b.width / 2, y = b.y + b.height / 2;
    await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + dx / 2, y + dy / 2, { steps: 4 }); await page.mouse.move(x + dx, y + dy, { steps: 4 }); await page.mouse.up();
    await page.waitForTimeout(700);
    const after = await star.boundingBox();
    if (Math.abs(after.x - b.x - dx) > 6 || Math.abs(after.y - b.y - dy) > 6) throw new Error(`dragged by ${dx}, ${dy} but it moved ${Math.round(after.x - b.x)}, ${Math.round(after.y - b.y)}`);
  };
  await expectSoon(async () => (await saved())?.words === "Last few", "the words were not saved");
  const first = await saved();
  await drag(-300, 120);
  await expectSoon(async () => { const s = await saved(); return s.x < first.x - 10 && s.y > first.y + 5 && s.phoneX === undefined; }, "the new place was not saved");
  const computer = await saved();
  await page.keyboard.press("Control+z");
  await expectSoon(async () => (await saved()).x === first.x, "one Undo did not put it back");
  await page.keyboard.press("Control+y");
  await expectSoon(async () => (await saved()).x === computer.x, "Redo did not move it again");
  // On the phone view a drag is for phones only.
  await page.getByRole("button", { name: "See where it lands on a phone" }).click();
  await page.waitForTimeout(800);
  await drag(-60, 60);
  await expectSoon(async () => { const s = await saved(); return s.phoneX !== undefined && s.x === computer.x && s.y === computer.y; }, "the phone's place was not kept apart");
  // On a part with a cut edge it still follows the pointer.
  await page.locator("[data-studio-finish] button").first().click();
  await page.locator("[data-finish=edge] [data-pick=torn]").click();
  await frame.locator("[data-sticker][data-inside]").waitFor();
  await page.waitForTimeout(500);
  await drag(40, 50);
  // Pressing it opens its settings, also from another page of the part's settings.
  await page.locator("[data-studio-stickers] button").first().click();
  await page.locator("[data-studio-stickers=closed]").waitFor();
  await star.click();
  await page.locator("[data-studio-stickers=open]").waitFor();
  await page.locator("input[placeholder^=Find]").first().fill("zzz");
  await star.click();
  await page.locator("[data-studio-stickers=open]").waitFor();
});
await check("new screen: All pages fits a phone", { width: 390, height: 844 }, async page => {
  await page.getByRole("button", { name: "Page to edit" }).click();
  await page.locator("[data-page-card]").first().waitFor();
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  if (wide > 1) throw new Error(`the pages scroll sideways by ${wide}px`);
});
const TINY_PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");
await check("new screen: right click shows layouts and colours as pictures, and a pick shows on the page", { width: 1440, height: 900 }, async page => {
  const frame = await previewFrame(page), menu = page.locator("[data-studio-page-menu]");
  const pick = async (part, side, name) => {
    await part.click({ button: "right", position: { x: 14, y: 70 } });
    await menu.getByRole("menuitem", { name: side, exact: true }).click();
    await menu.getByRole("menuitemradio", { name, exact: true }).click();
  };
  const footer = frame.locator("[data-fm-footer]").first(), design = () => footer.getAttribute("data-footer-design");
  await footer.scrollIntoViewIfNeeded();
  const was = await design();
  await pick(footer, "Footer layout", "Big links");
  await expectSoon(async () => (await design()) === "links", "the layout didn't reach the page");
  if (await page.locator("#studio-left").isVisible()) throw new Error("the menu opened the panel");
  await bar(page, /^Undo/).first().click();
  await expectSoon(async () => (await design()) === was, "Undo didn't bring the footer back");
});

await check("new screen: a section takes a picked set, its space and another photo on phones", { width: 1440, height: 900 }, async page => {
  const frame = await previewFrame(page), left = page.locator("#studio-left");
  await page.keyboard.press("Control+k");
  await page.getByRole("combobox", { name: /^Find a setting/ }).fill("add image with text");
  await page.keyboard.press("Enter");
  const choices = left.locator(".studio-section-choices");
  await choices.waitFor();
  const section = frame.locator("[data-section-id]").last(), look = () => section.evaluate(e => getComputedStyle(e).backgroundColor), room = () => section.evaluate(e => e.offsetHeight);
  const plain = await look(), usual = await room();
  await choices.getByRole("button", { name: /^Soft/ }).or(choices.getByRole("radio", { name: /^Soft/ })).first().click();
  await expectSoon(async () => (await look()) !== plain, "Soft didn't reach the page");
  await choices.getByText("Airy", { exact: true }).click();
  await expectSoon(async () => (await room()) !== usual, "Airy didn't reach the page");
  await choices.getByText("Normal", { exact: true }).click();
  await expectSoon(async () => (await room()) === usual, "Normal didn't bring the usual space back");
  // Without a photo there is nothing phones could show another one of.
  if (await left.getByRole("button", { name: "A different photo on phones" }).count()) throw new Error("offered before there is a photo");
  await left.locator('input[type="file"][accept^="image"]').first().setInputFiles({ name: "wide.png", mimeType: "image/png", buffer: TINY_PNG });
  await left.getByRole("button", { name: "A different photo on phones" }).first().click();
  await left.getByLabel("Photo for phones").first().setInputFiles({ name: "tall.png", mimeType: "image/png", buffer: TINY_PNG });
  await left.getByRole("button", { name: "Same photo everywhere" }).waitFor();
  const phoneSource = () => section.locator("picture source[media]").count();
  await expectSoon(async () => (await phoneSource()) > 0, "the page doesn't give phones their own photo");
  await left.getByRole("button", { name: "Same photo everywhere" }).click();
  await left.getByRole("button", { name: "A different photo on phones" }).first().waitFor();
  await expectSoon(async () => (await phoneSource()) === 0, "phones still get another photo");
});

await check("new screen: a colour the footer's dots print over says why, and one press brings it back", { width: 1440, height: 900 }, async page => {
  const frame = await previewFrame(page), left = page.locator("#studio-left"), footer = frame.locator("[data-fm-footer]").first();
  const menu = page.locator("[data-studio-page-menu]");
  // The sample shop wears the Riso look, whose footer has the dots on.
  await footer.scrollIntoViewIfNeeded();
  await footer.click({ button: "right", position: { x: 6, y: 60 } });
  await menu.getByRole("menuitem", { name: "Change its look" }).click();
  await menu.getByRole("menu", { name: "Change its look" }).getByRole("menuitem", { name: "Colours", exact: true }).click();
  await left.locator('[data-style-key="regions.footerPanelBackground"]').waitFor();
  await left.locator('[data-quiet-note="footer-dots"]').first().getByRole("button", { name: "Turn the dots off" }).click();
  await left.locator('[data-quiet-note="footer-dots"]').first().waitFor({ state: "detached" });
});

await check("new screen: checkout turns to the thank-you page and to a declined card, and a word brings its page up", { width: 1440, height: 900 }, async page => {
  const left = page.locator("#studio-left"), dialog = page.getByRole("dialog");
  const find = async words => { await page.keyboard.press("Control+k"); await dialog.getByRole("combobox").fill(words); };
  await find("thank-you page");
  await page.locator("[role=option]", { hasText: "Thank-you page" }).first().click();
  let frame = await previewFrame(page);
  await frame.getByText("alex@example.com").first().waitFor();
  const shown = left.locator(".studio-checkout-side select");
  // The states turn inside the page that is open: nothing loads again.
  const root = frame.locator("#root");
  await root.evaluate(() => { window.__samePage = true; });
  await shown.selectOption({ label: "Still processing" });
  await frame.getByText("bank payment is processing").waitFor();
  if (!(await root.evaluate(() => window.__samePage))) throw new Error("another payment state loaded the whole page again");
  await left.getByRole("button", { name: "Before paying" }).click();
  await page.waitForFunction(() => /\/checkout\?preview=true/.test(document.querySelector('iframe[title="Live preview"]').contentWindow.location.href));
  await shown.selectOption({ label: "Card didn’t go through" });
  frame = await previewFrame(page);
  await frame.getByText("We couldn’t confirm your payment").waitFor();
  await shown.selectOption({ label: "An empty bag" });
  await frame.locator("input[type=email]").first().waitFor({ state: "detached" });
});

await check("new screen: styling the sold-out badge shows it on one of the shop's own books, and Hide puts the real one back", { width: 1440, height: 900 }, async page => {
  const left = page.locator("#studio-left");
  await page.keyboard.press("Control+k");
  await page.getByRole("dialog").getByRole("combobox").fill("sold-out badge look");
  await page.locator("[role=option]", { hasText: "Sold-out badge look" }).first().click();
  const strip = left.locator("[data-studio-sample]");
  await strip.waitFor();
  if (await strip.getAttribute("data-studio-sample") === "away") await strip.getByRole("button", { name: "Show it" }).click();
  await left.locator('[data-studio-sample="soldOut"]').waitFor();
  const card = (await previewFrame(page)).locator("article.fm-card").first();
  await card.locator("[data-studio-label=\"Sold-out badge\"], .fm-sold-out-badge").first().waitFor();
  await strip.getByRole("button", { name: "Hide" }).click();
  await card.locator("[data-studio-label=\"Sold-out badge\"], .fm-sold-out-badge").first().waitFor({ state: "detached" });
  if ((await savedDesigns(page)).length) throw new Error("an example was saved");
});

await check("new screen: Find opens a word under the thing it belongs to, and a list of checkout's words turns the page", { width: 1440, height: 900 }, async page => {
  const left = page.locator("#studio-left");
  await page.keyboard.press("Control+k");
  await page.getByRole("dialog").getByRole("combobox").fill("search icon read aloud");
  await page.locator("[role=option]", { hasText: "Search icon" }).first().click();
  await left.locator('[data-words-topic="Icons, read aloud"] [data-copy-key="ariaSearch"]').waitFor();
  await page.keyboard.press("Control+k");
  await page.getByRole("dialog").getByRole("combobox").fill("packing step");
  await page.locator("[role=option]", { hasText: "packing step" }).first().click();
  const word = left.locator('[data-words-topic="What happens next"] [data-copy-key="coPackTitle"] input');
  await word.waitFor();
  let frame = await previewFrame(page);
  await word.fill("We wrap your books");
  await frame.getByText("We wrap your books").waitFor();
  await left.locator("[data-topic-head] .studio-back").click();
  await left.locator('[data-topic="What happens next"] .studio-topic-changed').waitFor();
  await left.locator('[data-topic="Payment didn’t work"]').click();
  frame = await previewFrame(page);
  await frame.getByText("We couldn’t confirm your payment").waitFor();
});

// A change another tab saved: the quickest way to a draft with one known difference.
const draftWith = async (page, change) => {
  await page.evaluate(more => { const f = window.__studioFixture, d = JSON.parse(JSON.stringify(f.settings.draftDesign || f.settings.design)); f.settings.design = JSON.parse(JSON.stringify(d)); f.remoteSave({ ...d, ...more }); }, change);
};

await check("new screen: Publish shows before and after, names words made hard to read, and Undo puts them right", { width: 1440, height: 900 }, async page => {
  await previewFrame(page);
  const colours = await page.evaluate(() => { const f = window.__studioFixture, d = f.settings.draftDesign || f.settings.design; return { bg: d.backgroundColor || "#ffffff" }; });
  await draftWith(page, { textColor: colours.bg });
  await page.locator("[data-studio-publish]").click();
  const review = page.locator("[data-publish-review]"), result = review.locator("[data-publish-check]:not([data-publish-check=looking])");
  await review.locator('[data-publish-shot="live"] iframe').waitFor({ timeout: 20000 });
  await review.locator('[data-publish-shot="draft"] iframe').waitFor({ timeout: 20000 });
  await result.waitFor({ timeout: 60000 });
  if (!/hard to read/.test(await result.innerText())) throw new Error(`it said "${await result.innerText()}"`);
  await review.getByText("Every change, and a name for this version").click();
  await review.getByRole("button", { name: /^Undo / }).first().click();
  await page.locator("[data-publish-empty]").waitFor({ state: "attached", timeout: 10000 });
  await page.keyboard.press("Escape"); // a draft is not saved behind an open question
  await page.waitForFunction(bg => window.__studioFixture.calls.some(c => c.method === "saveDesign" && c.args[0].design.textColor !== bg), colours.bg, { timeout: 15000 });
  if ((await savedDesigns(page)).some(c => c.args[1]?.publish)) throw new Error("it published by itself");
});

await check("new screen: Publish names what it found, Show me opens it, and a clean change goes live with its name", { width: 1440, height: 900 }, async page => {
  await previewFrame(page);
  const was = await page.evaluate(() => { const f = window.__studioFixture, d = f.settings.draftDesign || f.settings.design; return { bg: d.backgroundColor || "#ffffff", text: d.textColor || "#111111" }; });
  await draftWith(page, { textColor: was.bg });
  await page.locator("[data-studio-publish]").click();
  const review = page.locator("[data-publish-review]"), result = review.locator("[data-publish-check]:not([data-publish-check=looking])");
  await result.getByRole("button", { name: "Show me" }).first().click({ timeout: 60000 });
  await review.waitFor({ state: "detached", timeout: 5000 });
  await page.locator("#studio-left").waitFor({ timeout: 10000 });
  await page.evaluate(({ text }) => { const f = window.__studioFixture; f.remoteSave({ ...JSON.parse(JSON.stringify(f.settings.design)), textColor: text, copy: { ...(f.settings.design.copy || {}), siteName: "The Paper House" } }); }, was);
  await page.locator("[data-studio-publish]").click();
  await review.locator("[data-publish-check='0']").waitFor({ timeout: 60000 });
  await review.getByText("Every change, and a name for this version").click();
  await review.locator("[data-studio-release-label]").fill("New name");
  await page.getByRole("button", { name: "Publish now" }).click();
  await page.waitForFunction(() => window.__studioFixture.calls.some(c => c.method === "saveDesign" && c.args[1]?.publish));
});

await check("new screen: a look planned from Publish lies on the calendar in Toronto time, opens for a look around, and is cancelled", { width: 1440, height: 900 }, async page => {
  await previewFrame(page);
  await draftWith(page, { copy: { siteName: "Holiday press" } });
  await page.locator("[data-studio-publish]").click();
  await page.getByRole("button", { name: "Choose a time" }).click();
  const plan = page.locator("[data-studio-plan]");
  await plan.locator("[data-scheduler-health='never']").waitFor({ timeout: 5000 });
  await plan.getByRole("button", { name: "Ends by itself" }).click();
  await plan.getByLabel("Name, for you").fill("Holiday look");
  await plan.getByLabel("Starts").fill("2031-03-02T09:00");
  await plan.getByLabel("Ends", { exact: true }).fill("2031-03-09T18:30");
  await plan.getByRole("button", { name: "Plan it" }).click();
  await plan.locator("[data-schedule-id]").first().waitFor({ timeout: 5000 });
  const add = (await calls(page)).find(c => c.method === "addThemeSchedule");
  if (add?.args[0].startAt !== "2031-03-02T14:00:00.000Z" || add?.args[0].endAt !== "2031-03-09T22:30:00.000Z") throw new Error(`saved ${JSON.stringify(add?.args[0])}`);
  if ((await savedDesigns(page)).some(c => c.args[1]?.publish)) throw new Error("planning published the draft");
  await plan.getByRole("heading", { name: "March 2031" }).waitFor();
  if (await plan.locator(".studio-plan-bar").count() !== 2) throw new Error("the look doesn't lie across both its weeks");
  await plan.locator("[data-plan-day='2031-03-05']").click();
  await plan.getByText("Shoppers see Holiday look").waitFor();
  await plan.locator("[data-plan-shot][data-drawn]").waitFor({ timeout: 20000 });
  await plan.locator("[data-plan-day='2031-03-12']").click();
  await plan.getByText("Shoppers see your website as it is now").waitFor();
  await plan.locator("[data-plan-day='2031-03-05']").click();
  await plan.getByRole("button", { name: "Look around" }).click();
  await page.locator("[data-studio-theme-preview]", { hasText: "Holiday look" }).waitFor();
  await page.getByRole("button", { name: "Back to the calendar" }).click();
  await plan.getByRole("heading", { name: "March 2031" }).waitFor();
  await plan.locator("[data-schedule-id]").first().getByRole("button", { name: "Cancel" }).click();
  await page.getByRole("dialog", { name: /^Cancel “/ }).getByRole("button", { name: /^Cancel/ }).last().click();
  await page.waitForFunction(() => window.__studioFixture.calls.some(c => c.method === "cancelThemeSchedule"));
});

await check("new screen: dragging across days on the calendar plans a look for them", { width: 1440, height: 900 }, async page => {
  await previewFrame(page);
  await bar(page, "Theme actions").click();
  await page.getByRole("menuitem", { name: "Plan changes…" }).click();
  const plan = page.locator("[data-studio-plan]");
  await plan.getByRole("button", { name: "Month after" }).click();
  const all = plan.locator("[data-plan-day]:not([data-out])"), a = await all.nth(9).boundingBox(), b = await all.nth(11).boundingBox();
  const [from, to] = [await all.nth(9).getAttribute("data-plan-day"), await all.nth(11).getAttribute("data-plan-day")];
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2); await page.mouse.down(); await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 8 }); await page.mouse.up();
  const starts = await plan.getByLabel("Starts").inputValue(), ends = await plan.getByLabel("Ends", { exact: true }).inputValue();
  if (starts !== `${from}T09:00` || ends !== `${to}T23:59`) throw new Error(`${starts} to ${ends}, dragged ${from} to ${to}`);
});

await check("new screen: Publish and the calendar fit a phone", { width: 390, height: 844 }, async page => {
  await previewFrame(page);
  await draftWith(page, { copy: { siteName: "Holiday press" } });
  await page.locator("[data-studio-publish]").click();
  const fits = async (what, name) => { const box = await what.evaluate(el => ({ over: el.scrollWidth - el.clientWidth, right: el.getBoundingClientRect().right })); if (box.over > 1 || box.right > 391) throw new Error(`${name} is wider than the phone: ${JSON.stringify(box)}`); };
  await page.locator("[data-publish-review]").waitFor();
  await fits(page.locator("[data-publish-review]"), "Publish");
  await page.getByRole("button", { name: "Choose a time" }).click();
  await page.locator("[data-studio-plan]").getByRole("button", { name: "Plan it" }).waitFor();
  await fits(page.locator("[data-studio-plan]"), "the calendar");
});

await check("new screen: the page follows a slider while it is still being dragged", { width: 1440, height: 900 }, async page => {
  await previewFrame(page);
  await page.keyboard.press("Control+k");
  await page.getByRole("dialog").getByRole("combobox").fill("gap between cards");
  await page.locator("[role=option]", { hasText: "Gap between cards" }).first().click();
  const slider = page.locator('#studio-left input[type="range"][aria-label*="ap between cards"]').first();
  await slider.waitFor();
  const steps = await slider.evaluate(async el => {
    const shop = [...document.querySelectorAll("iframe")].map(f => f.contentDocument).find(d => d?.querySelector("article.fm-card")), widths = new Set();
    const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
    for (let i = 0; i < 25; i++) {
      set.call(el, String(10 + i * 2)); el.dispatchEvent(new Event("input", { bubbles: true }));
      await new Promise(r => setTimeout(r, 40));
      widths.add(shop.querySelector("article.fm-card").getBoundingClientRect().width);
    }
    return widths.size;
  });
  if (steps < 4) throw new Error(`the page took ${steps} widths in a second of dragging`);
});

const askedAdmin = page => page.waitForFunction(() => window.__studioAdmin).then(() => page.evaluate(() => { const at = window.__studioAdmin; delete window.__studioAdmin; return at; }));
// Studio opened at one place by the admin, as a line of "On your website" does.
const openedAt = async (page, hash) => { await page.goto(`about:blank`); await page.goto(`${base}/studio-fixture.html#designer?${hash}`); await page.getByText("Preview connected").first().waitFor({ state: "attached", timeout: 30000 }); };

await check("new screen: the admin opens one exact setting, its page says where the thing is kept, and leads there", { width: 1440, height: 900 }, async page => {
  await openedAt(page, "o=cartDrawer/freeShip");
  const kept = page.locator("#studio-left [data-kept-in]");
  await kept.getByText("Prices and delivery places are set in Shipping.").waitFor();
  await page.frameLocator("iframe[title=\"Live preview\"]").first().getByRole("dialog").first().waitFor({ timeout: 10000 });
  await kept.getByRole("button", { name: "Open Shipping" }).click();
  const { place, from } = await askedAdmin(page);
  if (place !== "settings/shipping" || from.location.setting !== "cartDrawer/freeShip" || !from.label) throw new Error(JSON.stringify({ place, from }));
});

await check("new screen: a book's price leads to that book, and coming back lands on the same setting", { width: 1440, height: 900 }, async page => {
  await openedAt(page, "t=productPage&b=paper-weather&o=productCard/price");
  await page.frameLocator("iframe[title=\"Live preview\"]").first().getByRole("heading", { name: "Paper Weather" }).first().waitFor({ timeout: 15000 });
  await page.locator("#studio-left [data-kept-in]").getByRole("button", { name: "Open this book" }).click();
  const { place, from } = await askedAdmin(page);
  if (place !== "catalog/book/b2") throw new Error(`it led to ${place}`);
  if (from.location.productSlug !== "paper-weather" || from.location.setting !== "productCard/price") throw new Error(`back goes to ${JSON.stringify(from)}`);
});

await check("new screen: Find lists what is kept outside Studio apart, and opens it", { width: 1440, height: 900 }, async page => {
  await previewFrame(page);
  // Pressed inside the page, the keys open Studio's Find and never the shop's own search under it.
  const shop = page.frameLocator("iframe[title=\"Live preview\"]").first();
  await shop.locator("body").evaluate(el => el.ownerDocument.defaultView.focus());
  await page.keyboard.press("Control+k");
  const find = page.getByRole("dialog").getByRole("combobox");
  await find.fill("phone number");
  await page.getByRole("dialog").getByText("In the rest of your shop").waitFor();
  await page.locator("[role=option]", { hasText: "Phone number and address" }).click();
  if ((await askedAdmin(page)).place !== "settings/general/details@gs-location") throw new Error("Find did not open the phone number");
  if (await shop.getByRole("dialog", { name: /search/i }).count()) throw new Error("the shop's search opened too");
});

await check("new screen: the admin's menu row opens the menu's links, a link leads to its page, and the page lists the link", { width: 1440, height: 900 }, async page => {
  await openedAt(page, "m=top:/page/about");
  const left = page.locator("#studio-left");
  await left.locator("[data-link-leads]").waitFor({ timeout: 15000 });
  await left.locator("[data-link-leads]").click();
  await page.frameLocator("iframe[title=\"Live preview\"]").first().getByText("We publish books.").first().waitFor({ timeout: 15000 });
  await openedAt(page, "t=page:about&tab=pages");
  await left.locator("[data-page-menus] button").first().click();
  await left.getByRole("heading", { name: "About" }).waitFor({ timeout: 10000 });
});

await check("new screen: the footer's email leads to where it is kept, and the draft is saved on the way out", { width: 390, height: 844 }, async page => {
  await openedAt(page, "o=footer/shows");
  await page.locator("#studio-left [role=switch]:visible").first().click();
  const go = page.locator("[data-admin-link='settings/general/details@gs-identity']").first();
  await go.scrollIntoViewIfNeeded();
  await go.click();
  await askedAdmin(page);
  const saves = await savedDesigns(page);
  if (!saves.length || saves.some(c => c.args[1]?.publish)) throw new Error(`${saves.length} saves on the way out`);
});

const workers = Math.max(1, Number(process.env.STUDIO_WORKERS) || 4);
queue.sort((a, b) => LONG.test(b.name) - LONG.test(a.name));
const again = [];
await Promise.all(Array.from({ length: workers }, async () => {
  for (let next; (next = queue.shift());) {
    const result = await runCheck(next);
    if (result.ok || workers === 1) results.push(result);
    else again.push([next, result]);
  }
}));
for (const [next, first] of again) {
  console.log(`↻ ${next.name} failed beside other checks (${first.error}); trying it alone`);
  results.push(await runCheck(next));
}

await browser.close();
const covered = listCovers("studio_browser", server);
await server?.close();
for (const r of results) console.log(`${r.ok ? "✓" : "✗"} ${r.name} (${Math.round(r.ms / 1000)}s)${r.ok ? "" : ` — ${r.error}`}`);
const failed = results.filter(r => !r.ok).length;
const shardNote = shardCount > 1 ? ` (shard ${shardNo} of ${shardCount}: ${results.length} of ${checkNo} checks)` : "";
console.log(`\n${results.length - failed} passed, ${failed} failed${shardNote}`);
// A shard that ran nothing means the split went wrong, not that everything passed.
if (!results.length) { console.error("No Studio checks ran."); process.exit(1); }
process.exit(failed || !covered ? 1 : 0);
