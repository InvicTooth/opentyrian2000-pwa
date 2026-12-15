import type { Locale } from "./locale";
import { createMenu } from "./menu";

interface Engine {
	_set_paused(value: number): void;
	FS: { syncfs(populate: boolean, done: (error: unknown) => void): void };
}

export async function boot(
	canvas: HTMLCanvasElement,
	textLayer: HTMLCanvasElement,
	locale: Locale,
): Promise<Engine> {
	// Keep Vite's dev server from rewriting this prebuilt public file with ?import.
	const url = new URL("/engine/game.js", document.baseURI).href;
	const { default: create } = await import(/* @vite-ignore */ url);
	const engine: Engine = await create({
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

export function controls(canvas: HTMLCanvasElement) {
	const fingers = new Map<string | number, string>();
	const physical = new Set<string>();
	function send(code: string, pressed: boolean) {
		canvas.dispatchEvent(
			new KeyboardEvent(pressed ? "keydown" : "keyup", {
				code,
				key: code === "Space" ? " " : code,
				cancelable: true,
			}),
		);
	}
	function release(id: string | number) {
		const code = fingers.get(id);
		fingers.delete(id);
		if (code && !physical.has(code) && ![...fingers.values()].includes(code))
			send(code, false);
	}
	return {
		track(code: string) {
			physical.add(code);
		},
		forget(code: string) {
			physical.delete(code);
		},
		press(id: string | number, code: string) {
			if (!physical.has(code) && ![...fingers.values()].includes(code))
				send(code, true);
			fingers.set(id, code);
		},
		release,
		reset() {
			for (const code of physical) send(code, false);
			physical.clear();
			for (const id of fingers.keys()) release(id);
		},
	};
}
