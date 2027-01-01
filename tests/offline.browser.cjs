const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const http = require("node:http");
const path = require("node:path");

(async () => {
  const docs = path.resolve(__dirname, "../docs");
  const prefix = "/java-backend-roadmap/";
  let upgraded = false;
  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, "http://localhost");
      if (!url.pathname.startsWith(prefix)) { res.writeHead(404).end(); return; }
      const name = decodeURIComponent(url.pathname.slice(prefix.length)) || "index.html";
      const target = path.resolve(docs, name);
      if (!target.startsWith(docs + path.sep)) { res.writeHead(403).end(); return; }
      let body = await fs.readFile(target);
      if (name === "sw.js" && upgraded) body = Buffer.from(body.toString().replace(/const VERSION = "[^"]+"/, 'const VERSION = "offline-browser-update"'));
      const type = { ".html": "text/html", ".js": "application/javascript", ".css": "text/css", ".png": "image/png", ".webmanifest": "application/manifest+json" }[path.extname(name)] || "application/octet-stream";
      res.writeHead(200, { "Content-Type": type, "Cache-Control": "no-store" });
      res.end(body);
    } catch { res.writeHead(404).end(); }
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const url = `http://127.0.0.1:${server.address().port}${prefix}`;
  let browser;
  try {
    browser = await chromium.launch({ executablePath: process.env.ROADMAP_BROWSER_PATH || undefined, headless: true });
    const context = await browser.newContext();
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto(url);
    await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
    assert.match(await page.locator("#offlineStatus").innerText(), /доступны офлайн/);
    const { defaultState } = await import("../src/state/schema.js");
    await page.evaluate((state) => localStorage.setItem("javaRoadmapV3", JSON.stringify({ ...state, evidence: { p0: "Офлайн-проверка сохранности результата" } })), defaultState);
    await context.setOffline(true);
    await page.reload();
    await page.waitForFunction(() => !document.getElementById("startup"));
    assert.match(await page.locator("#offlineStatus").innerText(), /Офлайн.*сохранены/);
    assert.equal(await page.locator(".phase").count(), 13);
    assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem("javaRoadmapV3")).evidence.p0), "Офлайн-проверка сохранности результата");
    // A second tab starts directly from the installed shell while disconnected.
    const offlineTab = await context.newPage();
    await offlineTab.goto(url + "?offline-check=1#roadmap");
    await offlineTab.waitForFunction(() => !document.getElementById("startup"));
    assert.equal(await offlineTab.locator(".phase").count(), 13);
    await offlineTab.close();
    await context.setOffline(false);
    upgraded = true;
    await page.evaluate(async () => (await navigator.serviceWorker.getRegistration()).update());
    await page.waitForFunction(async () => Boolean((await navigator.serviceWorker.getRegistration()).waiting));
    await page.locator("#offlineStatus button").waitFor();
    await page.locator("#offlineStatus button").click();
    await page.waitForFunction(async () => (await caches.keys()).some((key) => key.endsWith("-offline-browser-update")));
    await page.waitForFunction(() => !document.getElementById("startup"));
    assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem("javaRoadmapV3")).evidence.p0), "Офлайн-проверка сохранности результата");
    const cachedUrls = await page.evaluate(async () => {
      const urls = [];
      for (const name of await caches.keys()) {
        if (name.startsWith("java-roadmap-shell-"))
          urls.push(...(await (await caches.open(name)).keys()).map((request) => request.url));
      }
      return urls;
    });
    assert.ok(cachedUrls.every((value) => value.startsWith(url) && !new URL(value).search));
    assert.deepEqual(errors, []);
    console.log("PASS offline subpath, cached curriculum, persisted progress, new tab, explicit update and cache isolation");
  } finally {
    await browser?.close();
    await new Promise((resolve) => server.close(resolve));
  }
})().catch((error) => { console.error(error); process.exitCode = 1; });
