// Exercise the real mobile App and Android bridge integration with a mocked native shell.
// No upstream requests are made and no real clipboard is changed.
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";
import { chromium } from "playwright-core";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const output = join(root, "test-results", "mobile-layout", new Date().toISOString().replace(/[:.]/g, "-"));
const userAgent = "Mozilla/5.0 (Linux; Android 15; V2410A Build/AP2A.240905.003) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";
const viewports = [{ width: 320, height: 694 }, { width: 360, height: 800 }, { width: 390, height: 844 }, { width: 430, height: 932 }, { width: 844, height: 390 }];
const tabs = ["首页", "搜索", "分类", "我的"];
const report = {
  environment: { browser: "Chromium with Android UA, touch and mobile viewport", transport: "real App; Tauri IPC and Android bridge mocked; no upstream traffic", limitation: "Browser checks do not replace native device verification", userAgent },
  cases: [], nativeCalls: [], ipc: {}, external: [], pageErrors: [],
};
await mkdir(output, { recursive: true });
let vite, browser, page;

function coverSvg(index) {
  const palettes = [["#ff9966", "#355c7d", "#6c5b7b"], ["#42e695", "#0f4037", "#176b68"], ["#f6d365", "#7b3f61", "#301934"], ["#8fd3f4", "#3b5998", "#101a44"], ["#f78ca0", "#7c3aed", "#1f1147"], ["#c2e59c", "#267365", "#0b2a2b"]];
  const [a, b, c] = palettes[index % palettes.length];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="640" viewBox="0 0 480 640"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${a}"/><stop offset=".58" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient><radialGradient id="r"><stop stop-color="#fff" stop-opacity=".52"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs><rect width="480" height="640" fill="url(#g)"/><circle cx="${index % 2 ? 360 : 110}" cy="180" r="190" fill="url(#r)"/><path d="M0 480 Q120 380 230 470 T480 420 V640 H0Z" fill="#000" fill-opacity=".22"/><g fill="none" stroke="#fff" stroke-opacity=".25"><circle cx="240" cy="270" r="116"/><circle cx="240" cy="270" r="152"/></g><text x="240" y="315" text-anchor="middle" font-family="Segoe UI, sans-serif" font-weight="800" font-size="118" fill="#fff" fill-opacity=".88">${String(index + 1).padStart(2, "0")}</text></svg>`;
}

