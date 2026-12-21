// Decode the launcher artwork from the local Tyrian 2000 files.
import { readFileSync, writeFileSync } from "node:fs";
import { crc32, deflateSync } from "node:zlib";

const palette = readFileSync("opentyrian2000/data/palette.dat");
for (const [i, value] of palette.entries()) {
	palette[i] = (value << 2) | (value >> 4);
}
const shapes = readFileSync("opentyrian2000/data/tyrian.shp");
const pictures = readFileSync("opentyrian2000/data/tyrian.pic");

function uint32(value: number) {
	const bytes = Buffer.alloc(4);
	bytes.writeUInt32BE(value);
	return bytes;
}
function chunk(name: string, data: Buffer) {
	const payload = Buffer.concat([Buffer.from(name), data]);
	return Buffer.concat([uint32(data.length), payload, uint32(crc32(payload))]);
}

function writeImage(
	name: string,
	width: number,
	height: number,
	scale: number,
	colors: number,
	pixels: number[],
) {
	const w = width * scale;
	const h = height * scale;
	const rows = Buffer.alloc((1 + w * 4) * h);
	for (let y = 0; y < h; y++) {
		for (let x = 0; x < w; x++) {
			const index =
				pixels[Math.floor(y / scale) * width + Math.floor(x / scale)];
			if (index === undefined) continue;
			const rgb = palette.readUIntBE(colors * 768 + index * 3, 3);
			rows.writeUInt32BE(rgb * 256 + 255, y * (1 + w * 4) + 1 + x * 4);
		}
	}
	writeFileSync(
		`public/${name}.png`,
		Buffer.concat([
			Buffer.from("89504e470d0a1a0a", "hex"),
			chunk(
				"IHDR",
				Buffer.concat([uint32(w), uint32(h), Buffer.from([8, 6, 0, 0, 0])]),
			),
			chunk("IDAT", deflateSync(rows)),
			chunk("IEND", Buffer.alloc(0)),
		]),
	);
}

// Picture 4, palette 8 and the final logo positions from tyrian2.c.
const title: number[] = [];
let cursor = pictures.readUInt32LE(2 + 3 * 4);
while (title.length < 320 * 200) {
	const value = pictures.readUInt8(cursor++);
	if (value < 192) title.push(value);
	else {
		const color = pictures.readUInt8(cursor++);
		for (let i = 0; i < (value & 63); i++) title.push(color);
	}
}

function drawLogo(id: number, x: number, y: number) {
	const table = shapes.readUInt32LE(2 + 3 * 4);
	let offset = table + 2;
	for (let sprite = 0; sprite < shapes.readUInt16LE(table); sprite++) {
		if (!shapes.readUInt8(offset++)) continue;
		const width = shapes.readUInt16LE(offset);
		const size = shapes.readUInt16LE(offset + 4);
		offset += 6;
		if (sprite !== id) {
			offset += size;
			continue;
		}
		let pos = 0;
		for (let end = offset + size; offset < end; ) {
			const value = shapes.readUInt8(offset++);
			if (value === 255) pos += shapes.readUInt8(offset++);
			else if (value === 254) pos += width - (pos % width);
			else if (value === 253) pos++;
			else {
				title[(y + Math.floor(pos / width)) * 320 + x + (pos % width)] = value;
				pos++;
			}
		}
		return;
	}
	throw Error(`Missing logo sprite ${id}`);
}
drawLogo(146, 11, 4);
drawLogo(151, 155, 73);

// B157, centered in a 32-pixel square. Each tile is 12 × 14.
const icon: number[] = [];
const ships = shapes.readUInt32LE(2 + 12 * 4);
for (const row of [0, 1]) {
	for (const col of [0, 1]) {
		const tile = 157 + row * 19 + col;
		let offset = ships + shapes.readUInt16LE(ships + (tile - 1) * 2);
		let pos = (2 + row * 14) * 32 + 4 + col * 12;
		for (;;) {
			const run = shapes.readUInt8(offset++);
			if (run === 15) break;
			pos += run & 15;
			const count = run >> 4;
			if (!count) pos += 32 - 12;
			for (let i = 0; i < count; i++) icon[pos++] = shapes.readUInt8(offset++);
		}
	}
}
// Match the engine's default Scale2x filter, comparing displayed colors.
function scaleTitle() {
	const colors = title.map((index) =>
		palette.readUIntBE(8 * 768 + index * 3, 3),
	);
	const output: number[] = [];
	for (let i = 0; i < title.length; i++) {
		const left = i % 320 === 0 ? i : i - 1;
		const right = i % 320 === 319 ? i : i + 1;
		const up = i < 320 ? i : i - 320;
		const down = i >= title.length - 320 ? i : i + 320;
		const edge = colors[left] !== colors[right] && colors[up] !== colors[down];
		const start = Math.floor(i / 320) * 1280 + (i % 320) * 2;
		for (const [y, vertical] of [up, down].entries()) {
			for (const [x, horizontal] of [left, right].entries()) {
				const match = edge && colors[vertical] === colors[horizontal];
				output[start + y * 640 + x] = title[match ? vertical : i];
			}
		}
	}
	return output;
}
writeImage("title", 640, 400, 1, 8, scaleTitle());
writeImage("favicon", 32, 32, 1, 0, icon);
for (const size of [192, 512])
	writeImage(`icon-${size}`, 32, 32, size / 32, 0, icon);
