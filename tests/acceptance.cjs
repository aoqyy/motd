// Run with Playwright available on NODE_PATH against a local static server.
const assert = require("node:assert/strict");
const { readFile } = require("node:fs/promises");
const { chromium } = require("playwright");

const baseURL = process.argv[2] ?? "http://127.0.0.1:8765/motd/";
const modes = ["Idle", "Study", "Gaming", "Dev"];
const scenes = ["Orbit", "Wave", "Vortex", "Torus"];
const legacyData = {
  name: "Migration",
  city: { name: "Test City", lat: 10, lon: 20 },
  deadlines: [{ date: "2030-01-03", title: "Keep | the title", description: "Meeting notes" }],
  links: [{ title: "example", url: "https://example.test/" }],
  prefixes: [{ key: "x", url: "https://example.test/?q=%s" }],
  github: "example",
  linkStyle: "{}",
};

async function routeApis(context, options = {}) {
  await context.route("https://api.open-meteo.com/**", (route) => route.fulfill({
    status: options.weatherError ? 503 : 200,
    json: { current: { temperature_2m: 17, apparent_temperature: 16, weather_code: 0, wind_speed_10m: 2 },
      daily: { temperature_2m_min: [12], temperature_2m_max: [20] } },
  }));
  await context.route("https://geocoding-api.open-meteo.com/**", (route) => route.fulfill({
    json: { results: [{ name: "Test City", latitude: 10, longitude: 20 }] },
  }));
  await context.route("https://api.github.com/**", (route) => route.fulfill({
    status: options.releaseError ?? 200,
    headers: options.releaseError === 429 ? { "retry-after": "120" } : {},
    json: { tag_name: "v9.1", name: "Example release", published_at: "2025-01-12T12:00:00Z", body: "<b>plain text</b>" },
  }));
  await context.route("https://github-contributions-api.jogruber.de/**", (route) => route.fulfill({
    json: { total: { lastYear: 1 }, contributions: [{ date: "2025-01-01", count: 1, level: 1 }] },
  }));
  await context.route("https://example.test/**", (route) => route.fulfill({ body: "Search result" }));
}

async function command(page, value, key = "Enter") {
  await page.locator("#cmd").fill(value);
  await page.locator("#cmd").press(key);
}

function modeButton(page, name) {
  return page.getByRole("navigation", { name: "Dashboard modes" }).getByRole("button", { name, exact: true });
}

async function readDashboard(page) {
  return page.locator(".panel").evaluateAll((panels) =>
    panels.map((panel) => [panel.dataset.widget, panel.getBoundingClientRect().width]));
}

async function expectNoOverflow(page) {
  const [documentWidth, viewport] = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
  assert.ok(documentWidth <= viewport + 1, `horizontal overflow: ${documentWidth} > ${viewport}`);
}

async function responsive(browser) {
  for (const [width, height, dpr, mobile] of [
    [390, 844, 3, true], [844, 390, 3, true], [768, 1024, 2, true],
    [1366, 768, 1, false], [1920, 1080, 1.25, false], [3440, 1440, 1.5, false],
  ]) {
    const context = await browser.newContext({
      viewport: { width, height }, deviceScaleFactor: dpr, isMobile: mobile, hasTouch: mobile,
      colorScheme: "dark", reducedMotion: "reduce",
    });
    await routeApis(context);
    const page = await context.newPage();
    await page.goto(baseURL);
    await page.evaluate(() => document.fonts.ready);
    assert.ok(await page.evaluate(() => document.fonts.check('16px "JetBrains Mono"')));
    assert.equal(await modeButton(page, "Idle").getAttribute("aria-pressed"), "true");
    const layouts = [];
    for (const [i, mode] of modes.entries()) {
      const button = modeButton(page, mode);
      if (mobile) await button.tap();
      else await button.click();
      assert.match(await page.locator(".scene h2").innerText(), new RegExp(scenes[i], "i"));
      await expectNoOverflow(page);
      layouts.push(await readDashboard(page));
    }
    assert.equal(new Set(layouts.map((layout) => JSON.stringify(layout))).size, 4);
    if (width >= 1366) {
      const size = (i, type) => new Map(layouts[i]).get(type);
      assert.ok(size(1, "deadlines") > size(0, "deadlines"));
      assert.ok(size(2, "ascii") > size(0, "ascii"));
    }
    if (mobile) {
      await page.getByRole("button", { name: "Settings", exact: true }).tap();
      const dialog = page.getByRole("dialog", { name: "Settings" });
      assert.equal(await dialog.isVisible(), true);
      assert.ok(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth + 1));
      await dialog.getByRole("button", { name: "Cancel", exact: true }).tap();
    }
    await context.close();
    console.log(`Responsive modes at ${width} × ${height} (DPR ${dpr})`);
  }
}

