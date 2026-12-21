// Capture only the 4:3 game surface. The gallery renders the controls at each viewport.
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright-core";

import { locales } from "./locales";

const browser = await chromium.launch({ executablePath: process.argv[2] });
try {
	await mkdir("local/gallery", { recursive: true });
	for (const locale of locales) {
		const page = await browser.newPage({
			viewport: { width: 1100, height: 480 },
			hasTouch: true,
			serviceWorkers: "block",
		});
		page.setDefaultTimeout(30000);
		page.on("pageerror", (e) => console.log(e.message));
		page.on("console", (m) => {
			if (m.type() === "error") console.log(m.text());
		});
		await page.addInitScript(
			(lang) => localStorage.setItem("tyrian.locale", lang),
			locale,
		);
		await page.route("**/engine/game.js", async (route) => {
			const response = await route.fetch();
			const body = (await response.text()).replace(
				"async function Module(moduleArg={}){",
				`$&
 const galleryLabel = moduleArg.menu.label.bind(moduleArg.menu);
 moduleArg.menu.label = (...args) => {
 if(args[0] === "Start New Game") document.body.dataset.title = "ready";
 return galleryLabel(...args);
 };`,
			);
			await route.fulfill({ response, body });
		});
		await page.goto(process.argv[3] || "http://127.0.0.1:5173");
		await page.locator(".primary").click();
		await page.locator("#canvas").waitFor();
		const wait = (ms: number) => page.waitForTimeout(ms);
		const save = async (name: string) => {
			await wait(500);
			await page
				.locator(".display")
				.screenshot({ path: `local/gallery/${locale}-${name}.png` });
			console.log(locale, name);
		};
		const title = page.locator('body[data-title="ready"]');
		for (let i = 0; i < 6; i++) {
			await wait(950);
			if (await title.count()) break;
			await page.keyboard.press("Enter", { delay: 75 });
		}
		await title.waitFor({ state: "attached" });
		await save("title");
		const tap = async (action: string) => {
			await page.locator(`[data-action="${action}"]`).tap();
			await wait(420);
		};
		for (let i = 0; i < 4; i++) await tap("ok");
		await save("menu");
		for (let i = 0; i < 2; i++) {
			await page.keyboard.press("ArrowUp", { delay: 75 });
			await wait(340);
		}
		await tap("ok");
		await tap("ok");
		await page.locator('[data-mode="flight"]').waitFor();
		await wait(1250);
		await save("flight");
		await tap("back");
		await page.locator('[data-mode="overlay"]').waitFor();
		await save("overlay");
		await page.close();
	}
} finally {
	await browser.close();
}
