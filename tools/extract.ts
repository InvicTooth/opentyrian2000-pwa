import assert from "node:assert/strict";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { locales } from "./locales";

const read = (file: string) => readFileSync(`opentyrian2000/data/${file}`);
const checking = process.argv.includes("--check");
const translations = locales.filter((locale) => locale !== "en");
const json = (locale: string, name: string) =>
	JSON.parse(readFileSync(`locales/${locale}/${name}.json`, "utf8"));
function compare(src: unknown, dst: unknown, path: string) {
	if (typeof src === "string") {
		if (typeof dst !== "string" || (src.trim() && !dst.trim()))
			throw Error(`Missing translation: ${path}`);
		const placeholders = (text: string) =>
			text.match(/%[-\d.]*l?[sudfc]/g) ?? [];
		assert.deepEqual(placeholders(dst), placeholders(src), path);
		if (src.includes("~")) assert.ok(dst.includes("~"), path);
		for (const line of dst.split("\n"))
			assert.equal(line.split("~").length % 2, 1, path);
		if (path.startsWith("exit."))
			assert.equal(dst.replace(/[가-힣]/g, "xx").length, src.length, path);
		return;
	}
	if (!src || !dst || typeof src !== "object" || typeof dst !== "object")
		throw Error(`Invalid entry: ${path}`);
	assert.equal(Array.isArray(src), Array.isArray(dst), path);
	assert.deepEqual(Object.keys(src).sort(), Object.keys(dst).sort(), path);
	for (const [key, v] of Object.entries(src))
		compare(v, Reflect.get(dst, key), `${path}.${key}`);
}
function save(name: string, data: unknown) {
	if (checking) {
		assert.deepEqual(
			json("en", name),
			data,
			`Source changed; regenerate ${name}.json`,
		);
		for (const locale of translations) {
			if (existsSync(`locales/${locale}/${name}.json`))
				compare(data, json(locale, name), name);
		}
	} else
		writeFileSync(
			`locales/en/${name}.json`,
			`${JSON.stringify(data, null, "\t")}\n`,
		);
}
if (checking)
	for (const locale of translations)
		compare(json("en", "app"), json(locale, "app"), "app");
// helptext.c: one encrypted Pascal string per record. Characters are CP437.
const high =
	"ÇüéâäàåçêëèïîìÄÅÉæÆôöòûùÿÖÜ¢£¥₧ƒáíóúñÑªº¿⌐¬½¼¡«»░▒▓│┤╡╢╖╕╣║╗╝╜╛┐└┴┬├─┼╞╟╚╔╩╦╠═╬╧╨╤╥╙╘╒╓╫╪┘┌█▄▌▐▀αßΓπΣσµτΦΘΩδ∞φε∩≡±≥≤⌠⌡÷≈°∙·√ⁿ²■ ";
function decode(b: Buffer) {
	return b
		.toString("latin1")
		.replace(/[\x80-\xff]/g, (c) => high[c.charCodeAt(0) - 128]);
}
function strings(file: string) {
	const b = read(file),
		h = file === "tyrian.hdt";
	const records: string[] = [];
	const end = h ? b.readUInt32LE() : b.length;
	const key = [204, 129, 63, 255, 71, 19, 25, 62, 1, 99];
	for (let i = h ? 4 : 0; i < end; ) {
		const n = b[i++],
			s = b.subarray(i, i + n);
		if (s.length !== n || i + n > end)
			throw Error(`${file} invalid record ${i}`);
		for (let j = n - 1; j >= 0; j--)
			s[j] ^= key[j % key.length] ^ (j ? s[j - 1] : 0);
		records.push(decode(s));
		i += n;
	}
	return records;
}
// The engine numbers cubes by file order, even when a printed ID is repeated.
for (let ep = 1; ep <= 5; ep++) {
	const records = strings(`cubetxt${ep}.dat`);
	const markers = records.flatMap((s, i) => (s.startsWith("*") ? [i] : []));
	const cubes: Record<string, { title: string; header: string; body: string }> =
		{};
	for (let n = 1; n < markers.length; n++) {
		const block = records.slice(markers[n - 1] + 1, markers[n]);
		if (!block.length) continue;
		const [title, header = "", ...body] = block;
		cubes[n] = { title, header, body: body.join("\n") };
	}
	save(`cubes${ep}`, cubes);
}
const sections =
	"help planets misc short keys title events topics hints hangar upgrade options pause detail speed episodes difficulty modes twoPlayer devices network arcade ranks limited joystick buttons superShips codes destructHelp destructWeapons destructModes shipInfo superMenu timed setupMusic setupMusicHelp setupSound setupSoundHelp setupDetailHelp setupMenu setupHelp soundCards dma dmaHelp mouse license scores teams ordering superText".split(
		" ",
	);
