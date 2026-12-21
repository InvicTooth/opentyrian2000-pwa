<script lang="ts">
import { onDestroy } from "svelte";
import type { languages } from "./languages";
import { sprite } from "./pad-art";

let { canvas, ui }: { canvas: HTMLCanvasElement; ui: typeof languages.en } =
	$props();
type Mode = "menu" | "flight" | "overlay";
type Action = "back" | "ok" | "rear" | "both" | "fire";
const keys = { back: "Escape", ok: "Enter", rear: "Slash" };
// Tyrian button slots 0, 1+2 and 3. The upper nibble is left/right/up/down.
const shots = { fire: 1, both: 6, rear: 8, back: 256 };
const arrows = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"];
const physical = new Set<string>();
let screen = $state<Mode>("menu");
let held = $state<Record<number, Action>>({});
let locks = $state(0);
let pending = 0;
let stick: number | undefined;
let x = $state(0),
	y = $state(0);
let direction = 0;
const pressed = (action: Action) => Object.values(held).includes(action);
const actions = $derived<Action[]>(
	screen === "flight"
		? ["back", "rear", "both", "fire"]
		: screen === "overlay"
			? ["back", "ok"]
			: ["back", "rear", "ok"],
);

export function track(code: string) {
	physical.add(code);
}
export function forget(code: string) {
	physical.delete(code);
}
function send(code: string, down: boolean) {
	if (!canvas || physical.has(code)) return;
	canvas.dispatchEvent(
		new KeyboardEvent(down ? "keydown" : "keyup", {
			code,
			key: code === "Slash" ? "/" : code,
			cancelable: true,
		}),
	);
}

export function read() {
	if (screen !== "flight") return 0;
	const bits =
		direction |
		locks |
		pending |
		(pressed("fire") ? shots.fire : 0) |
		(pressed("both") ? shots.both : 0);
	pending = 0;
	return bits;
}
function start(id: number, action: Action) {
	const first = !pressed(action);
	held[id] = action;
	if (!first) return;
	if (screen === "flight" && action !== "ok") pending |= shots[action];
	else if (action in keys) send(keys[action as keyof typeof keys], true);
}
function release(id: number, cancel = false) {
	const action = held[id];
	if (!action) return;
	delete held[id];
	if (pressed(action)) return;
	if (screen === "flight" && action !== "ok") {
		if (cancel) pending &= ~shots[action];
	} else if (action in keys) send(keys[action as keyof typeof keys], false);
}
function toggleLock(bit: number) {
	locks ^= bit;
	canvas.focus({ preventScroll: true });
}
function stop(e: PointerEvent) {
	release(e.pointerId, e.type !== "pointerup");
}
function move(next: number) {
	if (screen !== "flight") {
		arrows.forEach((code, i) => {
			const bit = 16 << i;
			if ((direction ^ next) & bit) send(code, Boolean(next & bit));
		});
	}
	direction = next;
}
function drag(e: PointerEvent) {
	if (e.pointerId !== stick) return;
	const box = (e.currentTarget as HTMLElement).getBoundingClientRect();
	const dx = ((e.clientX - box.left) / box.width) * 2 - 1,
		dy = ((e.clientY - box.top) / box.height) * 2 - 1;
	const distance = Math.hypot(dx, dy);
	const ratio = 18 / Math.max(0.67, distance);
	x = Math.round(dx * ratio);
	y = Math.round(dy * ratio);
	if (distance < 0.2) {
		move(0);
		return;
	}
	const diagonal = screen === "flight" ? 0.414 : 1;
	let mask = 0;
	if (Math.abs(dx) >= Math.abs(dy) * diagonal) mask |= dx < 0 ? 16 : 32;
	if (Math.abs(dy) > Math.abs(dx) * diagonal) mask |= dy < 0 ? 64 : 128;
	move(mask);
}
function center(e?: PointerEvent) {
	if (e && e.pointerId !== stick) return;
	stick = undefined;
	x = y = 0;
	move(0);
}
function clear() {
	center();
	for (const id of Object.keys(held)) release(Number(id), true);
	pending = 0;
}
export function mode(next: Mode) {
	clear();
	if (next === "menu") locks = 0;
	screen = next;
}
export function reset() {
	for (const code of [...physical]) {
		physical.delete(code);
		send(code, false);
	}
	clear();
	locks = 0;
}
onDestroy(reset);
</script>