async function fullscreen(browser, fallback) {
  const context = await browser.newContext({ viewport: { width: 1366, height: 768 }, reducedMotion: "reduce" });
  if (fallback) await context.addInitScript(() => {
    Object.defineProperty(Element.prototype, "requestFullscreen", { value: undefined });
  });
  await routeApis(context);
  const page = await context.newPage();
  await page.goto(baseURL);
  await page.locator("canvas[data-columns]").waitFor();
  const initial = await page.locator("canvas").evaluate((el) => Number(el.dataset.columns) * Number(el.dataset.rows));
  for (const type of ["ascii", "clock", "ascii", "clock"]) {
    const panel = page.locator(`[data-widget="${type}"]`);
    await panel.getByRole("button", { name: "Expand" }).click();
    await panel.getByRole("button", { name: "Collapse" }).waitFor();
    await page.waitForFunction(({ type, fallback }) => {
      const panel = document.querySelector(`[data-widget="${type}"]`);
      const rect = panel.getBoundingClientRect();
      return rect.x === 0 && rect.y === 0 && Math.abs(rect.width - innerWidth) <= 1 &&
        Math.abs(rect.height - innerHeight) <= 1 && Boolean(document.fullscreenElement) !== fallback;
    }, { type, fallback });
    if (type === "ascii") {
      await page.waitForFunction((initial) => {
        const canvas = document.querySelector("canvas");
        const rect = canvas.getBoundingClientRect();
        return Number(canvas.dataset.columns) * Number(canvas.dataset.rows) > initial * 2 &&
          rect.x >= 0 && rect.y >= 0 && rect.right <= innerWidth && rect.bottom <= innerHeight;
      }, initial);
    }
    await page.keyboard.press("Escape");
    await panel.getByRole("button", { name: "Expand" }).waitFor();
    assert.equal(await page.locator("#dashboard").getAttribute("data-mode"), "idle");
    assert.equal(await panel.locator("button[aria-expanded=false]").count(), 1);
  }
  await context.close();
  console.log(`${fallback ? "In-page" : "Native"} fullscreen fills the viewport, expands the ASCII grid and restores on Escape`);
}

async function dashboardStartup(browser) {
  const context = await browser.newContext({ serviceWorkers: "block" });
  await routeApis(context);
  await context.route("**/core/fullscreen.js", (route) => route.abort());
  await context.addInitScript((data) => {
    localStorage.setItem("motd:data", JSON.stringify(data));
    Object.defineProperty(window, "fullscreen", { value: null, configurable: false });
  }, legacyData);
  const page = await context.newPage({ viewport: { width: 1366, height: 768 } });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));

  await page.goto(baseURL);
  await page.getByText("Keep | the title", { exact: true }).waitFor();
  assert.deepEqual((await readDashboard(page)).map(([type]) => type), ["clock", "ascii", "deadlines", "weather", "links"]);
  assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem("motd:data"))), legacyData);
  await modeButton(page, "Study").click();
  assert.match(await page.locator(".scene h2").innerText(), /Wave/i);
  assert.deepEqual(errors, []);

  await context.close();
  console.log("The dashboard starts with migrated data when the former fullscreen script cannot load");
}

