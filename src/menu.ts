import type { Locale } from "./languages";
import { gameText, hasGamePack } from "./locale";

const scale = 3;
const width = 320 * scale;
const height = 200 * scale;

const sizes = [17, 12, 8];
export const referenceSize = 15 * 2;
const cache = new Map<string, ImageData>();
export function raster(
	label: string,
	font: number,
	align: "center" | "baseline" = "center",
) {
	const key = `${font}:${align}:${label}`;
	const cached = cache.get(key);
	if (cached) return cached;
	const canvas = document.createElement("canvas");
	const ratio = (sizes[font] * scale) / referenceSize;
	canvas.width = Math.ceil(width / ratio);
	canvas.height = referenceSize + 2;
	const ctx = canvas.getContext("2d");
	if (!ctx) throw Error("Canvas unavailable");
	ctx.font = `700 ${referenceSize}px D2Koding`;
	// Wrapped launcher text is drawn one word at a time. Use the same ascent
	// and descent for every word, including lowercase-only words.
	const metrics = ctx.measureText(
		align === "baseline" ? "Ag한" : label.replaceAll("~", ""),
	);
	const baseline = Math.round(
		(referenceSize +
			metrics.actualBoundingBoxAscent -
			metrics.actualBoundingBoxDescent) /
			2,
	);
	// Alpha stores glyph coverage, red stores Tyrian's inline highlight.
	let x = 0;
	for (const [index, run] of label.split("~").entries()) {
		ctx.fillStyle = index % 2 ? "#fff" : "#000";
		ctx.fillText(run, x, baseline);
		x += ctx.measureText(run).width;
	}
	const scaled = document.createElement("canvas");
	scaled.width = Math.max(1, Math.ceil(x * ratio));
	scaled.height = Math.round(canvas.height * ratio);
	const out = scaled.getContext("2d");
	if (!out) throw Error("Canvas unavailable");
	out.imageSmoothingEnabled = ratio < 1;
	out.drawImage(canvas, 0, 0, canvas.width * ratio, scaled.height);
	const image = out.getImageData(0, 0, scaled.width, scaled.height);
	if (cache.size >= 512) cache.clear();
	cache.set(key, image);
	return image;
}

