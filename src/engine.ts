import type { Locale } from "./languages";
import { createMenu } from "./menu";
import type Pad from "./Pad.svelte";

interface Engine {
	_set_paused(value: number): void;
	FS: { syncfs(populate: boolean, done: (error: unknown) => void): void };
}

export async function boot(
	canvas: HTMLCanvasElement,
	textLayer: HTMLCanvasElement,
	locale: Locale,
	pad: Pick<Pad, "mode" | "read">,
): Promise<Engine> {
	// Keep Vite's dev server from rewriting this prebuilt public file with ?import.
	const url = new URL("/engine/game.js", document.baseURI).href;
	const { default: create } = await import(/* @vite-ignore */ url);
	const engine: Engine = await create({
		pad,
		menu: await createMenu(textLayer, locale),
		canvas,
		locateFile: (name: string) => `/engine/${name}`,
		printErr(message: string) {
			// On first launch the engine uses defaults until it creates these files.
			if (
				/^warning: failed to open '(tyrian\.sav|(?:open)?tyrian\.cfg)': No such file or directory$/.test(
					message,
				)
			) {
				console.debug(message);
			} else {
				console.error(message);
			}
		},
		onExit(status: number) {
			if (status === 0)
				engine.FS.syncfs(false, (error) => {
					if (error) console.error(error);
					location.reload();
				});
		},
	});
	return engine;
}
