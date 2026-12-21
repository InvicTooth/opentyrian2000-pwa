<script lang="ts">
import { untrack } from "svelte";
import { languages } from "../languages";
import Pad from "../Pad.svelte";
import "../style.css";

const images = import.meta.glob<string>(
	"../../local/gallery/*-{flight,menu,overlay,title}.png",
	{
		eager: true,
		import: "default",
	},
);
let locale = $state("en");
let scene = $state("");
let canvas = $state<HTMLCanvasElement>();
let pad = $state<Pad>();
let missing = $state(false);
function show(event: MessageEvent) {
	if (event.source !== parent || event.origin !== window.origin) return;
	if (!Object.hasOwn(languages, event.data.lang)) return;
	locale = event.data.lang;
	document.documentElement.lang = locale.replaceAll("_", "-");
	scene = event.data.scene;
	missing = false;
}
$effect(() => {
	const controls = pad;
	const mode = scene === "flight" || scene === "overlay" ? scene : "menu";
	untrack(() => {
		controls?.reset();
		controls?.mode(mode);
	});
});
</script>

<svelte:window onmessage={show} />
<div
	class="screen"
	role="application"
	aria-label="Tyrian 2000"
	oncontextmenu={(e) => e.preventDefault()}
>
	<div class="display">
		<canvas bind:this={canvas} hidden tabindex="-1"></canvas>
		{#if scene}
			{#key scene + locale}
				<img
					style="position: absolute; inset: 0; width: 100%; height: 100%;"
					draggable="false"
					alt=""
					src={images[`../../local/gallery/${locale}-${scene}.png`] ?? ""}
					onerror={() => (missing = true)}
				>
			{/key}
		{/if}
		{#if missing}
			<p style="position: absolute; inset: 0;">
				게임 장면이 없습니다. tools/gallery.ts를 실행해 주세요.
			</p>
		{/if}
	</div>
	{#if canvas}
		<Pad bind:this={pad} {canvas} ui={languages[locale]} />
	{/if}
</div>
<style>
.screen:not([hidden]) {
	touch-action: auto;
}
</style>