async function dashboardIsolation(browser) {
  const context = await browser.newContext({ serviceWorkers: "block" });
  await routeApis(context);
  await context.addInitScript((data) => {
    const setItem = Storage.prototype.setItem;
    setItem.call(localStorage, "motd:data", JSON.stringify(data));
    Storage.prototype.setItem = function (key, value) {
      if (key === "motd:v2") throw new DOMException("Test storage denial", "QuotaExceededError");
      setItem.call(this, key, value);
    };
    Intl.DateTimeFormat = new Proxy(Intl.DateTimeFormat, {
      construct(target, args) {
        if (args[1]?.weekday === "long") throw new RangeError("Test clock initialization failure");
        return Reflect.construct(target, args);
      },
    });
  }, legacyData);
  const page = await context.newPage({ viewport: { width: 1366, height: 768 } });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));

  await page.goto(baseURL);
  await page.getByText("Keep | the title", { exact: true }).waitFor();
  await page.getByText("This widget could not load.", { exact: true }).waitFor();
  assert.match(await page.locator(".scene h2").innerText(), /Orbit/i);

  await modeButton(page, "Study").click();
  assert.equal(await modeButton(page, "Study").getAttribute("aria-pressed"), "true");
  assert.match(await page.locator(".scene h2").innerText(), /Wave/i);
  assert.match(await page.locator("#output").innerText(), /Mode changed for this session/);
  await command(page, "mode dev");
  assert.equal(await modeButton(page, "Dev").getAttribute("aria-pressed"), "true");
  assert.match(await page.locator("#output").innerText(), /Dev · for this session/);
  assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem("motd:data"))), legacyData);
  assert.deepEqual(errors, []);

  await context.close();
  console.log("Clock failures and unavailable storage do not stop the dashboard or mode switching");
}