<div class="pad" data-mode={screen}>
	<button
		class="stick"
		type="button"
		aria-label={ui.move}
		onpointerdown={(e) => {
			if (stick !== undefined || e.button !== 0) return;
			e.preventDefault();
			stick = e.pointerId;
			e.currentTarget.setPointerCapture(stick);
			drag(e);
		}}
		onpointermove={drag}
		onpointerup={center}
		onpointercancel={center}
		onlostpointercapture={center}
	>
		<canvas
			width="72"
			height="72"
			aria-hidden="true"
			{@attach (node) => sprite(node, "base")}
		></canvas>
		<canvas
			class="knob"
			width="32"
			height="32"
			aria-hidden="true"
			{@attach (node) => sprite(node, "knob")}
			style:left={`${((36 + x) * 100) / 72}%`}
			style:top={`${((36 + y) * 100) / 72}%`}
		></canvas>
	</button>
	<div class="cluster">
		{#each actions as action (action + screen)}
			{const bit = $derived(
				action === "both" || action === "fire" ? shots[action] : 0,
			)}
			{const locked = $derived(Boolean(locks & bit))}
			<div
				class={["slot", { ok: action === "ok", wide: screen === "overlay" }]}
			>
				<button
					type="button"
					data-action={action}
					aria-label={action === "back" && screen === "flight"
						? ui.combat
						: ui[action]}
					class={{ pressed: pressed(action) || locked }}
					onpointerdown={(e) => {
						if (e.button !== 0) return;
						e.preventDefault();
						e.currentTarget.setPointerCapture(e.pointerId);
						start(e.pointerId, action);
					}}
					onpointerup={stop}
					onpointercancel={stop}
					onlostpointercapture={stop}
					onclick={(e) => {
						if (!e.detail) {
							start(-1, action);
							release(-1);
						}
					}}
				>
					<canvas
						aria-hidden="true"
						width={action === "ok" || screen === "overlay" ? 80 : 40}
						height={bit || action === "ok" ? 40 : 24}
						{@attach (node) => sprite(node, action)}
					></canvas>
				</button>
				{#if bit}
					<button
						type="button"
						class="lock"
						aria-pressed={locked}
						aria-label={action === "fire" ? ui.fireLock : ui.bothLock}
						onpointerdown={(e) => {
							if (e.button !== 0) return;
							e.preventDefault();
							e.currentTarget.setPointerCapture(e.pointerId);
						}}
						onpointerup={(e) => {
							if (
								e.currentTarget.hasPointerCapture(e.pointerId) &&
								document.elementFromPoint(e.clientX, e.clientY) ===
									e.currentTarget
							)
								toggleLock(bit);
						}}
						onclick={(e) => {
							if (!e.detail) toggleLock(bit);
						}}
					>
						{#key locked}
							<canvas
								width="20"
								height="20"
								aria-hidden="true"
								{@attach (node) => sprite(node, locked ? "lock" : "unlock")}
							></canvas>
						{/key}
					</button>
				{/if}
			</div>
		{/each}
	</div>
</div>
<style>
.pad {
	display: none;
}
@media (pointer: coarse), (max-width: 700px) {
	.pad {
		display: flex;
		position: absolute;
		bottom: var(--deck-bottom);
		left: var(--gutter);
		right: var(--gutter);
		justify-content: space-between;
		align-items: center;
		--size: var(--side);
		pointer-events: none;
	}
	button {
		background: none;
		position: relative;
		border: none;
		border-radius: 0;
		padding: 0;
		pointer-events: auto;
		touch-action: none;
		-webkit-tap-highlight-color: transparent;
		display: grid;
		place-items: center;
		width: 100%;
		height: 100%;
	}
	button:active {
		transform: none;
	}
	.stick,
	.cluster {
		width: var(--size);
		height: var(--size);
	}
	canvas {
		position: absolute;
		width: 100%;
		height: 100%;
		image-rendering: pixelated;
		pointer-events: none;
	}
	.knob {
		width: 44.44%;
		height: 44.44%;
		transform: translate(-50%, -50%);
		filter: drop-shadow(0 4px 2px #000a);
	}
	.cluster {
		display: grid;
		grid-template-columns: 1fr 1fr;
		grid-template-rows: 1fr 1.6fr;
		gap: 6px;
		align-content: center;
	}
	.slot {
		position: relative;
		min-height: 0;
		min-width: 0;
	}
	.wide,
	.ok {
		grid-column: span 2;
	}
	.slot:not(.ok, .wide):has(.lock) > button:first-child {
		height: calc(100% - 10px);
	}
	.lock {
		position: absolute;
		right: -3px;
		bottom: -3px;
		width: clamp(36px, calc(var(--size) * 0.24), 46px);
		aspect-ratio: 1;
		height: auto;
	}
	.lock canvas {
		width: 88%;
		height: 88%;
	}
	.pressed canvas,
	.lock[aria-pressed="true"] canvas {
		filter: brightness(1.28) saturate(0.8);
	}
	.pressed:not(.lock) {
		transform: translateY(2px);
	}
	@media not all and (min-aspect-ratio: 4 / 3) {
		.pad {
			--size: var(--deck);
			left: 5%;
			right: 5%;
		}
	}
}
</style>
