import { chromium } from "playwright";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "msedge",
  headless: true,
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  p.setDefaultTimeout(11000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (o) => {
    if (["warning", "error"].includes(o.type()))
      errors.push(o.text().slice(0, 400));
  });
  p.on("request", (r) => {
    if (r.url().startsWith("http")) errors.push(r.url());
  });
  await p.goto(pathToFileURL(resolve("../outputs/index.html")).href);
  const click = (q) => p.locator(q).click(),
    shot = (name) => p.screenshot({ path: name + ".png" });
  const wait = () =>
    p.evaluate(
      () =>
        new Promise((r) =>
          requestAnimationFrame(() => requestAnimationFrame(() => r())),
        ),
    );
  await p.locator("#loading").waitFor({ state: "hidden" });
  assert.equal(await p.locator("#labels button:visible").count(), 5);
  await click("#graphics");
  assert(await p.isChecked("[value=standard]"));
  assert(await p.isHidden("#effects"));
  await click("[value=enhanced]");
  await wait();
  assert(await p.isVisible("#effects"));
  await p.locator("#glow").press("Home");
  assert.equal(await p.textContent("#glowValue"), "0%");
  await p.locator("#shadows").press("ArrowRight");
  assert.equal(await p.textContent("#shadowsValue"), "66%");
  assert.equal(await p.textContent("output"), "471°");
  await p.keyboard.press("Escape");
  assert(await p.isHidden("#graphicsPanel"));
  await p.reload();
  await p.locator("#loading").waitFor({ state: "hidden" });
  await click("#graphics");
  assert(await p.isChecked("[value=enhanced]"));
  assert.equal(await p.inputValue("#glow"), "0");
  assert.equal(await p.inputValue("#shadows"), "66");
  await click("[value=standard]");
  await click("#closeGraphics");
  await wait();
  console.log(
    "OK: default graphics, enhanced shaders, controls, persistence and reset",
  );
  await p.getByRole("button", { name: "Поршень", exact: true }).click();
  assert.equal(await p.textContent("#panel h2"), "Поршень");
  await wait();
  await shot("panel");
  await click("#panelBody .primary");
  await wait();
  await shot("piston");
  assert.equal(await p.textContent("#inspect strong"), "Поршень");
  await click("#return");
  await click("#rate");
  await click("#rates button:last-child");
  await click("#play");
  await p.waitForFunction(
    () => document.querySelector("output").textContent !== "471°",
  );
  await click("#play");
  await click(".strokes button:nth-child(2)");
  assert.equal(await p.textContent("output"), "270°");
  await click("#prev");
  assert.equal(await p.textContent("output"), "265°");
  await click("#next");
  await p.locator("#angle").press("End");
  assert.equal(await p.textContent("output"), "720°");
  await click("#next");
  assert.equal(await p.textContent("output"), "5°");
  console.log(
    "OK: selection, isolation, playback, speed, strokes, angle and steps",
  );
  await click("#layers");
  await click('#panelBody [aria-label="Скрыть Поршень"]');
  await wait();
  assert.equal(await p.locator("#labels button:visible").count(), 0);
  await click("#closePanel");
  await wait();
  assert.equal(await p.locator("#labels button:visible").count(), 4);
  await click("#layers");
  await click("#panelBody .back");
  await click("#closePanel");
  await wait();
  assert.equal(await p.locator("#labels button:visible").count(), 5);
  await click("#tags");
  await wait();
  assert.equal(await p.locator("#labels button:visible").count(), 0);
  await click("#tags");
  await click("#guide");
  assert(await p.isVisible("#modal"));
  await p.keyboard.press("Escape");
  await click("#help");
  await click("#closeModal");
  await click("[data-mode=explode]");
  await p.waitForTimeout(1400);
  await wait();
  await shot("opened");
  await click("[data-mode=full]");
  await p.waitForTimeout(1400);
  await click("[data-mode=cut]");
  await wait();
  console.log("OK: layers, labels, guide, help, three views");
  await click("#plus");
  await click("#minus");
  await click("#home");
  await p.waitForTimeout(750);
  await p.mouse.click(635, 367);
  await wait();
  assert(await p.isVisible("#panel"));
  await click("#closePanel");
  await p.mouse.move(508, 305);
  await p.mouse.down();
  await p.mouse.move(865, 432, { steps: 5 });
  await p.mouse.up();
  await wait();
  await shot("turned");
  await click("#home");
  await p.waitForTimeout(780);
  for (const [width, height] of [
    [320, 640],
    [390, 844],
    [768, 1024],
    [844, 390],
    [1024, 768],
    [1536, 864],
  ]) {
    await p.setViewportSize({ width, height });
    await wait();
    const overflow = await p.evaluate(() =>
      [
        ...document.querySelectorAll(
          "header button,footer button,main .tools button,#layers,canvas",
        ),
      ]
        .filter((b) => {
          const r = b.getBoundingClientRect();
          return (
            r.left < -0.1 ||
            r.top < -0.1 ||
            r.bottom > innerHeight + 0.1 ||
            r.right > innerWidth + 0.1
          );
        })
        .map((b) => b.id || b.textContent),
    );
    console.log(width, height, overflow);
    assert.deepEqual(overflow, []);
    await click("#graphics");
    const menu = await p.locator("#graphicsPanel").boundingBox();
    assert(menu && menu.x >= 0 && menu.x + menu.width <= width);
    assert(menu.y >= 0 && menu.y + menu.height <= height);
    await p.keyboard.press("Escape");
    if (width < 900) await shot("size" + width);
  }
  assert.deepEqual(errors, []);
  console.log(
    "OK: camera orbit, object picking, mobile and desktop layout, no browser errors or network access",
  );
} finally {
  await browser.close();
}
