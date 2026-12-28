// Render the public share card using the bundled sample and WebGL scene.
const { chromium } = require("playwright-core");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
(async () => {
  const b = await chromium.launch({ channel: "chrome" });
  try {
    const p = await b.newPage({ viewport: { width: 1200, height: 630 } });
    await p.goto(pathToFileURL(path.resolve("CutPop.html")).href);
    await p.selectOption("#format", "landscape");
    await p.fill("#question", "");
    await p.locator("nav button").nth(1).click();
    await p.selectOption("#counter", { index: 2 });
    await p.selectOption("#theme", { index: 1 });
    await p.evaluate(() => {
      const screen = document.querySelector("#screen");
      screen.width = 1440;
      screen.height = 810;
      const seek = document.querySelector("#seek");
      seek.value = 9.3;
      seek.dispatchEvent(new Event("input"));
      const logo = document.querySelector(".brand svg");
      document.body.replaceChildren(screen, logo);
      document.body.insertAdjacentHTML(
        "beforeend",
        `<style>
body{background:#191a30;color:white}
#screen.wide{position:absolute;width:1260px;left:-30px;top:-39px;box-shadow:none;border-radius:0}
body:after{content:"";position:absolute;inset:0;background:linear-gradient(100deg,#1c1538 6%,#362078de 27%,transparent 53%)}
body>svg,aside{position:absolute;z-index:1;left:72px}
body>svg{width:76px;height:76px;top:112px}
aside{top:201px;font:900 italic 106px Arial,sans-serif;letter-spacing:-6px}
aside b{color:#ffd357}
aside div{font:900 47px "Microsoft JhengHei",sans-serif;letter-spacing:1px;margin-top:4px}
aside small{display:block;font:700 24px "Microsoft JhengHei",sans-serif;color:#e4dcff;letter-spacing:2px;margin-top:43px}
</style><aside>Cut<b>Pop</b><div>3D 切圖猜謎工作室</div><small>免費開源　·　匯出 MP4</small></aside>`,
      );
    });
    await p.screenshot({ path: "docs/cutpop-share.jpg", quality: 94 });
  } finally {
    await b.close();
  }
})();