async function dataAndEditing(browser, legacyKey) {
  const context = await browser.newContext({ acceptDownloads: true, reducedMotion: "reduce", colorScheme: "light" });
  await routeApis(context);
  await context.addInitScript(({ legacyKey, legacyData }) => {
    if (sessionStorage.getItem("test-seeded")) return;
    sessionStorage.setItem("test-seeded", "1");
    localStorage.setItem(legacyKey, JSON.stringify(legacyData));
    localStorage.setItem("motd:history", JSON.stringify(["migration history"]));
  }, { legacyKey, legacyData });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(baseURL);
  await page.getByText("Keep | the title", { exact: true }).waitFor();
  assert.equal(await page.locator("#path").innerText(), String.raw`C:\Migration\motd`);
  assert.equal(await page.locator("#demo-badge").isHidden(), true);
  assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme), "light");
  await page.locator("#cmd").press("ArrowUp");
  assert.equal(await page.locator("#cmd").inputValue(), "migration history");
  await page.locator("#cmd").press("Escape");
  assert.equal(await page.locator("#cmd").inputValue(), "");
  const migrated = await page.evaluate(() => JSON.parse(localStorage.getItem("motd:v2")));
  assert.equal(migrated.version, 2);
  assert.equal(migrated.data.linkStyle, "{}");
  assert.equal(await page.evaluate((key) => JSON.parse(localStorage.getItem(key)).github, legacyKey), "example");
  await page.locator("#cmd").fill("mo");
  await page.locator("#cmd").press("Tab");
  assert.equal(await page.locator("#cmd").inputValue(), "mode");
  await page.locator("#cmd").fill("mode st");
  await page.locator("#cmd").press("ArrowRight");
  assert.equal(await page.locator("#cmd").inputValue(), "mode Study");
  await page.locator("#cmd").press("Enter");
  assert.equal(await modeButton(page, "Study").getAttribute("aria-pressed"), "true");
  await command(page, "mode list");
  assert.match(await page.locator("#output").textContent(), /> Study/);
  await command(page, "add +3 Test milestone");
  await command(page, "done Test milestone");
  await page.reload();
  await command(page, "undo");
  await page.getByText("Test milestone", { exact: true }).waitFor();
  await command(page, "prefix add zz https://example.test/?q=%s");
  await command(page, "prefix rm zz");
  await command(page, "prefix add unsafe javascript:alert(1)%s");
  assert.match(await page.locator("#output").textContent(), /http\(s\)/);
  for (const [term, expected] of [["x old prefix", "?q=old%20prefix"], ["example", "/"], ["example.test", "/"]]) {
    const popup = context.waitForEvent("page");
    await command(page, term, "Control+Enter");
    const result = await popup;
    await result.waitForURL(`https://example.test/${expected === "/" ? "" : expected}`);
    await result.close();
  }
  await command(page, "weather Test City");
  await page.getByText("17°", { exact: true }).waitFor();
  await command(page, "activity example");
  await page.getByText(/1 contribution in the last year/).waitFor();
  const [activityWidth, heatmapWidth] = await page.locator('[data-widget="activity"]').evaluate((panel) =>
    [panel.getBoundingClientRect().width, panel.querySelector(".activity__grid").getBoundingClientRect().width]);
  assert.ok(Math.abs(activityWidth - heatmapWidth) < 1);
  await command(page, "name Local Test");
  assert.match(await page.locator("#path").textContent(), /Local Test/);
  await command(page, "help");
  assert.match(await page.locator("#output").textContent(), /ascii\s+pause/);
  await command(page, "clear");
  assert.equal(await page.locator("#output").textContent(), "");

  await page.getByRole("button", { name: "Edit modes" }).click();
  await page.getByRole("button", { name: "New", exact: true }).click();
  await page.getByLabel("Mode name").fill("Night lab");
  const addWidget = async (type) => {
    await page.getByLabel("Widget to add").selectOption(type);
    await page.getByRole("button", { name: "Add widget" }).click();
  };
  await addWidget("clock");
  await page.getByLabel("Clock style").selectOption("flip");
  await page.getByLabel("Time format").selectOption("12h");
  await page.getByLabel("Show seconds").check();
  await page.getByLabel("Additional IANA time zones").fill("Asia/Tokyo");
  await addWidget("ascii");
  assert.equal(await page.getByLabel("Scene").locator("option").count(), 7);
  await page.getByLabel("Scene").selectOption("fireflies");
  await page.getByRole("button", { name: "Move ASCII up" }).click();
  await page.locator('[data-type="ascii"]').getByLabel("Width").selectOption("12");
  await addWidget("scratchpad");
  await addWidget("weather");
  await page.getByRole("button", { name: "Remove Weather" }).click();
  await page.getByRole("button", { name: "Save modes" }).click();
  assert.equal(await modeButton(page, "Night lab").getAttribute("aria-pressed"), "true");
  assert.deepEqual((await readDashboard(page)).map(([type]) => type), ["ascii", "clock", "scratchpad"]);
  await page.getByText("Asia/Tokyo", { exact: true }).waitFor();
  const note = page.getByRole("textbox", { name: "Scratchpad note" });
  await note.pressSequentially("<b>local note</b>");
  assert.equal(await note.inputValue(), "<b>local note</b>");
  assert.equal(await page.locator("#cmd").inputValue(), "");
  await page.reload();
  assert.equal(await note.inputValue(), "<b>local note</b>");
  assert.equal(await modeButton(page, "Night lab").getAttribute("aria-pressed"), "true");
  await command(page, "ascii pause");
  await command(page, "ascii resume");

  await command(page, "settings");
  const settings = page.getByRole("dialog", { name: "Settings" });
  const original = await page.evaluate(() => localStorage.getItem("motd:v2"));
  const bad = JSON.parse(original);
  bad.preferences.modes[0].widgets[0].span = 99;
  for (const payload of [{}, { unrelated: true }, bad, { ...legacyData, links: [{ title: "unsafe", url: "javascript:alert(1)" }] }]) {
    await page.locator("#import-file").setInputFiles({
      name: "invalid.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(payload)),
    });
    await settings.getByText(/Backup could not be imported/).waitFor();
    await page.waitForFunction(() => document.getElementById("import-file").files.length === 0);
    assert.equal(await page.evaluate(() => localStorage.getItem("motd:v2")), original);
  }
  const saved = page.waitForEvent("download");
  await settings.getByRole("button", { name: "Export JSON" }).click();
  const backup = JSON.parse(await readFile(await (await saved).path(), "utf8"));
  assert.equal(backup.note, "<b>local note</b>");
  assert.equal(backup.preferences.activeMode, await page.locator("#dashboard").getAttribute("data-mode"));
  await page.locator("#import-file").setInputFiles({
    name: "motd-v2.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(backup)),
  });
  await settings.waitFor({ state: "hidden" });
  assert.equal(await note.inputValue(), "<b>local note</b>");
  await command(page, "settings");
  await page.locator("#import-file").setInputFiles({
    name: "previous.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(legacyData)),
  });
  await settings.waitFor({ state: "hidden" });
  assert.equal(await note.inputValue(), "<b>local note</b>");
  await command(page, "settings");
  await settings.getByLabel("Theme").selectOption("dark");
  await settings.getByLabel("Interface scale").selectOption("150");
  await settings.getByRole("button", { name: "Save settings" }).click();
  await page.reload();
  assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme), "dark");
  await expectNoOverflow(page);
  await page.getByRole("button", { name: "Edit modes" }).click();
  await page.getByRole("button", { name: "Duplicate", exact: true }).click();
  await page.getByLabel("Mode name").fill("Lab duplicate");
  await page.getByRole("button", { name: "Save modes" }).click();
  assert.equal(await modeButton(page, "Lab duplicate").getAttribute("aria-pressed"), "true");
  assert.deepEqual((await readDashboard(page)).map(([type]) => type), ["ascii", "clock", "scratchpad"]);
  await page.getByRole("button", { name: "Edit modes" }).click();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await page.getByRole("button", { name: "Save modes" }).click();
  assert.equal(await modeButton(page, "Lab duplicate").count(), 0);
  assert.deepEqual(errors, []);
  await context.close();
  console.log(`Migration from ${legacyKey}, terminal, custom mode, widget editing, settings and backups`);
}

