<script module lang="ts">
// Fetch the Vite-transformed document once, without a PWA navigation per frame.
const frameHtml = fetch("/src/gallery/frame.html").then((response) =>
	response.text(),
);
</script>
<script lang="ts">
import { innerHeight } from "svelte/reactivity/window";

let {
	width,
	height,
	side,
	bottom,
	scene,
	lang,
	fit,
	expanded,
	choose,
}: {
	width: number;
	height: number;
	side: number;
	bottom: number;
	scene: string;
	lang: string;
	fit: boolean;
	expanded: boolean;
	choose: () => void;
} = $props();
let box = $state(0);
let screen = $state.raw<HTMLElement>();
let metrics = $state("");
let scale = $derived(
	fit
		? Math.min(
				1,
				box / width,
				((innerHeight.current ?? height) * 0.72) / height,
			)
		: 1,
);

function ready(frame: HTMLIFrameElement) {
	const doc = frame.contentDocument;
	if (!doc) return;
	// A desktop iframe inherits its host's pointer type. Enable the game's own touch media rules.
	for (const sheet of doc.styleSheets) {
		for (const rule of sheet.cssRules) {
			if (
				"media" in rule &&
				(rule as CSSMediaRule).conditionText?.includes("pointer: coarse")
			)
				(rule as CSSMediaRule).media.mediaText = "all";
		}
	}
	screen = doc.querySelector<HTMLElement>(".screen") ?? undefined;
}
$effect(() => {
	screen?.ownerDocument.defaultView?.postMessage(
		{ scene, lang },
		location.origin,
	);
});
$effect(() => {
	if (!screen) return;
	const display = screen.querySelector<HTMLElement>(".display");
	const pad = screen.querySelector<HTMLElement>(".stick");
	if (!display || !pad) return;
	const observer = new ResizeObserver(() => {
		metrics = display.offsetWidth
			? `게임 ${display.offsetWidth} × ${display.offsetHeight}　패드 ${pad.offsetWidth}`
			: "";
	});
	observer.observe(display);
	observer.observe(pad);
	return () => observer.disconnect();
});
$effect(() => {
	screen?.style.setProperty("--gutter", `${Math.max(8, side)}px`);
	screen?.style.setProperty("--bottom", `${Math.max(12, bottom)}px`);
});
</script>
<article>
	<header>
		<button type="button" onclick={choose}>
			{width} × {height} <span>{expanded ? "↙" : "↗"}</span>
		</button>
		<small>{metrics}</small>
	</header>
	<div class="box" bind:clientWidth={box}>
		<div
			class="surface"
			style:width={`${width * scale}px`}
			style:height={`${height * scale}px`}
		>
			{#await frameHtml then html}
				<iframe
					title={`${width} × ${height}`}
					srcdoc={html}
					{width}
					{height}
					style:transform={`scale(${scale})`}
					onload={(event) => ready(event.currentTarget as HTMLIFrameElement)}
				></iframe>
			{/await}
		</div>
	</div>
	<footer>
		안전 영역　좌우 {side} · 하단 {bottom}<span
			>{Math.round(scale * 100)}%</span
		>
	</footer>
</article>
<style>
article {
	min-width: 0;
	border: 1px solid #383635;
	border-radius: 10px;
	background: #1c1c1e;
	overflow: hidden;
}
header,
footer {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 6px;
	flex-wrap: wrap;
	padding: 10px 14px;
	font-variant-numeric: tabular-nums;
}
header {
	padding: 6px 14px;
}
small,
footer {
	color: #b8b5ae;
	font-size: 12px;
}
button {
	background: none;
	border: 0;
	padding: 7px 0;
	font-size: 16px;
	letter-spacing: 0.4px;
}
button:hover,
button span {
	color: #f1bd79;
}
.box {
	overflow: auto;
	background: #0c0d0f;
}
.surface {
	position: relative;
	margin: auto;
	overflow: hidden;
}
iframe {
	border: none;
	transform-origin: 0 0;
	position: absolute;
	inset: 0;
}
</style>