function wrap(text: string, max: number) {
	const canvas = document.createElement("canvas");
	const ctx = canvas.getContext("2d");
	if (!ctx) throw Error("Canvas unavailable");
	ctx.font = `700 ${referenceSize}px D2Koding`;
	const limit = (max * referenceSize) / sizes[2];
	const lines: string[] = [];
	for (const paragraph of text.split("\n")) {
		let line = "";
		let length = 0;
		for (const char of paragraph) {
			const advance = char === "~" ? 0 : ctx.measureText(char).width;
			if (length + advance > limit) {
				const space = line.lastIndexOf(" ");
				const cut = space > line.length * 0.48 ? space + 1 : line.length;
				const row = line.slice(0, cut).trimEnd();
				lines.push(row);
				const carry = row.split("~").length % 2 === 0 ? "~" : "";
				line = carry + line.slice(cut);
				length = ctx.measureText(line.replaceAll("~", "")).width;
			}
			if (!length && char === " " && !paragraph.startsWith(" ")) continue;
			line += char;
			length += advance;
		}
		lines.push(line);
	}
	return lines;
}
export async function createMenu(canvas: HTMLCanvasElement, locale: Locale) {
	// Return zero to let SDL use its native English glyphs and formatting.
	if (!hasGamePack(locale))
		return {
			label: () => 0,
			cube: () => -1,
			paragraph: () => 0,
			present() {},
			copy() {},
			erase() {},
		};
	const strings = gameText(locale);
	const lines = new Map<string, string>();
	const translate = (text: string, help = false) =>
		lines.get(text) ?? strings.translate(text, help);

	await document.fonts.load(`700 ${referenceSize}px D2Koding`);
	canvas.width = width;
	canvas.height = height;
	const ctx = canvas.getContext("2d");
	if (!ctx) throw Error("Canvas unavailable");
	const frame = ctx.createImageData(width, height);
	const rgba = new Uint32Array(frame.data.buffer);
	// Zero is transparent. 256 is opaque black. Other values follow the live VGA palette.
	const pages = [
		new Uint16Array(width * height),
		new Uint16Array(width * height),
		new Uint16Array(width * height),
	];
	const occupied = pages.map(() => false);
	let visible = false;
	return {
		localized: true,
		cube(ep: number, index: number, slot: number, capacity: number) {
			const data = strings.cube(ep, index);
			if (!data) return -1;
			const id = `@c${slot}.`;
			const body = wrap(data.body, 147);
			if (body.length > capacity) throw Error(`Cube too long: ${ep}/${index}`);
			lines.set(`${id}t`, data.title);
			lines.set(`${id}h`, data.header);
			for (const [i, line] of body.entries())
				lines.set(`${id}${i}`, line || " ");
			return body.length;
		},
		paragraph(
			text: string,
			target: number,
			x: number,
			y: number,
			columns: number,
			spacing: number,
			hue: number,
			value: number,
		) {
			const translated = translate(text);
			if (!translated) return 0;
			const maxWidth = Math.min(319 - x, columns * 5);
			const rows = wrap(translated, maxWidth);
			const step = columns === 24 ? 9 : Math.max(8, spacing);
			for (const [i, line] of rows.entries()) {
				if (line)
					this.label("", 2, x, y + i * step, 0, hue, value, 1, target, line);
			}
			return 1;
		},
		copy(dst: number, src: number) {
			if (dst < 0) return;
			if (occupied[src]) pages[dst].set(pages[src]);
			else if (occupied[dst]) pages[dst].fill(0);
			occupied[dst] = !!occupied[src];
		},
		erase(target: number, x: number, y: number, w: number, h: number) {
			if (!occupied[target]) return;
			const left = Math.max(0, x * scale);
			const right = Math.min(width, (x + w) * scale);
			const bottom = Math.min(height, (y + h) * scale);
			for (let row = Math.max(0, y * scale); row < bottom; ++row) {
				pages[target].fill(0, row * width + left, row * width + right);
			}
		},
		label(
			text: string,
			font: number,
			x: number,
			y: number,
			align: number,
			hue: number,
			value: number,
			shadow: number,
			target: number,
			literal?: string,
		) {
			const translated =
				literal ?? translate(text, font === 2 && (y === 187 || y === 147));

			if (!translated) return 0;
			const image = raster(translated, font);
			const logicalWidth = Math.ceil(image.width / scale);
			if (target < 0) return logicalWidth;
			if (align === 1) x -= logicalWidth >> 1;
			if (align === 2) x -= logicalWidth;
			const page = pages[target];
			occupied[target] = true;
			const available = 320 - x;
			const painted = Math.min(image.width, Math.max(1, available * scale));
			// Menu fonts use -3/-1, small lists use +2/+4 or +4/+7.
			// Preserve those differences before clamping to the 16 VGA shades.
			const base =
				font !== 2
					? 17 + 2 * value
					: hue === 15
						? 7 + 2 * value
						: (hue < 2 ? 7 : 9) + value;
			const paint = (dx: number, dy: number, dark: boolean) => {
				for (let row = 0; row < image.height; row++) {
					const py = (y + dy) * scale + row;
					if (py < 0 || py >= height) continue;
					for (let col = 0; col < painted; col++) {
						const px = (x + dx) * scale + col;
						if (px < 0 || px >= width) continue;
						const offset =
							(row * image.width + Math.floor((col * image.width) / painted)) *
							4;
						const alpha = image.data[offset + 3];
						if (alpha < 85) continue;
						const light =
							base +
							(image.data[offset] ? 4 : 0) -
							Math.floor(row / (4 * scale)) -
							(alpha < 155 ? 2 : 0);
						page[py * width + px] = dark
							? 256
							: hue * 16 + Math.max(0, Math.min(hue === 15 ? 14 : 15, light));
					}
				}
			};
			if (shadow > 0) paint(shadow, shadow, true);
			if (shadow < 0)
				for (const offset of [shadow, -shadow]) {
					paint(offset, 0, true);
					paint(0, offset, true);
				}
			paint(0, 0, false);
			return logicalWidth;
		},
		present(
			palette: Uint32Array,
			source: number,
			x: number,
			y: number,
			w: number,
			h: number,
			cursorX: number,
			cursorY: number,
			cursor: Uint8Array | null,
		) {
			if (!occupied[source]) {
				if (visible) ctx.clearRect(0, 0, width, height);
				visible = false;
				return;
			}
			visible = true;
			canvas.style.width = `${(100 * w) / (w + 2 * x)}%`;
			canvas.style.height = `${(100 * h) / (h + 2 * y)}%`;
			const page = pages[source];
			for (let i = 0; i < page.length; i++) {
				const index = page[i];
				if (!index) {
					rgba[i] = 0;
					continue;
				}
				const rgb = index === 256 ? 0 : palette[index];
				rgba[i] =
					0xff000000 |
					((rgb >> 16) & 255) |
					(rgb & 0xff00) |
					((rgb & 255) << 16);
			}
			if (cursor) {
				for (let i = 0; i < cursor.length; i++) {
					if (!cursor[i]) continue;
					const px = (cursorX + (i % 24)) * scale;
					const py = (cursorY + Math.floor(i / 24)) * scale;
					if (px < 0 || px >= width || py < 0 || py >= height) continue;
					for (let r = 0; r < scale; r++) {
						const start = (py + r) * width + px;
						rgba.fill(0, start, start + scale);
					}
				}
			}
			ctx.putImageData(frame, 0, 0);
		},
	};
}
