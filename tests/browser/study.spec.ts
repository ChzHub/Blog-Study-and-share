import { test, expect } from "@playwright/test";

for (const width of [1440, 375]) {
  test(`immersive desk and reading mode at ${width}px`, async ({ page }) => {
    test.setTimeout(90000);
    await page.setViewportSize({ width, height: width === 375 ? 812 : 900 });
    await page.goto("/");
    const desk = page.locator(".study");
    const hits = desk.locator(".study-hit");
    const state = (s: string) =>
      expect(desk).toHaveAttribute("data-state", s, { timeout: 10000 });
    const click = async (selector: string) => page.locator(selector).click();
    await state("idle");
    await expect(page.locator("dialog,[role=dialog]")).toHaveCount(0);
    const book = hits.first();
    const start = (await book.boundingBox())!;
    const x = start.x + start.width / 2,
      y = start.y + start.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 40, y + 20, { steps: 3 });
    await page.mouse.up();
    await expect
      .poll(async () => (await book.boundingBox())!.x)
      .toBeGreaterThan(start.x + 20);
    const dropped = (await book.boundingBox())!;
    for (const [i, selector] of [
      ".folio",
      ".postcard",
      ".archive",
      ".note",
      ".coaster",
      ".marker",
    ].entries()) {
      await hits.nth(i).click();
      await state("open");
      await expect(page.locator(selector)).toBeInViewport();
      if (i === 0) {
        const pageNo = page.locator("[data-number]");
        await expect(pageNo).toHaveText(/P. 01/);
        await click("[data-next]");
        await state("open");
        await expect(pageNo).toHaveText(/P. 02/);
        await page.keyboard.press("ArrowLeft");
        await state("open");
        await expect(pageNo).toHaveText(/P. 01/);
        if (width === 375) await click("[data-toc]");
        await page.locator("[data-chapter]").nth(1).click();
        await state("open");
        await expect(page.locator(".folio")).toBeVisible();
        await expect(
          page.locator(".folio article:visible h2").first(),
        ).toHaveText(
          (await page.locator('[data-entry="1"] h2').innerText())
            .replace("↗", "")
            .trim(),
        );
      }
      if (i === 3) {
        await click("[data-peel]");
        await state("open");
        await click("[data-note]");
        await state("open");
        await expect(page.locator(".folio")).toBeVisible();
        await expect(page.locator("[data-original]")).toHaveAttribute(
          "href",
          (await page.locator('[data-entry="1"]').getAttribute("href"))!,
        );
      }
      if (i === 4) {
        const name = await page.locator("[data-pick]").innerText();
        await click("[data-shuffle]");
        await expect(page.locator("[data-pick]")).not.toHaveText(name);
      }
      await page.keyboard.press("Escape");
      await state("idle");
      await expect
        .poll(async () => (await book.boundingBox())!.x)
        .toBeCloseTo(dropped.x, 0);
    }
    await click("[data-reset]");
    await expect
      .poll(async () => (await book.boundingBox())!.x)
      .toBeCloseTo(start.x, 0);
    await click("[data-light]");
    await expect(desk).toHaveClass(/night/);
    await click("[data-read]");
    await expect(page.locator(".worktop")).toBeHidden();
    await expect(page.locator(".study-reader")).toBeVisible();
    await click('[data-entry="0"]');
    await expect(page.locator(".reader-article article")).toBeVisible();
    await click("[data-list]");
    await expect(page.locator(".reader-list")).toBeVisible();
    expect(
      await page.evaluate(() => [
        window.scrollY,
        document.documentElement.scrollHeight - window.innerHeight,
        location.hash,
      ]),
    ).toEqual([0, 0, ""]);
    await click("[data-desk]");
    await expect(book).toBeVisible();
    await expect(page.locator(".study-reader")).toBeHidden();
  });
}

for (const ratio of [1.25, 2, 3]) {
  test(`canvas, hit areas and rotation at DPR ${ratio}`, async ({
    browser,
  }) => {
    test.setTimeout(60000);
    const page = await browser.newPage({
      deviceScaleFactor: ratio,
      hasTouch: true,
      reducedMotion: "reduce",
      viewport: { width: 375, height: 812 },
    });
    try {
      await page.goto("/");
      const desk = page.locator(".study");
      const state = (s: string) =>
        expect(desk).toHaveAttribute("data-state", s, { timeout: 10000 });
      const assertSize = async (width: number, height: number) => {
        await expect
          .poll(() =>
            page
              .locator(".worktop canvas")
              .last()
              .evaluate((c) => [
                c.clientWidth,
                c.clientHeight,
                (c as HTMLCanvasElement).width,
                (c as HTMLCanvasElement).height,
              ]),
          )
          .toEqual([
            width,
            height,
            Math.floor(width * Math.min(ratio, 2)),
            Math.floor(height * Math.min(ratio, 2)),
          ]);
      };
      await state("idle");
      await assertSize(375, 812);
      const cup = page.locator('[data-index="4"]');
      const box = (await cup.boundingBox())!;
      // Empty space in the corner of the cup's projected bounding box.
      await page.touchscreen.tap(box.x + 3, box.y + 3);
      await state("idle");
      await page.touchscreen.tap(260, 615);
      await state("open");
      await expect(page.locator(".coaster")).toBeVisible();
      await page.locator("[data-coffee]").tap();
      await state("open");
      await expect(page.locator(".folio")).toBeVisible();
      await page.setViewportSize({ width: 812, height: 375 });
      await assertSize(812, 375);
      await expect(page.locator(".contents")).toBeInViewport({ ratio: 0.99 });
      await expect(
        page.locator(".folio article:visible h2").first(),
      ).toBeInViewport({ ratio: 0.95 });
      await page.locator("[data-next]").tap();
      await state("open");
      await expect(page.locator("[data-number]")).toHaveText(/P. 02/);
      await page.locator("[data-back]").tap();
      await state("idle");
      for (const hit of await page.locator(".study-hit").all()) {
        await expect(hit).toBeInViewport({ ratio: 0.99 });
      }
      await page.getByRole("button", { name: "关于我" }).focus();
      await page.keyboard.press("Enter");
      await state("open");
      await expect(page.locator(".postcard")).toBeInViewport({ ratio: 0.99 });
    } finally {
      await page.close();
    }
  });
}

