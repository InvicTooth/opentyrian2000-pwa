<script lang="ts">
import { initialLocale, languages, locales } from "../languages";
import Viewport from "./Viewport.svelte";

const sizes = [
	[844, 390, 47],
	[852, 393, 59],
	[932, 430, 59],
	[896, 414, 44],
	[812, 375, 44],
	[915, 412, 32],
	[800, 360, 32],
	[780, 360, 32],
	[740, 360, 32],
	[640, 360, 32],
	[667, 375, 0],
	[568, 320, 0],
	[1024, 768, 24],
];
const scenes = {
	flight: "전투",
	overlay: "전투 메뉴",
	menu: "게임 메뉴",
	title: "타이틀",
};
const params = new URLSearchParams(location.search);
const initial = params.get("scene") ?? "";
let scene = $state(Object.hasOwn(scenes, initial) ? initial : "flight");
let portrait = $state(params.has("portrait"));
let safe = $state(params.get("safe") !== "0");
let fit = $state(params.get("fit") !== "0");
const requested = params.get("lang");
let lang = $state(
	requested && Object.hasOwn(languages, requested)
		? requested
		: initialLocale(),
);
let index = $state(
	sizes.findIndex(([w, h]) => params.get("size") === `${w}x${h}`),
);
$effect(() => {
	const url = new URL(location.href);
	url.search = "";
	url.searchParams.set("scene", scene);
	if (index >= 0)
		url.searchParams.set("size", sizes[index].slice(0, 2).join("x"));
	if (portrait) url.searchParams.set("portrait", "1");
	if (!safe) url.searchParams.set("safe", "0");
	if (!fit) url.searchParams.set("fit", "0");
	url.searchParams.set("lang", lang);
	history.replaceState(null, "", url);
});
function choose(i: number) {
	index = index === i ? -1 : i;
	window.scrollTo(0, 0);
}
</script>
<main>
	<header>
		<h1>
			<img src="/icon-192.png" width="36" height="36" alt="">Tyrian 2000
			<span>모바일 UI</span>
		</h1>
		<nav aria-label="장면">
			{#each Object.entries(scenes) as [key, name]}
				<button
					type="button"
					aria-pressed={scene === key}
					onclick={() => (scene = key)}
				>
					{name}
				</button>
			{/each}
		</nav>
	</header>
	<section aria-label="표시 설정">
		<select aria-label="해상도" bind:value={index}>
			<option value={-1}>전체 해상도</option>
			{#each sizes as [w, h], i}
				<option value={i}>{portrait ? h : w} × {portrait ? w : h}</option>
			{/each}
		</select>
		<div class="switch">
			<button
				type="button"
				aria-pressed={!portrait}
				onclick={() => (portrait = false)}
			>
				가로
			</button>
			<button
				type="button"
				aria-pressed={portrait}
				onclick={() => (portrait = true)}
			>
				세로
			</button>
		</div>
		<select aria-label="언어" bind:value={lang}>
			{#each locales as id}
				<option value={id}>{languages[id].name}</option>
			{/each}
		</select>
		<label><input type="checkbox" bind:checked={safe}>안전 영역</label>
		<label><input type="checkbox" bind:checked={fit}>화면 맞춤</label>
	</section>
	<div class={["grid", { portrait, single: index !== -1 }]}>
		{#each index === -1 ? sizes : [sizes[index]] as [w, h, inset], i}
			<Viewport
				{scene}
				{lang}
				{fit}
				width={portrait ? h : w}
				height={portrait ? w : h}
				side={safe && !portrait ? inset : 0}
				bottom={safe && inset ? (portrait ? 34 : 21) : 0}
				expanded={index !== -1}
				choose={() => choose(index === -1 ? i : index)}
			/>
		{/each}
	</div>
</main>
<style>
main {
	max-width: 1560px;
	margin: auto;
	padding: 22px clamp(12px, 3vw, 44px) 56px;
	font:
		14px system-ui,
		sans-serif;
	color: #ece7dd;
	word-break: keep-all;
	color-scheme: dark;
}
header,
nav,
h1,
section,
.switch,
label {
	display: flex;
	align-items: center;
	gap: 10px;
	flex-wrap: wrap;
}
header {
	justify-content: space-between;
	padding-bottom: 18px;
	border-bottom: 1px solid #393534;
}
h1 {
	margin: 0;
	font: bold 22px system-ui;
	letter-spacing: -0.5px;
}
h1 span {
	font-size: 14px;
	color: #c9b393;
}
nav,
.switch {
	gap: 3px;
}
nav button,
.switch button,
select {
	padding: 8px 13px;
	border: 1px solid transparent;
	border-radius: 6px;
	font: inherit;
	background: transparent;
	color: #c4c1bc;
	cursor: pointer;
}
nav button:hover,
.switch button:hover {
	background: #302c26;
}
button[aria-pressed="true"] {
	background: #483822;
	color: #ffdaa3;
	border-color: #82613b;
}
select,
.switch {
	background: #222226;
	border-radius: 6px;
	color: #ece7dd;
}
section {
	gap: 12px 18px;
	padding: 18px 0;
}
label {
	cursor: pointer;
	gap: 6px;
}
input {
	accent-color: #dfad6b;
	width: 16px;
	height: 16px;
	margin: 0;
}
.grid {
	display: grid;
	grid-template-columns: repeat(2, minmax(0, 1fr));
	align-items: start;
	gap: 20px;
}
.grid.portrait {
	grid-template-columns: repeat(auto-fit, minmax(min(100%, 324px), 1fr));
}
.grid.single {
	grid-template-columns: minmax(0, 1100px);
	justify-content: center;
}
.grid.single.portrait {
	grid-template-columns: minmax(0, 768px);
}
@media (max-width: 980px) {
	.grid {
		grid-template-columns: minmax(0, 1fr);
	}
}
@media (max-width: 600px) {
	nav button,
	.switch button,
	select {
		padding: 8px;
	}
	section {
		gap: 10px;
	}
}
</style>
