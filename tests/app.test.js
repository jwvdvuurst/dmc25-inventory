// Browser tests for index.html in Chromium and WebKit (Playwright core, pinned).
// Run from tests/: npm test   (requires locally installed Playwright browsers)
"use strict";

const { test, describe, before, after } = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const { chromium, webkit } = require("playwright-core");

const ROOT = path.resolve(__dirname, "..");
const KEY = "dmc25.inventory.v1";
const TOTAL = 489;
let server;
let baseUrl;

before(async () => {
    const html = fs.readFileSync(path.join(ROOT, "index.html"));
    server = http.createServer((req, res) => {
        if (req.url === "/" || req.url.startsWith("/?")) {
            res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
            res.end(html);
        } else {
            res.writeHead(404);
            res.end();
        }
    });
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    baseUrl = `http://127.0.0.1:${server.address().port}/`;
});
after(() => new Promise((resolve) => server.close(resolve)));

/** Open the app in a fresh context; collects errors and non-document requests. */
async function open(browser, options = {}) {
    const context = await browser.newContext({ viewport: options.viewport || { width: 390, height: 844 },
        colorScheme: options.colorScheme || "light", acceptDownloads: true, hasTouch: options.hasTouch });
    if (options.init) { await context.addInitScript(options.init.script, options.init.arg); }
    const page = await context.newPage();
    const problems = [];
    page.on("pageerror", (e) => problems.push("pageerror: " + e.message));
    page.on("console", (m) => { if (m.type() === "error") { problems.push("console: " + m.text()); } });
    page.on("request", (r) => { if (r.url() !== baseUrl && !r.url().startsWith("data:") && !r.url().startsWith("blob:")) { problems.push("request: " + r.url()); } });
    await page.goto(baseUrl);
    await page.waitForSelector("#list li");
    return { context, page, problems };
}

const stats = (page) => page.evaluate(() => ({
    owned: document.getElementById("stat-owned").textContent,
    missing: document.getElementById("stat-missing").textContent,
    percent: document.getElementById("stat-percent").textContent
}));
const stored = (page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), KEY);
const shownIds = (page) => page.$$eval("#list li input", (boxes) => boxes.map((b) => b.dataset.id));
const rowFor = (page, id) => page.locator(`#list input[data-id="${id}"]`);

async function search(page, text) {
    await page.fill("#q", text);
    await page.waitForFunction((t) => window.DMC25.state().query.text === t, text);
}

async function importFile(page, name, content) {
    await page.setInputFiles("#import-file", { name, mimeType: "application/json", buffer: Buffer.from(content) });
}

