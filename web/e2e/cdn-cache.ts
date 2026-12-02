import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { test as base } from "@playwright/test";

/**
 * Serves Pyodide (jsDelivr) and Python packages (PyPI) from a disk cache.
 *
 * Every test is a fresh browser with an empty cache, so without this each
 * one downloads ~15 MB of Python before it can check anything. Run nine at
 * once and they starve each other until they time out. Cached, the first
 * test pays for the download and the rest start in a second or two.
 *
 * Only these hosts are cached, and only successful responses, so a broken
 * download is retried next time rather than kept.
 */
const CACHE = fileURLToPath(new URL("./.cache/", import.meta.url));
const CACHED = /^https:\/\/(cdn\.jsdelivr\.net\/pyodide\/|pypi\.org\/|files\.pythonhosted\.org\/)/;

export const test = base.extend({
  context: async ({ context }, use) => {
    mkdirSync(CACHE, { recursive: true });
    await context.route(CACHED, async (route) => {
      const url = route.request().url();
      const key = createHash("sha256").update(url).digest("hex");
      const body = `${CACHE}${key}.body`;
      const meta = `${CACHE}${key}.json`;
      if (existsSync(body) && existsSync(meta)) {
        const { status, headers } = JSON.parse(readFileSync(meta, "utf8"));
        return route.fulfill({ status, headers, body: readFileSync(body) });
      }
      const response = await route.fetch();
      if (response.ok()) {
        writeFileSync(body, await response.body());
        writeFileSync(meta, JSON.stringify({ status: response.status(), headers: response.headers() }));
      }
      return route.fulfill({ response });
    });
    await use(context);
  },
});

export { expect } from "@playwright/test";