try {
  vite = await createServer({ root, logLevel: "error", server: { host: "127.0.0.1", port: 0, strictPort: false } });
  await vite.listen();
  const origin = vite.resolvedUrls.local[0];
  const browserExecutable = [
    process.env.BROWSER_EXECUTABLE,
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
  ].find((candidate) => candidate && existsSync(candidate));
  browser = await chromium.launch({ headless: true, executablePath: browserExecutable });
  const context = await browser.newContext({ userAgent, isMobile: true, hasTouch: true, viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: "zh-CN" });
  await context.addInitScript(() => {
    const fixture = { calls: [], unexpected: [], nativeCalls: [], backChannel: null, nextCallback: 1, failFeed: localStorage.getItem("hg_fixture_fail_feed") === "1" };
    const native = {
      copyText(text) { fixture.nativeCalls.push({ method: "copyText", value: text }); return true; },
      setOrientation(value) { fixture.nativeCalls.push({ method: "setOrientation", value }); },
      setImmersive(value) { fixture.nativeCalls.push({ method: "setImmersive", value }); },
      setSystemBarsLight(value) { fixture.nativeCalls.push({ method: "setSystemBarsLight", value }); },
      setKeepScreenOn(value) { fixture.nativeCalls.push({ method: "setKeepScreenOn", value }); },
    };
    const titles = ["星光下的重逢", "小巷里的春天", "山海之间", "今日宜出发", "云端来信", "微风经过的夏天", "老街新事", "追光的人"];
    const cards = titles.map((title, i) => ({
      id: 101 + i, title, cover: `https://fixture.invalid/cover/${i}.jpg`, tags: ["都市", "治愈", "剧情"], score: 9.6 - i * 0.1,
      episode_count: 12 + i * 6, total_episodes: 24 + i * 6, duration: "02:30", hot: 128000 - i * 9700, like_count: 9200 - i * 430,
      collect_count: 820 - i * 30, comment_count: 160 - i * 8, is_finished: i % 3 === 0 ? 1 : 0, is_original: 1, author: { id: 1, name: "光影工作室" },
    }));
    const pageOf = (items) => ({ items, pagination: { page: 1, pages: 1, size: 20, total: items.length } });
    const detail = (id) => ({ ...(cards.find((c) => c.id === id) || cards[0]), description: "在平凡的日子里，遇见不平凡的光。", episodes: Array.from({ length: 12 }, (_, i) => ({ ep_num: i + 1, title: `第${i + 1}集`, duration: 150, status: 1 })), counts: { collect: 820, comment: 160, hot: 128000, like: 9200 }, author: { id: 1, name: "光影工作室", is_following: false } });
    const status = { enabled: false, path: null, error: null };
    Object.assign(window, {
      mobileLayoutFixture: fixture,
      HGhubAndroid: native,
      __TAURI_INTERNALS__: {
        transformCallback(callback, once = false) {
          const id = fixture.nextCallback++;
          const key = `_hg_cb_${id}`;
          window[key] = (payload) => { if (once) delete window[key]; return callback(payload); };
          return id;
        },
        unregisterCallback() {},
        async invoke(cmd, args = {}) {
          if (cmd === "plugin:app|register_listener" || cmd === "plugin:app|registerListener") { fixture.backChannel = args.handler; return fixture.nextCallback++; }
          if (cmd === "plugin:app|remove_listener" || cmd === "plugin:app|unlisten") return null;
          fixture.calls.push({ cmd, args: Object.keys(args) });
          if (cmd === "app_boot") return { user: null, logged_in: false, base: "https://fixture.invalid", strict_security: true };
          if (cmd === "line_state") return { base: "https://fixture.invalid", default: "https://fixture.invalid", fixed: [] };
          if (cmd === "api_feed" && fixture.failFeed) return Promise.reject("模拟离线：用于验证首页失败态的外观");
          if (cmd === "api_feed" || cmd === "api_category" || cmd === "api_search" || cmd === "api_search_hot") return pageOf(cards);
          if (cmd === "api_posts") return pageOf(cards.slice(0, 4).map((c) => ({ ...c, desc: c.title, counts: { like: c.like_count, comment: c.comment_count, collect: c.collect_count } })));
          if (cmd === "api_video") return detail(Number(args.id));
          if (cmd === "api_post") return { ...cards[0], content: "<p>生活总会在不经意间，给你一束光。</p>", counts: { like: 920, comment: 42, collect: 80 } };
          if (cmd === "api_play") return new Promise(() => {}); // Keep the poster visible; native playback is verified on-device.
          if (cmd === "api_comments" || cmd === "api_post_comments") return { ep: 1, items: [], pagination: { page: 1, pages: 1, size: 20, total: 0 } };
          if (cmd === "api_rank") return { type: args.kind, items: [] };
          if (cmd === "api_logout") return { ok: true };
          if (cmd === "check_update") return { current: "1.2.8", latest: "1.2.8", has_update: false, url: "https://github.com/Minireel/HGhub/releases" };
          if (cmd === "security_set") return !!args.strict;
          if (cmd === "net_diag") return {};
          if (cmd === "playback_log_status" || cmd === "playback_log_set") return status;
          if (cmd === "playback_log_read") return "";
          if (["debug_log", "playback_log_write", "set_orientation", "line_set", "line_mirrors", "line_probe", "cache_clear", "open_url"].includes(cmd)) return null;
          fixture.unexpected.push({ cmd, args: Object.keys(args) });
          return Promise.reject(new Error(`Unexpected mocked IPC: ${cmd}`));
        },
      },
    });
    fixture.fireBack = () => fixture.backChannel?.onmessage?.(null);
  });
  page = await context.newPage();
  page.on("pageerror", (error) => report.pageErrors.push(error.message));
  await page.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (url.origin === new URL(origin).origin) return route.continue();
    if (url.hostname === "hg.localhost" && url.pathname === "/img") {
      const inner = url.searchParams.get("u") || "";
      const index = Number(/(\d+)\.jpg/.exec(inner)?.[1] || 0);
      return route.fulfill({ status: 200, contentType: "image/svg+xml", body: coverSvg(index) });
    }
    report.external.push(url.href);
    return route.abort();
  });
  await page.goto(origin, { waitUntil: "domcontentloaded" });
  let nav = page.getByRole("navigation", { name: "主导航" });
  await nav.waitFor({ state: "visible" });
  await page.waitForSelector(".hg-tabbar .hg-drop");
  await page.waitForTimeout(850);
  assert(await page.locator(".plat-android").count() > 0, "Android user agent must select the mobile shell");
  assert.equal(await page.locator(".win-titlebar").count(), 0, "Mobile shell must not render desktop window chrome");
  assert.equal(await nav.getByRole("button").count(), 4, "Bottom navigation must expose four tabs");

  for (const viewport of viewports) {
    const result = { viewport, tabs: [] };
    report.cases.push(result);
    await page.setViewportSize(viewport);
    for (const [index, name] of tabs.entries()) {
      await nav.getByRole("button", { name, exact: true }).click();
      await page.waitForFunction((label) => document.querySelector('.hg-tabbar button[aria-current="page"]')?.textContent === label, name);
      await page.locator(".hg-tabbar .hg-drop").evaluate(async (el) => {
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        await Promise.all(el.getAnimations().map((animation) => animation.finished));
      });
      await page.waitForTimeout(180);
      const geometry = await nav.evaluate((el) => {
        const rect = (node) => { const r = node.getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, height: r.height, center: r.left + r.width / 2 }; };
        const buttons = [...el.querySelectorAll("button")].map(rect);
        const bar = rect(el.querySelector(".hg-glass"));
        return { drop: rect(el.querySelector(".hg-drop")), button: rect(el.querySelector('button[aria-current="page"]')), bar, buttons, innerHeight: window.innerHeight, paddingBottom: parseFloat(getComputedStyle(el).paddingBottom) };
      });
      const centerDelta = Math.abs(geometry.drop.center - geometry.button.center);
      const screenshot = `${viewport.width}x${viewport.height}-tab-${index}.png`;
      const fullScreenshot = `${viewport.width}x${viewport.height}-${index}-${name}.png`;
      await nav.screenshot({ path: join(output, screenshot) });
      await page.screenshot({ path: join(output, fullScreenshot) });
      result.tabs.push({ name, centerDelta, geometry, screenshot, fullScreenshot });
      assert(centerDelta < 1.2, `${viewport.width}px ${name}: active indicator is ${centerDelta.toFixed(2)}px off center`);
      assert(geometry.drop.left >= geometry.bar.left - 0.1 && geometry.drop.right <= geometry.bar.right + 0.1, "Active indicator must stay inside the glass bar");
      assert(geometry.drop.top >= geometry.bar.top && geometry.drop.bottom <= geometry.bar.bottom, "Active indicator height must stay inside the glass bar");
      assert(geometry.bar.left >= 0 && geometry.bar.right <= viewport.width + 0.01, "Bottom bar must fit horizontally");
      assert(geometry.bar.bottom <= viewport.height - 24, `${viewport.width}px: bottom bar must clear the Android system navigation area`);
      assert(geometry.paddingBottom >= 29.5, `${viewport.width}px: Android bottom inset must include the gesture area`);
      for (const button of geometry.buttons) {
        assert(button.width >= 44 && button.height >= 44, `${viewport.width}px: every tab must have a 44px+ touch target`);
        assert(button.left >= 0 && button.right <= viewport.width, "Tab touch target must stay inside the viewport");
      }
    }
    result.screenshot = `${viewport.width}x${viewport.height}-home.png`;
    await page.getByRole("navigation", { name: "主导航" }).getByRole("button", { name: "首页", exact: true }).click();
    await page.waitForTimeout(250);
    await page.screenshot({ path: join(output, result.screenshot) });
    // Leave fullscreen-prone 首页 before rotating to the landscape viewport.
    await page.getByRole("navigation", { name: "主导航" }).getByRole("button", { name: "我的", exact: true }).click();
  }

  // Search: IME-friendly input, enlarged clear/chips, hiding bottom navigation while typing.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("navigation", { name: "主导航" }).getByRole("button", { name: "搜索", exact: true }).click();
  const input = page.getByRole("textbox", { name: "搜索短剧、作者、题材" });
  await input.waitFor({ state: "visible" });
  assert.equal(await input.getAttribute("enterkeyhint"), "search");
  const hotTag = page.getByRole("button", { name: "都市", exact: true }).first();
  const hotBox = await hotTag.boundingBox();
  assert(hotBox.height >= 36 && hotBox.width >= 44, "Hot-topic chips need a comfort touch target");
  await input.fill("都市");
  // Simulate Android adjustResize when the IME opens.
  await page.setViewportSize({ width: 390, height: 520 });
  await page.waitForFunction(() => !document.querySelector('[aria-label="主导航"]'));
  const clear = page.getByRole("button", { name: "清空搜索内容" });
  const clearBox = await clear.boundingBox();
  assert(clearBox.width >= 32 && clearBox.height >= 32, "Search clear action must be big enough to tap");
  // Android back closes the IME first: the input can stay focused, but the tab bar must return.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForFunction(() => !!document.querySelector('[aria-label="主导航"]'));
  await input.fill("");
  await input.fill("都市");
  await page.setViewportSize({ width: 390, height: 520 });
  await page.waitForFunction(() => !document.querySelector('[aria-label="主导航"]'));
  await input.press("Enter");
  await page.getByText("「都市」共 8 条结果").waitFor({ state: "visible" });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("navigation", { name: "主导航" }).waitFor({ state: "visible" });
  await page.screenshot({ path: join(output, "390x844-search-results.png") });
  assert((await page.evaluate(() => window.mobileLayoutFixture.calls.filter((c) => c.cmd === "api_search").length)) >= 1, "Search must reach the backend API");
  report.search = { hotTagHeight: hotBox.height, clearButton: clearBox, hiddenWhileTyping: true };

  // Settings stack: native bridge clipboard + light system-bar icons + Android hardware back.
  nav = page.getByRole("navigation", { name: "主导航" });
  await nav.getByRole("button", { name: "我的", exact: true }).click();
  await page.getByRole("button", { name: "设置", exact: true }).click();
  const themeToggle = page.getByRole("button", { name: "深色外观", exact: true });
  await themeToggle.waitFor({ state: "visible" });
  assert.equal(await themeToggle.getAttribute("aria-pressed"), "true");
  await themeToggle.click();
  await page.waitForFunction(() => window.mobileLayoutFixture.nativeCalls.some((c) => c.method === "setSystemBarsLight" && c.value === true));
  assert.equal(await page.locator("html").evaluate((el) => el.classList.contains("theme-light")), true);
  await page.getByRole("button", { name: /关于 HGhub/ }).click();
  await page.getByRole("button", { name: /github\.com\/Minireel\/HGhub/ }).click();
  await page.waitForFunction(() => window.mobileLayoutFixture.nativeCalls.some((c) => c.method === "copyText" && c.value.includes("github.com/Minireel/HGhub")));
  report.nativeCalls = await page.evaluate(() => window.mobileLayoutFixture.nativeCalls);
  assert(report.nativeCalls.some((c) => c.method === "copyText" && c.value.includes("github.com/Minireel/HGhub")), "Clipboard must use the Android native bridge");
  await page.getByRole("button", { name: "知道了", exact: true }).click();
  await page.evaluate(() => window.mobileLayoutFixture.fireBack());
  await page.waitForFunction(() => document.querySelector('.hg-tabbar button[aria-current="page"]')?.textContent === "我的");
  await page.screenshot({ path: join(output, "390x844-profile-light.png") });
  await page.evaluate(() => window.mobileLayoutFixture.fireBack());
  await page.waitForFunction(() => document.querySelector('.hg-tabbar button[aria-current="page"]')?.textContent === "首页");
  await page.waitForFunction(() => { const c = window.mobileLayoutFixture.nativeCalls.filter((x) => x.method === "setSystemBarsLight"); return c.at(-1)?.value === false; });
  await page.waitForTimeout(350); // let the two-tone navigation color transition settle
  const homeActiveColor = await page.locator('.hg-tabbar button[aria-current="page"] span').evaluate((el) => getComputedStyle(el).color);
  assert.equal(homeActiveColor, "rgb(96, 205, 255)", "Active Home tab must use bright cyan on dark glass even in light theme");
  report.androidBack = "settings -> profile -> home";

  // A light-theme Home is still an immersive dark surface even when the feed fails to load.
  const firstRunUnexpected = await page.evaluate(() => window.mobileLayoutFixture.unexpected);
  assert.deepEqual(firstRunUnexpected, [], "All invoked commands must be covered by the fixture");
  await page.evaluate(() => { localStorage.setItem("hg_fixture_fail_feed", "1"); });
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.getByText("首页加载失败").waitFor({ state: "visible" });
  await page.locator(".dark-scope").waitFor({ state: "visible" });
  const errorSurface = await page.locator(".dark-scope").evaluate((el) => ({ background: getComputedStyle(el).backgroundColor, text: getComputedStyle(el.querySelector(".text-on\\/90") || el).color }));
  assert.equal(errorSurface.background, "rgb(26, 26, 26)", "Home failure state must stay dark in light theme");
  await page.waitForFunction(() => window.mobileLayoutFixture.nativeCalls.some((c) => c.method === "setSystemBarsLight" && c.value === false));
  const errorTabColor = await page.locator('.hg-tabbar button[aria-current="page"] span').evaluate((el) => getComputedStyle(el).color);
  assert.equal(errorTabColor, "rgb(96, 205, 255)", "Active Home tab stays readable on the failure screen");
  await page.screenshot({ path: join(output, "390x844-home-light-error.png") });
  report.lightHome = { activeColor: homeActiveColor, errorSurface, errorTabColor };

  report.ipc = await page.evaluate(() => ({ calls: window.mobileLayoutFixture.calls.map((c) => c.cmd), unexpected: window.mobileLayoutFixture.unexpected }));
  assert.deepEqual(report.ipc.unexpected, [], "All invoked commands must be covered by the fixture");
  assert.deepEqual(report.pageErrors, [], "App must not throw page errors");
  assert.deepEqual(report.external, [], "The test must not contact upstream or other external hosts");
  report.passed = true;
  console.log(`Passed: ${report.cases.length * tabs.length} viewport/tab checks, search touch targets, native clipboard, system bars, Android back.`);
} catch (error) {
  report.error = String(error.stack || error);
  await page?.screenshot({ path: join(output, "failure.png") }).catch(() => {});
  console.error(report.error);
  process.exitCode = 1;
} finally {
  await mkdir(output, { recursive: true });
  await writeFile(join(output, "report.json"), JSON.stringify(report, null, 2));
  const escape = (text) => String(text).replace(/[&<>"]/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[char]);
  const cases = report.cases.map((c) => `<section><h2>${c.viewport.width} × ${c.viewport.height}</h2>${c.screenshot ? `<img class="full" src="${c.screenshot}" alt="完整界面">` : ""}<div class="tabs">${c.tabs.map((t) => `<figure><figcaption>${escape(t.name)} · 选中指示偏差 ${t.centerDelta.toFixed(3)} px</figcaption><img src="${t.screenshot}" alt="${escape(t.name)}导航"></figure>`).join("")}</div></section>`).join("");
  await writeFile(join(output, "report.html"), `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>HGhub Android 移动端布局验证</title><style>body{margin:24px;font:15px system-ui;background:#141418;color:#eee}h1{font-size:24px}h2{margin-top:28px;color:#8fd0ff}.tabs{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:12px;max-width:1100px}figure{margin:0;padding:8px;background:#24242b;border-radius:12px}img{display:block;max-width:100%;height:auto;border-radius:10px}.full{max-width:390px;border-radius:18px;margin:8px 0 18px}code,pre{white-space:pre-wrap}</style><h1>HGhub Android 移动端布局验证：${report.passed ? "PASS" : "FAIL"}</h1><p>${escape(report.environment.transport)}。${escape(report.environment.limitation)}。</p>${report.error ? `<pre>${escape(report.error)}</pre>` : ""}${cases}<p><a style="color:#8fd0ff" href="report.json">完整数据 report.json</a></p></html>`);
  await browser?.close();
  await vite?.close();
  console.log(`Artifacts: ${output}`);
}