async function offline(browser) {
  const context = await browser.newContext();
  await routeApis(context);
  const page = await context.newPage();
  await page.goto(baseURL);
  await page.getByText("17°", { exact: true }).waitFor();
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await modeButton(page, "Dev").click();
  await page.getByText("v9.1", { exact: true }).waitFor();
  const cdp = await context.newCDPSession(page);
  const manifest = await cdp.send("Page.getAppManifest");
  assert.deepEqual(manifest.errors, []);
  assert.deepEqual((await cdp.send("Page.getInstallabilityErrors")).installabilityErrors, []);
  assert.equal(manifest.manifest.startUrl, baseURL);
  assert.equal(manifest.manifest.scope, baseURL);
  assert.equal(manifest.manifest.id, baseURL);
  await cdp.detach();
  await context.setOffline(true);
  await page.waitForFunction(() => !navigator.onLine);
  await page.locator('[data-widget="releases"]').getByText("Cached · offline", { exact: true }).waitFor();
  await page.reload();
  await page.locator('[data-widget="releases"]').getByText("Cached · offline", { exact: true }).waitFor();
  assert.equal(await page.getByText("v9.1", { exact: true }).count(), 1);
  await modeButton(page, "Idle").click();
  await page.getByText(/Test City · cached · offline|Saint Petersburg · cached · offline/).waitFor();
  await command(page, "add +5 Offline event");
  await page.getByText("Offline event", { exact: true }).waitFor();
  await context.close();
  console.log("Installable manifest, offline navigation and stale data labels under a subpath");

  const failureContext = await browser.newContext();
  await routeApis(failureContext, { weatherError: true, releaseError: 429 });
  const failure = await failureContext.newPage();
  await failure.goto(baseURL);
  await failure.getByText(/Weather unavailable for/).waitFor();
  await modeButton(failure, "Dev").click();
  await failure.getByText(/GitHub rate limit/).waitFor();
  await failureContext.close();
  console.log("Weather errors and GitHub rate-limit feedback");
}

(async () => {
  const browser = await chromium.launch();
  try {
    await responsive(browser);
    await dashboardStartup(browser);
    await dashboardIsolation(browser);
    await fullscreen(browser, false);
    await fullscreen(browser, true);
    await dataAndEditing(browser, "motd:data");
    await dataAndEditing(browser, "start:data");
    await offline(browser);
  } finally {
    await browser.close();
  }
})().catch((error) => { console.error(error); process.exitCode = 1; });
