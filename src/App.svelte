<script lang="ts">
import { tick } from "svelte";
import { on } from "svelte/events";
import { boot } from "./engine";
import Launcher from "./Launcher.svelte";
import { initialLocale, type Locale, languages } from "./languages";
import Pad from "./Pad.svelte";

let locale = $state<Locale>(initialLocale());
let ui = $derived(languages[locale]);
$effect(() => {
	document.documentElement.lang = locale.replaceAll("_", "-");
});
let canvas = $state<HTMLCanvasElement>();
let textLayer: HTMLCanvasElement;
let error = $state("");

let busy = $state(false);
let ci = $state.raw<Awaited<ReturnType<typeof boot>>>();
let pad = $state<Pad>();
let paused = false;
async function launch() {
	if (!canvas || !pad) return;
	busy = true;
	error = "";
	try {
		ci = await boot(canvas, textLayer, locale, pad);
		await tick();
		syncActivity();
	} catch (e) {
		console.error(e);
		error = ui.bootError;
	} finally {
		busy = false;
	}
}
function pause() {
	if (!ci || paused) return;
	if (document.pointerLockElement === canvas) document.exitPointerLock();
	pad?.reset();
	ci._set_paused(1);
	paused = true;
}
function syncActivity() {
	if (!ci) return;
	if (document.hidden || !document.hasFocus()) return pause();
	canvas?.focus();
	if (paused) ci._set_paused(0);
	paused = false;
}
function down(e: KeyboardEvent) {
	if (!ci || paused || e.isComposing) return;

	if (
		(e.ctrlKey || e.metaKey) &&
		["Equal", "Minus", "Digit0", "NumpadAdd", "NumpadSubtract"].includes(e.code)
	) {
		e.preventDefault();
		return;
	}
	if (e.target === canvas) pad?.track(e.code);
}
function wheel(node: HTMLElement) {
	const unlock = on(document, "pointerlockchange", () => {
		if (
			document.pointerLockElement === canvas &&
			matchMedia("(pointer: coarse)").matches
		)
			document.exitPointerLock();
	});
	function prevent(e: WheelEvent) {
		if (e.ctrlKey && e.cancelable) e.preventDefault();
	}
	node.addEventListener("wheel", prevent, { passive: false });
	return () => {
		unlock();
		node.removeEventListener("wheel", prevent);
	};
}
</script>

<svelte:window
	onblur={pause}
	onfocus={syncActivity}
	onpagehide={pause}
	onpageshow={syncActivity}
	onresize={() => pad?.reset()}
	onkeydown={down}
	onkeyup={(e) => pad?.forget(e.code)}
/>
<svelte:document onvisibilitychange={syncActivity} />

{#if !ci}
	<Launcher bind:locale {busy} {error} {launch} />
{/if}

<div
	role="application"
	aria-label="OpenTyrian 2000"
	class="screen"
	hidden={!ci}
	{@attach wheel}
	oncontextmenu={(e) => e.preventDefault()}
>
	<div class="display">
		<canvas
			id="canvas"
			tabindex="-1"
			aria-label="OpenTyrian 2000"
			bind:this={canvas}
		></canvas><canvas
			class="korean"
			aria-hidden="true"
			bind:this={textLayer}
		></canvas>
	</div>
	{#if canvas}
		<Pad bind:this={pad} {canvas} {ui} />
	{/if}
</div>