const hdt = strings("tyrian.hdt");
const headers = hdt.flatMap((s, i) =>
	s.startsWith("** ") && !s.endsWith(" **") ? [i] : [],
);
if (headers.length !== sections.length) throw Error(String(headers));
const ui: Record<string, string[]> = {};
sections.forEach((key, i) => {
	const end = headers[i + 1];
	ui[key] = hdt.slice(headers[i] + 1, end === undefined ? hdt.length : end - 1);
});
save("interface", ui);
save("credits", strings("tyrian.cdt"));
const items: Record<string, string[]> = {};
for (const f of ["tyrian.hdt", "tyrian4.lvl", "tyrian5.lvl"]) {
	const b = read(f);
	const offset =
		f === "tyrian.hdt"
			? b.readUInt32LE()
			: b.readUInt32LE(2 + 4 * (b.readUInt16LE() - 1));
	let pos = offset + 14 + 1638 * 80;
	// episodes.c JE_loadItemDat: byte count and 30-byte padded name at each record start.
	for (const [key, count, stride] of [
		["ports", 61, 82],
		["specials", 55, 37],
		["generators", 7, 37],
		["ships", 19, 41],
		["options", 38, 86],
		["shields", 12, 37],
	] as const) {
		const names = Array.from({ length: count }, () => {
			const len = b[pos];
			if (len > 30) throw Error(`${f} ${key} ${pos}`);
			const name = decode(b.subarray(pos + 1, pos + 1 + len)).trimEnd();
			pos += stride;
			return name;
		});
		if (!items[key]) items[key] = names;
		else if (JSON.stringify(items[key]) !== JSON.stringify(names))
			items[`${f}.${key}`] = names;
	}
}
save("items", items);
const levels: Record<string, Record<string, string>> = {};
const names = new Set<string>();
for (let ep = 1; ep <= 5; ep++) {
	const records = strings(`levels${ep}.dat`);
	const lines: Record<string, string> = {};
	for (let i = 0; i < records.length; i++) {
		const line = records[i];
		if (line.startsWith("]L")) names.add(line.slice(13, 22).trim());
		if (line.startsWith("]I")) {
			i += 9;
			continue;
		}
		if (
			/^ (Ship|WeapF|WeapR|Engine|Power|Opt1|Opt2|Armor|Shield) +[0-9]/.test(
				line,
			)
		)
			continue;
		if (!line.trim() || /^[*#\]]/.test(line)) continue;
		lines[i] = line;
	}
	levels[ep] = lines;
	names.add(
		decode(read(`demo.${ep}`).subarray(1, 11))
			.replaceAll("\0", "")
			.trim(),
	);
}
save("levels", levels);
save("stages", [...names]);
const exit = Buffer.from(read("exitmsg.bin").filter((_, i) => i % 2 === 0));
save(
	"exit",
	Array.from({ length: 25 }, (_, i) =>
		decode(exit.subarray(i * 80, (i + 1) * 80)).trimEnd(),
	),
);
// Source literals shown by the port, including format strings, in declaration order.
// Skip developer diagnostics, asset paths, config keys and the commented DOS code.
function literals(file: string) {
	const source = readFileSync(`opentyrian2000/src/${file}.c`, "utf8").replace(
		/^\s*#include.*$/gm,
		"",
	);
	const tokens = source.matchAll(
		/\/\*[\s\S]*?\*\/|\/\/[^\n]*|'(?:\\.|[^'\\\n])'|"((?:\\.|[^"\\\n])*)"/g,
	);
	return [...tokens].flatMap((m) =>
		m[1] && !m[1].includes("\\n") && /[A-Za-z]/.test(m[1]) ? [m[1]] : [],
	);
}
const engine: Record<string, string[]> = {};
for (const file of [
	"opentyr",
	"xmas",
	"game_menu",
	"mainint",
	"tyrian2",
	"destruct",
	"jukebox",
	"video",
	"video_scale",
	"network",
	"musmast",
	"sndmast",
	"config",
	"joystick",
]) {
	const raw = literals(file);
	const start: Record<string, string> = {
		destruct: "Custom",
		joystick: " AX %d%c",
	};
	const list = start[file] ? raw.slice(raw.indexOf(start[file])) : raw;
	engine[file] = list.filter(
		(v) =>
			!(
				/^(r|wb|rb|w|demorec\.%d|demo\.%d|%s|%d|%lu|%s%d|%s %s|%s %s %s|%s %d|%s %lu|%s %u|%d %s|%d\.%d|%s %d%%|%2\.3f)$/.test(
					v,
				) || /\.(dat|lvl|shp|cfg|sav|exe|pcx|hdt|mus|anm|cdt|pic|snd)$/.test(v)
			),
	);
	if (file === "config") engine[file] = engine[file].slice(0, 16);
	if (file !== "musmast" && file !== "sndmast")
		engine[file] = [...new Set(engine[file])];
}
save("engine", engine);
