const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const path = require("node:path");
const fs = require("node:fs");
(async () => {
  const b = await chromium.launch({ channel: "chrome" });
  try {
    const p = await b.newPage();
    p.setDefaultTimeout(5000);
    p.on("pageerror", (e) => console.error(e));
    await p.goto(
      process.argv[2] ||
        require("node:url").pathToFileURL(path.resolve("CutPop.html")).href,
    );
    const session = await p.context().newCDPSession(p);
    fs.mkdirSync("test-output", { recursive: true });
    const file = path.resolve("test-output/image.png");
    await p.locator("#screen").screenshot({ path: file });
    const box = await p.locator("#screen").boundingBox();
    for (const type of ["dragEnter", "dragOver", "drop"])
      await session.send("Input.dispatchDragEvent", {
        type,
        x: box.x + 60,
        y: box.y + 70,
        data: { items: [], files: [file], dragOperationsMask: 1 },
      });
    await p.waitForFunction(
      () => document.querySelector("#current").options.length === 1,
    );
    await p.selectOption("#aspect", "1:1");
    await p.waitForSelector("#position", { state: "visible" });
    console.log("File drop on preview OK");
    const seek = await p.locator("#seek").boundingBox();
    const move = (x) =>
      p.mouse.move(seek.x + seek.width * x, seek.y + seek.height / 2, {
        steps: 6,
      });
    await move(0.2);
    await p.mouse.down();
    await move(0.85);
    await p.mouse.up();
    assert(
      await p.locator("#seek").evaluate((e) => Number(e.value) / e.max > 0.7),
    );
    console.log("Timeline OK");
    await p.click("#reset");
    const target = await p.locator("#file").boundingBox();
    const second = path.resolve("test-output/untyped");
    fs.copyFileSync(file, second);
    for (const type of ["dragEnter", "dragOver", "drop"])
      await session.send("Input.dispatchDragEvent", {
        type,
        x: target.x + 10,
        y: target.y + 10,
        data: { items: [], files: [file, second], dragOperationsMask: 1 },
      });
    await p.waitForSelector("#current", { state: "visible" });
    assert.equal(await p.locator("#current option").count(), 2);
    console.log("Native file input: multi-file + extensionless OK");
    await p.click("#reset");
    await p.evaluate(() => {
      const d = new DataTransfer();
      d.setData("text/uri-list", "file:///tmp/photo.png");
      document.querySelector("#file").dispatchEvent(
        new DragEvent("drop", {
          bubbles: true,
          cancelable: true,
          dataTransfer: d,
        }),
      );
    });
    const chooser = p.waitForEvent("filechooser");
    await p.click("#pick");
    await (await chooser).setFiles(file);
    await p.waitForFunction(
      () => document.querySelector("#current").options.length === 1,
    );
    await p.selectOption("#aspect", "1:1");
    await p.waitForSelector("#position", { state: "visible" });
    console.log("File URI fallback picker OK");
    await p.click("#reset");
    const drop = (kind) =>
      p.evaluate((kind) => {
        const d = new DataTransfer();
        if (kind === "link")
          d.setData("text/uri-list", "https://example.org/test.jpg");
        else if (kind === "uri")
          d.setData(
            "text/uri-list",
            document.querySelector("#screen").toDataURL(),
          );
        else {
          const bytes = Uint8Array.from(
            atob(document.querySelector("#screen").toDataURL().split(",")[1]),
            (c) => c.charCodeAt(0),
          );
          d.items.add(
            new File([bytes], "image.png", {
              type: kind === "paste" ? "image/png" : "",
            }),
          );
        }
        const e =
          kind === "paste"
            ? new ClipboardEvent("paste", {
                clipboardData: d,
                bubbles: true,
                cancelable: true,
              })
            : new DragEvent("drop", {
                dataTransfer: d,
                bubbles: true,
                cancelable: true,
              });
        document.querySelector("#thumb").dispatchEvent(e);
      }, kind);
    for (let kind of ["untyped", "paste", "uri", "link"]) {
      await drop(kind);
      await p
        .waitForFunction(
          () =>
            document.querySelector("#current").options.length === 1 ||
            (document.querySelector("#modal").open &&
              document.querySelector("#close").disabled === false),
          null,
          { timeout: 2200 },
        )
        .catch(() => {});
      let result = await p.evaluate(() =>
        document.querySelector("#modal").open
          ? document.querySelector("#message").textContent
          : document.querySelector("#current").options.length !== 1
            ? "ignored"
            : "imported",
      );
      console.log(kind, result);
      if (!process.env.BASELINE)
        assert(
          kind === "link" ? result.includes("Ctrl") : result === "imported",
        );
      if (await p.locator("#modal").isVisible()) await p.click("#close");
      await p.click("#reset");
    }
  } finally {
    await b.close();
  }
})();
