<script lang="ts">
import { onMount } from "svelte";
import { raster, referenceSize } from "./menu";

let {
	text,
	menu = false,
	highlight = false,
}: {
	text: string;
	menu?: boolean;
	highlight?: boolean;
} = $props();
let ready = $state(false);
onMount(async () => {
	try {
		ready =
			(await document.fonts.load(`700 ${referenceSize}px D2Koding`)).length > 0;
	} catch {
		/* Keep native text when the optional font is unavailable. */
	}
});

function draw(node: HTMLCanvasElement, word: string) {
	const glyphs = menu ? raster(word, 1) : raster(word, 2, "baseline");
	node.width = glyphs.width;
	node.height = glyphs.height;
	const ctx = node.getContext("2d");
	if (!ctx) return;
	const rgb = menu
		? highlight
			? [255, 255, 212]
			: [242, 190, 106]
		: highlight
			? [190, 255, 210]
			: [68, 255, 115];
	const image = ctx.createImageData(node.width, node.height);
	for (let i = 0; i < glyphs.data.length; i += 4) {
		const alpha = glyphs.data[i + 3];
		if (alpha < 85) continue;
		const y = Math.floor(i / 4 / node.width);
		const light = 1 - Math.floor(y / 12) * 0.14 - (alpha < 155 ? 0.2 : 0);
		for (let c = 0; c < 3; c++) image.data[i + c] = rgb[c] * light;
		image.data[i + 3] = 255;
	}
	ctx.putImageData(image, 0, 0);
}
</script>

{#if ready}
	{#key highlight}
		{#each menu ? [text] : text.split(" ") as word, i}
			{#if i > 0}
				{" "}
			{/if}{#key word}
				<span class={{ menu }}
					>{word}<canvas
						aria-hidden="true"
						{@attach (node) => draw(node, word)}
					></canvas></span
				>
			{/key}
		{/each}
	{/key}
{:else}
	{text}
{/if}

<style>
span {
	display: inline-block;
	position: relative;
	color: transparent;
	text-shadow: none;
}
canvas {
	position: absolute;
	top: 50%;
	left: 0;
	width: 100%;
	height: 1.07em;
	transform: translateY(-50%);
	image-rendering: pixelated;
	pointer-events: none;
	filter: drop-shadow(0 0.065em black);
}
.menu canvas {
	filter: drop-shadow(0.055em 0 black) drop-shadow(-0.055em 0 black)
		drop-shadow(0 -0.05em black) drop-shadow(0 0.095em black);
}
@media (forced-colors: active) {
	span {
		color: inherit;
	}
	canvas {
		display: none;
	}
}
</style>
