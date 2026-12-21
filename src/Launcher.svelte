<script lang="ts">
import { tick } from "svelte";
import { type Locale, languages, locales, selectLocale } from "./languages";
import PixelText from "./PixelText.svelte";

let {
	locale = $bindable(),
	launch,
	busy,
	error,
}: {
	locale: Locale;
	launch: () => void;
	busy: boolean;
	error: string;
} = $props();
const repository = "https://github.com/InvicTooth/opentyrian2000-pwa";
const revision = import.meta.env.VITE_SOURCE_REVISION;
const source = revision ? `${repository}/tree/${revision}` : repository;
let ui = $derived(languages[locale]);
type Page = "home" | "language" | "changes" | "license";
let page = $state<Page>("home");
let selected = $state(0);
let panel: HTMLElement;
const options = ["start", "language", "changes", "license"] as const;

let audio: HTMLAudioElement;
let audible = $state(false);
let muted = false;

function playMusic() {
	if (busy || muted || document.hidden || !document.hasFocus() || !audio.paused)
		return;
	// Browsers can require a user gesture before the first play.
	void audio.play().catch(() => {});
}

function toggleMusic() {
	muted = !audio.paused;
	if (muted) audio.pause();
	else playMusic();
}

$effect(() => {
	const track = audio;
	if (busy) audio.pause();
	else playMusic();
	return () => track.pause();
});

function drawEdition(canvas: HTMLCanvasElement) {
	const logo = new Image();
	logo.onload = () => {
		canvas.getContext("2d")?.drawImage(logo, 0, 0, canvas.width, canvas.height);
	};
	logo.src = "/web-edition.svg";
}

async function open(next: Page) {
	const previous = page;
	page = next;
	selected =
		next === "language"
			? locales.indexOf(locale)
			: next === "home" && previous !== "home"
				? options.indexOf(previous)
				: 0;
	await tick();
	window.scrollTo(0, 0);
	const active = panel.querySelector<HTMLElement>(".active, .back");
	active?.focus({ preventScroll: true });
	if (next === "language") active?.scrollIntoView({ block: "nearest" });
}
function key(event: KeyboardEvent) {
	if (
		(event.target instanceof HTMLButtonElement &&
			!panel.contains(event.target)) ||
		busy ||
		event.altKey ||
		event.metaKey ||
		event.ctrlKey ||
		event.isComposing
	)
		return;
	playMusic();
	if (event.key === "Escape" && page !== "home") {
		event.preventDefault();
		open("home");
		return;
	}
	if (page !== "home" && page !== "language") return;
	const items = panel.querySelectorAll("button");
	if (event.key === "ArrowUp" || event.key === "ArrowDown") {
		event.preventDefault();
		selected =
			(selected + (event.key === "ArrowDown" ? 1 : -1) + items.length) %
			items.length;
		items[selected].focus();
	} else if (event.key === "Enter" || event.key === " ") {
		event.preventDefault();
		if (!event.repeat) items[selected].click();
	}
}
</script>

<svelte:window
	onkeydown={key}
	onfocus={playMusic}
	onblur={() => audio.pause()}
	onpagehide={() => audio.pause()}
	onpageshow={playMusic}
/>
<svelte:document
	onvisibilitychange={() => (document.hidden ? audio.pause() : playMusic())}
/>
<!-- biome-ignore lint/a11y/useMediaCaption: Instrumental background music with no dialogue or gameplay cues. -->
<audio
	bind:this={audio}
	src="/title.ogg"
	loop
	onplaying={() => (audible = true)}
	onpause={() => (audible = false)}
></audio>

<main
	bind:this={panel}
	onpointerup={playMusic}
	oncontextmenu={(event) => {
		if (page !== "home" && !(event.target instanceof HTMLAnchorElement)) {
			event.preventDefault();
			open("home");
		}
	}}