for (const engine of [chromium, webkit]) {
    describe(`${engine.name()}`, () => {
        let browser;
        before(async () => { browser = await engine.launch(); });
        after(async () => { await browser.close(); });

        test("initial empty inventory and full catalogue", async () => {
            const { context, page, problems } = await open(browser);
            assert.deepEqual(await stats(page), { owned: `0 van ${TOTAL}`, missing: `${TOTAL}`, percent: "0,0%" });
            assert.equal((await shownIds(page)).length, TOTAL);
            assert.equal(await page.title(), "Mijn DMC borduurgaren");
            assert.deepEqual(problems, []);
            await context.close();
        });

        test("mark and unmark ownership with one tap; stats and storage update", async () => {
            const { context, page, problems } = await open(browser);
            await page.locator('label.row:has(input[data-id="310"])').click();
            assert.equal(await rowFor(page, "310").isChecked(), true);
            assert.deepEqual(await stats(page), { owned: `1 van ${TOTAL}`, missing: `${TOTAL - 1}`, percent: "0,2%" });
            let record = await stored(page);
            assert.equal(record.schemaVersion, 1);
            assert.deepEqual(record.owned, { "310": true });
            assert.match(await page.textContent("#storage-status"), /Opgeslagen op dit apparaat/);
            await rowFor(page, "310").click();
            record = await stored(page);
            assert.deepEqual(record.owned, {});
            assert.equal((await stats(page)).owned, `0 van ${TOTAL}`);
            assert.deepEqual(problems, []);
            await context.close();
        });

        test("persists after reload and after reopening", async () => {
            const { context, page } = await open(browser);
            await rowFor(page, "01").check();
            await rowFor(page, "B5200").check();
            await page.reload();
            await page.waitForSelector("#list li");
            assert.equal(await rowFor(page, "01").isChecked(), true);
            await page.close();
            const second = await context.newPage();
            await second.goto(baseUrl);
            await second.waitForSelector("#list li");
            assert.equal(await rowFor(second, "B5200").isChecked(), true);
            assert.equal((await stats(second)).owned, `2 van ${TOTAL}`);
            await context.close();
        });

        test("search by number, partial number, Dutch and English names, case-insensitive", async () => {
            const { context, page } = await open(browser);
            await search(page, "310");
            assert.equal((await shownIds(page))[0], "310");
            await search(page, "DMC 310");
            assert.equal((await shownIds(page))[0], "310", "DMC prefix is ignored");
            await search(page, "dmc310");
            assert.equal((await shownIds(page))[0], "310");
            await search(page, "b5200");
            assert.deepEqual(await shownIds(page), ["B5200"]);
            await search(page, "31");
            const partial = await shownIds(page);
            assert.ok(partial.includes("310") && partial.includes("3031") && partial.includes("31"));
            assert.equal(partial[0], "31", "exact number match first");
            await search(page, "BLAUW");
            const blauw = await shownIds(page);
            assert.ok(blauw.length > 20 && blauw.includes("820"));
            await search(page, "blue");
            assert.ok((await shownIds(page)).includes("820"));
            await search(page, "donkerrood");
            assert.ok((await shownIds(page)).includes("498"));
            await search(page, "creme");
            assert.ok((await shownIds(page)).length > 0, "accent-insensitive search for crème");
            await search(page, "zzzz");
            assert.equal(await page.isVisible("#empty"), true);
            await context.close();
        });

        test("combined search, ownership filter and family filter", async () => {
            const { context, page } = await open(browser);
            await rowFor(page, "820").check();
            await search(page, "blauw");
            await page.check('input[name="owned"][value="owned"]');
            assert.deepEqual(await shownIds(page), ["820"]);
            await page.check('input[name="owned"][value="missing"]');
            assert.ok(!(await shownIds(page)).includes("820"));
            await page.check('input[name="owned"][value="all"]');
            await search(page, "");
            await page.selectOption("#family", "red");
            const red = await page.evaluate(() => {
                const ids = new Set(Array.from(document.querySelectorAll("#list input")).map((b) => b.dataset.id));
                return { ids: ids.size, allRed: JSON.parse(document.getElementById("catalogue").textContent).colours
                    .filter((c) => ids.has(c.id)).every((c) => c.colourFamily === "red") };
            });
            assert.ok(red.ids > 0 && red.allRed);
            const options = await page.$$eval("#family option", (o) => o.map((x) => x.textContent));
            assert.ok(!options.includes("Overige"), "empty family is not offered");
            await context.close();
        });

        test("all sorting modes, natural numeric order", async () => {
            const { context, page } = await open(browser);
            let ids = await shownIds(page);
            assert.deepEqual(ids.slice(0, 6), ["B5200", "Blanc", "Ecru", "01", "02", "03"]);
            const nums = ids.slice(3).map(Number);
            assert.deepEqual(nums, [...nums].sort((a, b) => a - b));
            assert.ok(ids.indexOf("35") < ids.indexOf("150") && ids.indexOf("150") < ids.indexOf("3865"));
            await page.selectOption("#sort", "num-desc");
            ids = await shownIds(page);
            assert.equal(ids[0], "3866");
            assert.equal(ids[ids.length - 1], "B5200");
            for (const [mode, field, locale] of [["nl", "nameNL", "nl"], ["en", "nameEN", "en"]]) {
                await page.selectOption("#sort", mode);
                const names = await page.evaluate((f) => {
                    const cat = new Map(JSON.parse(document.getElementById("catalogue").textContent).colours.map((c) => [c.id, c]));
                    return Array.from(document.querySelectorAll("#list input")).map((b) => cat.get(b.dataset.id)[f]);
                }, field);
                const sorted = [...names].sort((a, b) => a.localeCompare(b, locale, { sensitivity: "base" }));
                assert.deepEqual(names, sorted, mode);
            }
            await page.selectOption("#sort", "family");
            const fam = await page.evaluate(() => {
                const cat = new Map(JSON.parse(document.getElementById("catalogue").textContent).colours.map((c) => [c.id, c]));
                return Array.from(document.querySelectorAll("#list input")).map((b) => cat.get(b.dataset.id).colourFamily);
            });
            const order = ["white-cream", "grey-black", "red", "pink", "orange", "yellow", "green", "blue", "purple", "brown", "other"];
            const idx = fam.map((f) => order.indexOf(f));
            assert.deepEqual(idx, [...idx].sort((a, b) => a - b));
            await context.close();
        });

        test("export downloads a valid backup file", async () => {
            const { context, page } = await open(browser);
            await rowFor(page, "310").check();
            const [download] = await Promise.all([page.waitForEvent("download"), page.click("#export-download")]);
            assert.match(download.suggestedFilename(), /^dmc25-inventaris-\d{4}-\d{2}-\d{2}\.json$/);
            const file = await download.path();
            const data = JSON.parse(fs.readFileSync(file, "utf-8"));
            assert.equal(data.app, "dmc25-inventory");
            assert.equal(data.schemaVersion, 1);
            assert.deepEqual(data.owned, { "310": true });
            await context.close();
        });

        test("export uses the share sheet when files can be shared", async () => {
            const init = { script: () => {
                window.__shared = null;
                navigator.canShare = () => true;
                navigator.share = (data) => { window.__shared = { name: data.files[0].name, type: data.files[0].type }; return Promise.resolve(); };
            } };
            const { context, page } = await open(browser, { init });
            await page.click("#export");
            await page.waitForFunction(() => window.__shared !== null);
            const shared = await page.evaluate(() => window.__shared);
            assert.match(shared.name, /^dmc25-inventaris-.*\.json$/);
            assert.equal(shared.type, "application/json");
            await context.close();
        });

        test("import merge and replace with summary and confirmation", async () => {
            const { context, page } = await open(browser);
            await rowFor(page, "310").check();
            await rowFor(page, "01").check();
            const backup = JSON.stringify({ app: "dmc25-inventory", schemaVersion: 1, owned: { "310": true, "B5200": true, "9999": true } });
            await importFile(page, "b.json", backup);
            await page.waitForSelector("#import-review:not([hidden])");
            const summary = await page.textContent("#import-summary");
            assert.match(summary, /9999/);
            assert.match(summary, /niet in de catalogus/);
            page.once("dialog", (d) => d.accept());
            await page.click("#import-merge");
            assert.deepEqual(Object.keys((await stored(page)).owned).sort(), ["01", "310", "9999", "B5200"]);
            assert.equal((await stats(page)).owned, `3 van ${TOTAL}`, "unknown id not counted");
            await importFile(page, "b.json", JSON.stringify({ schemaVersion: 1, owned: { "02": true } }));
            await page.waitForSelector("#import-review:not([hidden])");
            page.once("dialog", (d) => d.dismiss());
            await page.click("#import-replace");
            assert.equal(Object.keys((await stored(page)).owned).length, 4, "dismissed replace changes nothing");
            page.once("dialog", (d) => d.accept());
            await page.click("#import-replace");
            assert.deepEqual((await stored(page)).owned, { "02": true });
            await context.close();
        });

        test("invalid imports are rejected without changing the inventory", async () => {
            const { context, page, problems } = await open(browser);
            await rowFor(page, "310").check();
            const before = JSON.stringify(await stored(page));
            const cases = [
                ["not json", /geen geldige JSON/],
                [JSON.stringify({ schemaVersion: 99, owned: {} }), /nieuwere versie/],
                [JSON.stringify({ owned: { "310": true } }), /schemaversie/],
                [JSON.stringify({ schemaVersion: 1, owned: { "310": "yes" } }), /Ongeldige kleurnummers of waarden: 310/],
                [JSON.stringify([310, ["321"], { a: 1 }, null]), /Geen geldig inventarisbestand/],
                ["[".repeat(20000) + "]".repeat(20000), /geen geldige JSON|kon niet worden verwerkt|Geen geldig/],
                [JSON.stringify({ schemaVersion: 1, owned: { "\u202Eabc": true } }), /Ongeldige kleurnummers of waarden: abc/],
                [JSON.stringify({ schemaVersion: 1, owned: { "<img src=x onerror=alert(1)>": true } }), /Ongeldige kleurnummers/],
                [JSON.stringify({ schemaVersion: 1, owned: [1, 2] }), /owned/],
                [JSON.stringify({ app: "other", schemaVersion: 1, owned: {} }), /geen back-up van deze app/],
                ["x".repeat(600 * 1024), /te groot/]
            ];
            for (const [content, message] of cases) {
                await importFile(page, "bad.json", content);
                await page.waitForSelector('[data-banner="import"]');
                const text = await page.textContent('[data-banner="import"]');
                assert.match(text, message);
                assert.doesNotMatch(text, /[\u202A-\u202E\u2066-\u2069]|Maximum call stack|RangeError/, "no engine text or bidi controls echoed");
                assert.equal(await page.isHidden("#import-review"), true);
            }
            assert.equal(JSON.stringify(await stored(page)), before);
            assert.equal(await page.locator("img").count(), 0, "no injected markup");
            assert.deepEqual(problems, []);
            await context.close();
        });

        test("damaged data is quarantined once and stays recoverable from Beheer", async () => {
            const init = { script: (k) => { if (!localStorage.getItem("seed-done")) { localStorage.setItem(k, "{broken"); } }, arg: KEY };
            const { context, page } = await open(browser, { init });
            await page.reload();
            await page.waitForSelector("#list li");
            const copies = await page.evaluate((k) => Object.keys(localStorage).filter((x) => x.startsWith(k + ".beschadigd.")).length, KEY);
            assert.equal(copies, 1, "one copy per distinct damaged value");
            assert.equal(await page.isVisible("#recovery"), true);
            const [download] = await Promise.all([page.waitForEvent("download"), page.click("#recovery-download")]);
            assert.match(fs.readFileSync(await download.path(), "utf-8"), /\{broken/);
            await page.evaluate(() => localStorage.setItem("seed-done", "1"));
            page.once("dialog", (d) => d.accept());
            await page.click("#recovery-delete");
            assert.equal(await page.isHidden("#recovery"), true);
            await context.close();
        });

        test("ids without a leading zero are recognised; unknown ids are not counted as owned", async () => {
            const { context, page } = await open(browser);
            await importFile(page, "b.json", JSON.stringify({ schemaVersion: 1, owned: { "1": true, "310": true, "9999": true } }));
            await page.waitForSelector("#import-review:not([hidden])");
            assert.match(await page.textContent("#import-summary-title"), /bevat 2 kleur/);
            page.once("dialog", (d) => d.accept());
            await page.click("#import-replace");
            assert.equal(await rowFor(page, "01").isChecked(), true);
            await context.close();
        });

        test("replace always asks for confirmation", async () => {
            const { context, page } = await open(browser);
            await importFile(page, "b.json", JSON.stringify({ schemaVersion: 1, owned: { "310": true } }));
            await page.waitForSelector("#import-review:not([hidden])");
            let asked = false;
            page.once("dialog", (d) => { asked = true; d.dismiss(); });
            await page.click("#import-replace");
            assert.equal(asked, true);
            assert.equal(await rowFor(page, "310").isChecked(), false);
            await context.close();
        });

        test("corrupted storage is quarantined, never silently overwritten", async () => {
            const init = { script: (k) => { if (!sessionStorage.getItem("seeded")) { localStorage.setItem(k, "{broken"); sessionStorage.setItem("seeded", "1"); } }, arg: KEY };
            const { context, page } = await open(browser, { init });
            assert.match(await page.textContent('[data-banner="stored"]'), /beschadigd/);
            const copies = await page.evaluate((k) => Object.keys(localStorage).filter((x) => x.startsWith(k + ".beschadigd.")).map((x) => localStorage.getItem(x)), KEY);
            assert.deepEqual(copies, ["{broken"]);
            await rowFor(page, "310").check();
            assert.deepEqual((await stored(page)).owned, { "310": true });
            await context.close();
        });

        test("unavailable storage is reported and the app still works in memory", async () => {
            const init = { script: () => {
                Object.defineProperty(window, "localStorage", { get() { throw new DOMException("blocked", "SecurityError"); } });
            } };
            const { context, page, problems } = await open(browser, { init });
            assert.match(await page.textContent("#storage-status"), /opslaan is niet mogelijk/i);
            await rowFor(page, "310").check();
            assert.equal((await stats(page)).owned, `1 van ${TOTAL}`);
            assert.match(await page.textContent('[data-banner="save"]'), /niet mogelijk/);
            assert.deepEqual(problems, []);
            await context.close();
        });

        test("failed save is reported, not claimed as saved", async () => {
            const { context, page } = await open(browser);
            await page.evaluate(() => {
                Storage.prototype.setItem = function () { throw new DOMException("full", "QuotaExceededError"); };
            });
            await rowFor(page, "310").check();
            assert.match(await page.textContent("#storage-status"), /Opslaan is mislukt/);
            assert.equal(await page.getAttribute('[data-banner="save"]', "role"), "alert");
            await context.close();
        });

        test("schema migration from an older format and protection of newer data", async () => {
            const legacy = { script: (k) => { if (!sessionStorage.getItem("seeded")) { localStorage.setItem(k, JSON.stringify(["310", "01"])); sessionStorage.setItem("seeded", "1"); } }, arg: KEY };
            let { context, page } = await open(browser, { init: legacy });
            assert.equal((await stats(page)).owned, `2 van ${TOTAL}`);
            await rowFor(page, "02").check();
            assert.equal((await stored(page)).schemaVersion, 1);
            await context.close();

            const newer = { script: (k) => { localStorage.setItem(k, JSON.stringify({ schemaVersion: 2, owned: { "310": true }, extra: 1 })); }, arg: KEY };
            ({ context, page } = await open(browser, { init: newer }));
            assert.match(await page.textContent('[data-banner="stored"]'), /nieuwere versie/);
            await rowFor(page, "01").check();
            assert.equal((await stored(page)).schemaVersion, 2, "newer data untouched");
            await context.close();
        });

        test("A1: newer or damaged data written elsewhere is never overwritten by a save", async () => {
            const { context, page } = await open(browser);
            await rowFor(page, "01").check();
            // Written by this page itself, so no storage event: the next save must still notice it.
            await page.evaluate((k) => localStorage.setItem(k, JSON.stringify({ schemaVersion: 2, owned: { "999": true } })), KEY);
            await rowFor(page, "310").check();
            assert.equal((await stored(page)).schemaVersion, 2, "newer data untouched");
            assert.match(await page.textContent('[data-banner="stored"]'), /nieuwere versie/);
            await context.close();

            const second = await open(browser);
            await rowFor(second.page, "01").check();
            await second.page.evaluate((k) => localStorage.setItem(k, "{damaged"), KEY);
            await rowFor(second.page, "310").check();
            const copies = await second.page.evaluate((k) => Object.keys(localStorage).filter((x) => x.startsWith(k + ".beschadigd.")).map((x) => localStorage.getItem(x)), KEY);
            assert.deepEqual(copies, ["{damaged"], "damaged data copied aside before the save");
            assert.deepEqual(Object.keys((await stored(second.page)).owned).sort(), ["01", "310"], "continues from the last good inventory");
            await second.context.close();
        });

        test("A1: a newer version in another tab stops this tab from saving", async () => {
            const { context, page } = await open(browser);
            const other = await context.newPage();
            await other.goto(baseUrl);
            await other.waitForSelector("#list li");
            await other.evaluate((k) => localStorage.setItem(k, JSON.stringify({ schemaVersion: 2, owned: { "999": true } })), KEY);
            await page.waitForSelector('[data-banner="stored"]');
            await rowFor(page, "310").check();
            assert.equal((await stored(page)).schemaVersion, 2);
            await context.close();
        });

        test("A2: an import is applied to the inventory as it is at that moment", async () => {
            const { context, page } = await open(browser);
            await rowFor(page, "01").check();
            await importFile(page, "backup.json", JSON.stringify({ schemaVersion: 1, owned: { "310": true } }));
            await page.waitForSelector("#import-review:not([hidden])");
            // Changes after the file was chosen: one here, one in another tab.
            await rowFor(page, "02").check();
            const other = await context.newPage();
            await other.goto(baseUrl);
            await other.waitForSelector("#list li");
            await rowFor(other, "03").check();
            await page.waitForFunction(() => document.querySelector('#list input[data-id="03"]').checked);
            page.once("dialog", (d) => { assert.match(d.message(), /voegt 1 kleur/); d.accept(); });
            await page.click("#import-merge");
            assert.deepEqual(Object.keys((await stored(page)).owned).sort(), ["01", "02", "03", "310"]);
            await context.close();
        });

        test("A2: the replace question counts what will really be removed", async () => {
            const { context, page } = await open(browser);
            await rowFor(page, "01").check();
            await importFile(page, "backup.json", JSON.stringify({ schemaVersion: 1, owned: { "310": true } }));
            await page.waitForSelector("#import-review:not([hidden])");
            await rowFor(page, "02").check();
            page.once("dialog", (d) => { assert.match(d.message(), /verwijdert 2 kleur/); d.accept(); });
            await page.click("#import-replace");
            assert.deepEqual((await stored(page)).owned, { "310": true });
            await context.close();
        });

        test("A3/A4: changes from two tabs are combined and unsaved changes survive", async () => {
            const { context, page } = await open(browser);
            const other = await context.newPage();
            await other.goto(baseUrl);
            await other.waitForSelector("#list li");
            // A change this page never hears about (written by itself, no storage event).
            await page.evaluate((k) => localStorage.setItem(k, JSON.stringify({ schemaVersion: 1, updatedAt: null, owned: { "05": true } })), KEY);
            await rowFor(page, "310").check();
            assert.deepEqual(Object.keys((await stored(page)).owned).sort(), ["05", "310"], "no whole-record overwrite");

            // Saving fails in this page only; a change in the other tab must not wipe the unsaved tick.
            await page.evaluate(() => { window.__setItem = Storage.prototype.setItem; Storage.prototype.setItem = function () { throw new DOMException("full", "QuotaExceededError"); }; });
            await rowFor(page, "02").check();
            assert.match(await page.textContent("#storage-status"), /Opslaan is mislukt/);
            await rowFor(other, "03").check();
            await page.waitForFunction(() => document.querySelector('#list input[data-id="03"]').checked);
            assert.equal(await rowFor(page, "02").isChecked(), true, "unsaved change kept");
            await page.evaluate(() => { Storage.prototype.setItem = window.__setItem; });
            await rowFor(page, "04").check();
            assert.deepEqual(Object.keys((await stored(page)).owned).sort(), ["02", "03", "04", "05", "310"]);
            await context.close();
        });

        test("A5: one invalid stored entry does not empty the inventory", async () => {
            const init = { script: (k) => { if (!sessionStorage.getItem("seeded")) { localStorage.setItem(k, JSON.stringify({ schemaVersion: 1, updatedAt: null, owned: { "310": true, "01": "yes", "bad!": true } })); sessionStorage.setItem("seeded", "1"); } }, arg: KEY };
            const { context, page } = await open(browser, { init });
            assert.equal((await stats(page)).owned, `1 van ${TOTAL}`);
            assert.match(await page.textContent('[data-banner="stored"]'), /2 ongeldige regel/);
            await rowFor(page, "02").check();
            assert.deepEqual(Object.keys((await stored(page)).owned).sort(), ["02", "310"]);
            const copies = await page.evaluate((k) => Object.keys(localStorage).filter((x) => x.startsWith(k + ".beschadigd.")).length, KEY);
            assert.equal(copies, 1);
            await context.close();
        });

        test("A6: newer data can be set aside; export warns while it is protected", async () => {
            const init = { script: (k) => { if (!sessionStorage.getItem("seeded")) { localStorage.setItem(k, JSON.stringify({ schemaVersion: 2, owned: { "310": true } })); sessionStorage.setItem("seeded", "1"); } }, arg: KEY };
            const { context, page } = await open(browser, { init });
            page.once("dialog", (d) => { assert.match(d.message(), /níet in deze back-up/); d.dismiss(); });
            await page.click("#export");
            assert.equal(await page.locator('[data-banner="export"]').count(), 0, "no backup made after cancelling");
            page.once("dialog", (d) => d.accept());
            await page.click('[data-banner="stored"] button:has-text("Zet deze gegevens apart")');
            await page.waitForFunction(() => window.DMC25.state().writable);
            await rowFor(page, "01").check();
            assert.deepEqual(await stored(page).then((r) => [r.schemaVersion, r.owned]), [1, { "01": true }]);
            const copies = await page.evaluate((k) => Object.keys(localStorage).filter((x) => x.startsWith(k + ".beschadigd.")).map((x) => JSON.parse(localStorage.getItem(x)).schemaVersion), KEY);
            assert.deepEqual(copies, [2], "newer data kept as a copy");
            await context.close();
        });

        test("R1: once damaged data is copied aside, saving is enabled again", async () => {
            const init = { script: (k) => {
                if (!sessionStorage.getItem("seeded")) { localStorage.setItem(k, "{broken"); sessionStorage.setItem("seeded", "1"); }
                const original = Storage.prototype.setItem;
                Storage.prototype.setItem = function (key, value) {
                    if (key.indexOf(".beschadigd.") > 0 && !window.__allowCopy) { throw new DOMException("full", "QuotaExceededError"); }
                    return original.call(this, key, value);
                };
            }, arg: KEY };
            const { context, page } = await open(browser, { init });
            assert.equal(await page.evaluate(() => window.DMC25.state().lock), "damaged");
            await page.evaluate(() => { window.__allowCopy = true; });
            await rowFor(page, "321").check();
            assert.deepEqual((await stored(page)).owned, { "321": true });
            assert.deepEqual(await page.evaluate(() => [window.DMC25.state().lock, window.DMC25.state().writable]), [null, true]);
            assert.match(await page.textContent("#storage-status"), /Opgeslagen op dit apparaat/);
            await context.close();
        });

        test("R2: replace and reset name stored numbers outside the catalogue", async () => {
            const seed = { script: (k) => { if (!sessionStorage.getItem("seeded")) { localStorage.setItem(k, JSON.stringify({ schemaVersion: 1, updatedAt: null, owned: { "9999": true, "48": true } })); sessionStorage.setItem("seeded", "1"); } }, arg: KEY };
            const { context, page } = await open(browser, { init: seed });
            await importFile(page, "backup.json", JSON.stringify({ schemaVersion: 1, owned: { "310": true } }));
            await page.waitForSelector("#import-review:not([hidden])");
            assert.match(await page.textContent("#import-summary"), /plus 2 bewaard\(e\) kleurnummer/);
            page.once("dialog", (d) => { assert.match(d.message(), /plus 2 bewaard\(e\) kleurnummer/); d.dismiss(); });
            await page.click("#import-replace");
            assert.deepEqual(Object.keys((await stored(page)).owned).sort(), ["48", "9999"], "nothing changed after cancel");
            page.once("dialog", (d) => { assert.match(d.message(), /0 kleur\(en\) plus 2 bewaard\(e\) kleurnummer/); d.dismiss(); });
            await page.click("#reset");
            await context.close();
        });

        test("R3: an outdated damage notice disappears when another tab repairs the data", async () => {
            const { context, page } = await open(browser);
            const other = await context.newPage();
            await other.goto(baseUrl);
            await other.waitForSelector("#list li");
            await other.evaluate((k) => localStorage.setItem(k, "{broken"), KEY);
            await page.waitForSelector('[data-banner="stored"]');
            await rowFor(other, "310").check();
            await page.waitForFunction(() => document.querySelector('#list input[data-id="310"]').checked);
            assert.equal(await page.locator('[data-banner="stored"]').count(), 0);
            await context.close();
        });

        test("R4/R5: setting newer data aside keeps this tab's inventory and only replaces what was copied", async () => {
            const { context, page } = await open(browser);
            await rowFor(page, "310").check();
            const other = await context.newPage();
            await other.goto(baseUrl);
            await other.waitForSelector("#list li");
            await other.evaluate((k) => localStorage.setItem(k, JSON.stringify({ schemaVersion: 2, owned: { "999": true } })), KEY);
            await page.waitForSelector('[data-banner="stored"] button:has-text("Zet deze gegevens apart")');
            // Another newer value arrives without this tab noticing: set-aside must not remove it uncopied.
            await page.evaluate((k) => localStorage.setItem(k, JSON.stringify({ schemaVersion: 3, owned: {} })), KEY);
            page.once("dialog", (d) => d.accept());
            await page.click('[data-banner="stored"] button:has-text("Zet deze gegevens apart")');
            assert.equal((await stored(page)).schemaVersion, 3, "unseen value untouched");
            await page.waitForSelector('[data-banner="stored"] button:has-text("Zet deze gegevens apart")');
            page.once("dialog", (d) => { assert.match(d.message(), /1 kleur/); d.accept(); });
            await page.click('[data-banner="stored"] button:has-text("Zet deze gegevens apart")');
            await rowFor(page, "01").check();
            assert.deepEqual(Object.keys((await stored(page)).owned).sort(), ["01", "310"], "continued from this tab's inventory");
            await context.close();
        });

        test("catalogue update keeps unknown owned identifiers", async () => {
            const init = { script: (k) => { if (!sessionStorage.getItem("seeded")) { localStorage.setItem(k, JSON.stringify({ schemaVersion: 1, updatedAt: null, owned: { "310": true, "9999": true } })); sessionStorage.setItem("seeded", "1"); } }, arg: KEY };
            const { context, page } = await open(browser, { init });
            assert.equal((await stats(page)).owned, `1 van ${TOTAL}`);
            assert.match(await page.textContent("#stat-total"), /blijven bewaard/);
            await rowFor(page, "01").check();
            assert.deepEqual(Object.keys((await stored(page)).owned).sort(), ["01", "310", "9999"]);
            await context.close();
        });

        test("reset requires confirmation", async () => {
            const { context, page } = await open(browser);
            await rowFor(page, "310").check();
            page.once("dialog", (d) => { assert.match(d.message(), /back-up/); d.dismiss(); });
            await page.click("#reset");
            assert.deepEqual((await stored(page)).owned, { "310": true });
            page.once("dialog", (d) => d.accept());
            await page.click("#reset");
            assert.deepEqual((await stored(page)).owned, {});
            await context.close();
        });

        test("shopping list copies the filtered missing colours", async () => {
            const { context, page } = await open(browser);
            await search(page, "donkerrood");
            await page.click("#copy-missing");
            // Headless clipboard access varies; either the clipboard or the visible fallback must hold the list.
            await page.waitForFunction(() => document.querySelector('[data-banner="copy"]') || !document.getElementById("copy-fallback").hidden);
            const fallbackShown = await page.isVisible("#copy-fallback");
            if (fallbackShown) {
                assert.match(await page.inputValue("#copy-text"), /DMC 498 – Donkerrood/);
            } else {
                assert.match(await page.textContent('[data-banner="copy"]'), /gekopieerd/);
            }
            await context.close();
        });

        for (const viewport of [{ width: 320, height: 568 }, { width: 375, height: 667 }, { width: 390, height: 844 },
            { width: 430, height: 932 }, { width: 844, height: 390 }, { width: 1280, height: 800 }]) {
            test(`layout at ${viewport.width}x${viewport.height}: no horizontal scroll, 44px targets, 16px input`, async () => {
                const { context, page } = await open(browser, { viewport });
                const m = await page.evaluate(() => {
                    const rect = (el) => el.getBoundingClientRect();
                    const targets = [...document.querySelectorAll("button, select, a, .segmented span, label.row, input[type=search], input[type=file]")]
                        .filter((el) => el.offsetParent !== null && !el.closest("[hidden]"))
                        .map((el) => ({ id: el.id || el.className || el.textContent.trim().slice(0, 20), h: rect(el).height, w: rect(el).width }));
                    return { scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth,
                             small: targets.filter((t) => t.h < 44 || t.w < 44),
                             font: parseFloat(getComputedStyle(document.getElementById("q")).fontSize) };
                });
                assert.ok(m.scroll <= m.client, `horizontal overflow ${m.scroll} > ${m.client}`);
                assert.deepEqual(m.small, []);
                assert.ok(m.font >= 16);
                await context.close();
            });
        }

        for (const colorScheme of ["light", "dark"]) {
            test(`contrast in ${colorScheme} mode meets WCAG AA`, async () => {
                const { context, page } = await open(browser, { colorScheme });
                const ratios = await page.evaluate(() => {
                    const rgb = (s) => s.match(/\d+(\.\d+)?/g).slice(0, 3).map(Number);
                    const lum = (c) => { const [r, g, b] = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
                    const ratio = (a, b) => { const [x, y] = [lum(rgb(a)), lum(rgb(b))].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
                    const css = getComputedStyle(document.documentElement);
                    const v = (n) => { const d = document.createElement("div"); d.style.color = css.getPropertyValue(n); document.body.append(d); const c = getComputedStyle(d).color; d.remove(); return c; };
                    return {
                        text: ratio(v("--text"), v("--bg")), muted: ratio(v("--muted"), v("--bg")),
                        mutedSurface: ratio(v("--muted"), v("--surface")), accent: ratio(v("--accent-text"), v("--accent")),
                        link: ratio(v("--accent"), v("--surface")), error: ratio(v("--error-line"), v("--error-bg")),
                        bodyBg: getComputedStyle(document.body).backgroundColor
                    };
                });
                for (const [name, value] of Object.entries(ratios)) {
                    if (name !== "bodyBg") { assert.ok(value >= 4.5, `${name} contrast ${value.toFixed(2)}`); }
                }
                if (colorScheme === "dark") { assert.equal(ratios.bodyBg, "rgb(27, 26, 25)"); }
                await context.close();
            });
        }

        test("keyboard operation and accessible names", async () => {
            const { context, page } = await open(browser);
            await page.focus("#q");
            await page.keyboard.type("310");
            await page.waitForFunction(() => window.DMC25.state().query.text === "310");
            const names = await page.evaluate(() => {
                const box = document.querySelector('#list input[data-id="310"]');
                return { label: box.closest("label").textContent.replace(/\s+/g, " ").trim(),
                         en: box.closest("label").querySelector(".en").lang, swatchHidden: box.closest("label").querySelector(".swatch").getAttribute("aria-hidden") };
            });
            assert.match(names.label, /^DMC 310 Zwart Black$/);
            assert.equal(names.en, "en");
            assert.equal(names.swatchHidden, "true");
            await page.focus('#list input[data-id="310"]');
            await page.keyboard.press("Space");
            assert.equal(await rowFor(page, "310").isChecked(), true);
            const labelled = await page.evaluate(() => ["q", "family", "sort", "import-file"].every((id) => document.querySelector(`label[for="${id}"]`) || document.getElementById(id).closest("label")));
            assert.ok(labelled);
            await context.close();
        });

        test("search responds quickly over the full catalogue", async () => {
            const { context, page } = await open(browser);
            const ms = await page.evaluate(() => {
                const s = window.DMC25.state();
                const t0 = performance.now();
                for (let i = 0; i < 50; i += 1) { window.DMC25.Query.run(s.catalogue.colours, s.inventory.owned, { text: "blauw", owned: "all", family: "", sort: "nl" }); }
                return (performance.now() - t0) / 50;
            });
            assert.ok(ms < 20, `search took ${ms.toFixed(2)} ms`);
            await context.close();
        });

        test("touch tap toggles a row on a touch-enabled viewport", async () => {
            const { context, page } = await open(browser, { hasTouch: true });
            await page.locator('label.row:has(input[data-id="Ecru"])').tap();
            assert.equal(await rowFor(page, "Ecru").isChecked(), true);
            await context.close();
        });
    });
}
