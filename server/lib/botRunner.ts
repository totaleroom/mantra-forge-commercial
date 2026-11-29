import puppeteer from "puppeteer";
import fs from "fs";
import path from "path";

export interface BotLog {
  timestamp: string;
  type: "info" | "action" | "error" | "page-log";
  message: string;
}

export interface BotRunResult {
  success: boolean;
  logs: BotLog[];
  screenshotPath?: string;
  elementsClicked: number;
}

export async function runBotCrawl(url: string, durationMs: number = 8000): Promise<BotRunResult> {
  const logs: BotLog[] = [];
  const log = (type: BotLog["type"], message: string) => {
    logs.push({
      timestamp: new Date().toLocaleTimeString(),
      type,
      message,
    });
  };

  log("info", `Launching headless browser to crawl target: ${url}`);
  let browser;
  try {
    browser = await puppeteer.launch({
      headless: true,
      args: ["--no-sandbox", "--disable-setuid-sandbox"],
    });

    const page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 800 });

    // Capture console errors
    page.on("console", (msg) => {
      const text = msg.text();
      if (msg.type() === "error") {
        log("error", `[Browser Console Error] ${text}`);
      } else {
        log("page-log", `[Browser Console] ${text}`);
      }
    });

    // Capture unhandled exceptions
    page.on("pageerror", (err: any) => {
      log("error", `[Unhandled Exception] ${err?.toString?.() || String(err)}`);
    });

    log("info", `Navigating to ${url}...`);
    await page.goto(url, { waitUntil: "networkidle2", timeout: 10000 });
    log("info", "Page loaded successfully.");

    // Crawl & Click Loop
    const startTime = Date.now();
    let clicksCount = 0;
    
    // We run a loop clicking elements until duration is reached or no elements left
    while (Date.now() - startTime < durationMs) {
      log("info", `Scanning for interactive elements...`);

      // Find clickable element selectors
      const elementsData = await page.evaluate(() => {
        const selectors = ["button", "a", "[role='button']", ".tag-pill", "input[type='submit']", "input[type='button']"];
        const found: { text: string; selector: string; index: number }[] = [];

        selectors.forEach((sel) => {
          const els = Array.from(document.querySelectorAll(sel));
          els.forEach((el, index) => {
            // Check visibility & clickability basic check
            const rect = el.getBoundingClientRect();
            if (rect.width > 0 && rect.height > 0) {
              const textStr = (el.textContent || "").trim().substring(0, 30);
              found.push({
                text: textStr || el.getAttribute("aria-label") || el.getAttribute("placeholder") || sel,
                selector: sel,
                index,
              });
            }
          });
        });

        return found;
      });

      if (elementsData.length === 0) {
        log("info", "No more visible clickable elements found.");
        break;
      }

      // Select a random element to click (brute force clicking)
      const target = elementsData[Math.floor(Math.random() * elementsData.length)];
      log("action", `Clicking ${target.selector} "${target.text}" (idx: ${target.index})`);

      try {
        await page.evaluate((sel, idx) => {
          const els = Array.from(document.querySelectorAll(sel));
          const el = els[idx] as HTMLElement;
          if (el) {
            el.click();
          }
        }, target.selector, target.index);

        clicksCount++;
        // Wait a short bit for UI updates / transitions
        await new Promise((r) => setTimeout(r, 800));
      } catch (err: any) {
        log("error", `Failed clicking element: ${err.message}`);
      }
    }

    // Take final screenshot
    const screenshotDir = path.resolve(process.cwd(), "public", "screenshots");
    if (!fs.existsSync(screenshotDir)) {
      fs.mkdirSync(screenshotDir, { recursive: true });
    }
    const filename = `diag-screenshot-${Date.now()}.png`;
    const screenshotPath = path.join(screenshotDir, filename);
    await page.screenshot({ path: screenshotPath });
    log("info", `Diagnostic screenshot saved to public/screenshots/${filename}`);

    await browser.close();
    log("info", `Crawl complete. Clicked ${clicksCount} elements.`);

    return {
      success: true,
      logs,
      screenshotPath: `/screenshots/${filename}`,
      elementsClicked: clicksCount,
    };
  } catch (e: any) {
    log("error", `Failed bot crawl execution: ${e.message}`);
    if (browser) await browser.close();
    return {
      success: false,
      logs,
      elementsClicked: 0,
    };
  }
}