>
	{#if page === "home" || page === "language"}
		<div class="title">
			<h1><img src="/title.png" alt="Tyrian 2000" draggable="false"></h1>
			<canvas
				class="edition"
				aria-label="Web Edition"
				width="150"
				height="18"
				{@attach drawEdition}
			></canvas>
			<nav
				class={page === "language" ? "languages" : ""}
				aria-label={page === "home" ? "Tyrian 2000" : ui.language}
			>
				{#if page === "home"}
					{#each options as id, i}
						<button
							type="button"
							class={{ active: selected === i, primary: id === "start" }}
							disabled={busy}
							onfocus={() => (selected = i)}
							onpointermove={() => (selected = i)}
							onclick={() => (id === "start" ? launch() : open(id))}
						>
							<PixelText
								text={id === "start" && busy ? ui.loading : ui[id]}
								menu
								highlight={selected === i}
							/>
						</button>
					{/each}
				{:else}
					{#each [...locales, "back" as const] as id, i}
						<button
							type="button"
							class={{ active: selected === i }}
							onfocus={() => (selected = i)}
							onpointermove={() => (selected = i)}
							onclick={() => {
								if (id !== "back") {
									locale = id;
									selectLocale(id);
								}
								open("home");
							}}
						>
							<PixelText
								text={id === "back" ? ui.back : languages[id].name}
								menu
								highlight={selected === i}
							/>
						</button>
					{/each}
				{/if}
			</nav>
			{#if error}
				<p role="alert">{error}</p>
			{/if}
		</div>
	{:else}
		<article>
			<h1><PixelText text={ui[page]} highlight /></h1>
			<img class="ship" src="/ship.png" alt="" draggable="false">
			<div class="details">
				{#if page === "changes"}
					{#each ui.sections as [heading, description]}
						<section>
							<h2><PixelText text={heading} highlight /></h2>
							<p><PixelText text={description} /></p>
						</section>
					{/each}
				{:else}
					<section>
						<h2><PixelText text="OpenTyrian2000" highlight /></h2>
						<p>
							<PixelText
								text="© 2007–2013, 2015, 2022 The OpenTyrian Development Team"
							/><br><PixelText text="© 2022 Kaito Sinclaire" />
						</p>
						<p><PixelText text={ui.warranty} /></p>
						<a href="/engine/LICENSE.txt" target="_blank" rel="noreferrer"
							><PixelText text="GNU GPL v2" /></a
						>
						<a href={source} target="_blank" rel="noreferrer"
							><PixelText text={ui.source} /></a
						>
						<a href="/engine/NOTICES.txt" target="_blank" rel="noreferrer"
							><PixelText text={ui.notices} /></a
						>
					</section>
					<section>
						<h2><PixelText text="Tyrian 2000" highlight /></h2>
						<p>
							<PixelText
								text="© 1999 Eclipse Software / Stealth Productions, Inc."
							/>
						</p>
						<p><PixelText text={ui.data} /></p>
					</section>
					<a href="/fonts/D2Koding-OFL.txt" target="_blank" rel="noreferrer"
						><PixelText text={`${ui.font} · D2Koding · SIL OFL 1.1`} /></a
					>
				{/if}
			</div>
			<button type="button" class="back" onclick={() => open("home")}>
				<PixelText text={ui.back} />
			</button>
		</article>
	{/if}
</main>
<button
	class="music"
	type="button"
	aria-label={ui.music}
	aria-pressed={audible}
	onclick={toggleMusic}
>
	<svg
		viewBox="0 0 16 16"
		width="24"
		height="24"
		fill="currentColor"
		aria-hidden="true"
		shape-rendering="crispEdges"
	>
		<path d="M1 6h3V5h1V4h1V3h2v10H6v-1H5v-1H4v-1H1z" />
		{#if audible}
			<path
				d="M10 6h1v1h1v2h-1v1h-1zM12 4h1v1h1v1h1v4h-1v1h-1v1h-1v-2h1V6h-1z"
			/>
		{:else}
			<path d="M10 6h2v1h1V6h2v2h-1v1h1v2h-2v-1h-1v1h-2V9h1V8h-1z" />
		{/if}
	</svg>
</button>

<style>
main {
	min-height: 100dvh;
	display: grid;
	place-items: center;
	background: black;
	font:
		700 1rem / 1.24 D2Koding,
		monospace;
}
.title,
article {
	width: min(100%, 160dvh);
	container-type: inline-size;
	position: relative;
}
.title {
	height: min(100dvh, 75vw);
	min-height: 320px;
}
h1,
h2,
p {
	margin: 0;
	font: inherit;
}
.title h1 {
	position: absolute;
	inset: 0;
}
img,
.edition {
	display: block;
	image-rendering: pixelated;
	user-select: none;
}
h1 img {
	width: 100%;
	height: 100%;
}
.edition {
	position: absolute;
	width: 22%;
	left: 39%;
	bottom: 2%;
	filter: drop-shadow(0 2px 2px black);
}
nav {
	position: absolute;
	inset: 62% 0 7%;
	display: flex;
	flex-direction: column;
	align-items: center;
	justify-content: center;
}
button {
	border: 0;
	background: none;
	border-radius: 0;
	font-weight: 700;
}
nav button {
	font-size: clamp(21px, 3.4cqw, 5.2dvh);
	line-height: 1.12;
	flex: 1;
	max-height: 25%;
	padding: 0 0.38em;
	white-space: nowrap;
	color: #df9f53;
	touch-action: manipulation;
}
/* Keep the button as the tap target when focus redraws its pixel text. */
nav button :global(canvas),
nav button :global(span) {
	pointer-events: none;
}
@media (aspect-ratio > 1 / 1) {
	.languages {
		overflow-y: auto;
		overscroll-behavior: contain;
		justify-content: safe center;
	}
	.languages button {
		flex: 0 0 25%;
		min-height: 1.12em;
	}
}
nav button.active {
	color: #fff9c0;
}
nav button:focus-visible {
	outline: none;
}
nav button:disabled {
	cursor: wait;
}
[role="alert"] {
	position: absolute;
	bottom: 0;
	width: 100%;
	background: black;
	color: #ff9066;
	text-align: center;
}
article {
	min-height: min(100dvh, 75vw);
	display: grid;
	grid-template-columns: 30% 1fr;
	grid-template-rows: auto 1fr auto;
	padding: 1.4% 3%;
	border: 2px solid #09792d;
	color: #20ff5c;
	background:
		linear-gradient(90deg, transparent 29%, #000 31%),
		repeating-linear-gradient(90deg, #063b13 0 .2%, transparent .3% 4.8%), black;
	text-shadow: none;
}
article::before {
	content: "";
	position: absolute;
	inset: 0;
	background: repeating-linear-gradient(#073914 0 .3%, transparent .45% 7.6%);
	pointer-events: none;
}
article > * {
	position: relative;
}
article > h1:first-child {
	grid-column: 1 / -1;
	font-size: max(22px, 3.1cqw);
	color: #50ff83;
}
.ship {
	width: 94%;
	align-self: center;
}
.details {
	font-size: max(16px, 2.12cqw);
	display: flex;
	flex-direction: column;
	justify-content: space-evenly;
	gap: 0.8em;
	padding: 1em 0;
	word-break: keep-all;
	overflow-wrap: anywhere;
}
h2 {
	color: #a2ffb4;
	margin-bottom: 0.18em;
}
a {
	display: inline-block;
	align-self: flex-start;
	color: #90ffca;
	margin-right: 0.5em;
	text-decoration: none;
	border-bottom: 1px solid currentColor;
	padding: 0.25em 0;
}
.back {
	grid-column: 1 / -1;
	justify-self: center;
	font-size: max(20px, 2.7cqw);
	color: #50ff83;
	min-height: 44px;
	padding: 0 1em;
	text-shadow: inherit;
}
.back:hover,
a:hover {
	filter: brightness(1.5);
}
@media (max-aspect-ratio: 1 / 1) {
	.title {
		height: auto;
		min-height: 0;
	}
	.title h1 {
		position: static;
		aspect-ratio: 4 / 3;
	}
	.edition {
		position: static;
		width: 42%;
		margin: 3vw auto;
	}
	nav {
		position: static;
	}
	nav button {
		flex: none;
		font-size: clamp(23px, 5.5vw, 36px);
		min-height: 48px;
	}
	article {
		min-height: 100dvh;
		padding: 4vw;
		grid-template-columns: 1fr 21%;
		gap: 2vw;
	}
	article > h1:first-child {
		grid-column: 1;
		align-self: center;
		font-size: 6vw;
	}
	.ship {
		width: 100%;
		grid-column: 2;
		grid-row: 1;
	}
	.details {
		grid-column: 1 / -1;
		font-size: max(17px, 3.6vw);
		gap: 1.15em;
	}
}
.music {
	position: fixed;
	right: max(6px, env(safe-area-inset-right));
	bottom: max(6px, env(safe-area-inset-bottom));
	display: grid;
	place-items: center;
	width: 44px;
	height: 44px;
	background: #050507bf;
	border: 0;
	color: #c49a6d;
	touch-action: manipulation;
}
.music[aria-pressed="true"],
.music:hover {
	color: #ffe2a0;
}
</style>