test("a page follows the pointer, settles or returns, and turns back", async ({
  page,
}) => {
  test.setTimeout(60000);
  await page.setViewportSize({ width: 1100, height: 760 });
  await page.goto("/");
  const desk = page.locator(".study");
  await page.locator('[data-index="0"]').click();
  const state = (s: string) =>
    expect(desk).toHaveAttribute("data-state", s, { timeout: 10000 });
  await state("open");
  const number = page.locator("[data-number]");
  const paper = page.locator(".paper-text");
  const box = (await paper.boundingBox())!;
  async function drag(direction: number, cancel = false) {
    const x = direction > 0 ? box.x + box.width - 12 : box.x + 12;
    const y = box.y + box.height * 0.8;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x - direction * box.width * 0.55, y, { steps: 3 });
    await state("turning");
    await expect(page.locator(".folio")).toHaveCSS("clip-path", /polygon/);
    if (cancel) await page.mouse.move(x, y, { steps: 2 });
    await page.mouse.up();
    await state("open");
    await expect(page.locator(".folio")).toHaveCSS("clip-path", "none");
    await expect(page.locator(".contents")).toHaveCSS("opacity", "1");
  }
  await drag(1, true);
  await expect(number).toHaveText(/P. 01/);
  await drag(1);
  await expect(number).toHaveText(/P. 02/);
  await drag(-1);
  await expect(number).toHaveText(/P. 01/);
});

test("slow startup and mode switches keep an opaque view without clearing the canvas", async ({
  page,
}) => {
  let resume!: () => void;
  const gate = new Promise<void>((resolve) => {
    resume = resolve;
  });
  await page.route("**/_astro/*.js", async (route) => {
    await gate;
    await route.continue();
  });
  await page.goto("/", { waitUntil: "commit" });
  const desk = page.locator(".study");
  try {
    await expect(desk).toHaveAttribute("data-state", "loading");
    await expect(page.locator(".study-bar")).toBeVisible();
    await expect(page.locator(".study-reader")).toBeHidden();
  } finally {
    resume();
  }
  await expect(desk).toHaveAttribute("data-state", "idle", { timeout: 10000 });
  await page.locator("[data-light]").click();
  const frames = await desk.evaluate(async (root) => {
    const changes = new MutationObserver(() => resets++);
    let resets = 0;
    changes.observe(root.querySelector("canvas")!, {
      attributeFilter: ["width", "height"],
    });
    const opacity = [];
    for (const [button, view] of [
      ["[data-read]", ".study-reader"],
      ["[data-desk]", ".worktop"],
    ]) {
      root.querySelector<HTMLButtonElement>(button)!.click();
      await new Promise(requestAnimationFrame);
      opacity.push(getComputedStyle(root.querySelector(view)!).opacity);
    }
    changes.disconnect();
    return { opacity, resets };
  });
  expect(frames).toEqual({ opacity: ["1", "1"], resets: 0 });
  await page.reload();
  await expect(desk).toHaveClass(/night/);
});

test("failed 3D module leaves article links available", async ({ page }) => {
  await page.route("**/_astro/*.js", (route) => route.abort());
  await page.goto("/");
  await expect(page.locator(".study")).toHaveAttribute("data-state", "reader");
  await expect(page.locator('[data-entry="0"]')).toBeVisible();
});

test("navigation back to the desk keeps the page transition active", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.addInitScript(() => {
    if ("onpagereveal" in window) {
      window.addEventListener("pagereveal", (event) => {
        document.documentElement.dataset.transition = String(
          "viewTransition" in event && !!event.viewTransition,
        );
      });
    }
  });
  await page.goto("/about/");
  await page.locator(".brand").click();
  await expect(page.locator(".study")).toHaveAttribute("data-state", "idle", {
    timeout: 10000,
  });
  if (
    await page.evaluate(
      () =>
        "onpagereveal" in window &&
        CSS.supports("selector(::view-transition)") &&
        !matchMedia("(prefers-reduced-motion: reduce)").matches,
    )
  ) {
    await expect(page.locator("html")).toHaveAttribute(
      "data-transition",
      "true",
    );
  }
  expect(errors).toEqual([]);
});
