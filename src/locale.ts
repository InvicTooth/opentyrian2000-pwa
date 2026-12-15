import en from "../locales/en/app.json";
import ko from "../locales/ko/app.json";
export const languages = { ko, en };
export type Locale = keyof typeof languages;
const preference = "tyrian.locale";
export function initialLocale(): Locale {
	const saved = localStorage.getItem(preference);
	return saved && Object.hasOwn(languages, saved)
		? (saved as Locale)
		: hasKoreanPack
			? "ko"
			: "en";
}
export function selectLocale(locale: Locale) {
	document.documentElement.lang = locale;
	localStorage.setItem(preference, locale);
}

type Cube = { title: string; header: string; body: string };
const files = import.meta.glob("../locales/*/*.json", {
	eager: true,
	import: "default",
});
export const hasKoreanPack = Boolean(files["../locales/ko/interface.json"]);
function catalog<T>(locale: Locale, file: string) {
	return files[`../locales/${locale}/${file}.json`] as T;
}
const normalize = (s: string) =>
	s.replaceAll("~", "").trim().replace(/\s+/g, " ");

// Never rewrite game state, save names or commands. Look up translations at paint time.
export function gameText(locale: Locale) {
	const lookup = new Map<string, string>();
	const messages = new Map<string, string>();
	const add = (src: string, dest: string, table = lookup) => {
		if (!src || !dest || src === dest) return;
		const key = normalize(src);
		if (key && !table.has(key)) table.set(key, dest);
	};
	type Sections = Record<string, Record<string, string>>;
	for (const file of ["interface", "items", "engine", "levels"]) {
		const original = catalog<Sections>("en", file);
		const translated = catalog<Sections>(locale, file);
		for (const [section, records] of Object.entries(original)) {
			if (["codes", "sndmast", "config"].includes(section)) continue;
			for (const [key, src] of Object.entries(records))
				add(
					src,
					translated[section]?.[key],
					section === "hints" ? messages : lookup,
				);
		}
	}
	for (const file of ["stages", "credits"]) {
		const original = catalog<string[]>("en", file),
			translated = catalog<string[]>(locale, file);
		for (const [i, src] of original.entries())
			add(
				src.slice(file === "credits" ? 1 : 0),
				translated[i]?.slice(file === "credits" ? 1 : 0),
			);
	}
	const ui = catalog<Record<string, string[]>>("en", "interface");
	const prefixNames = [
		ui.misc[24],
		ui.misc[42],
		ui.misc[43],
		ui.misc[63],
		ui.short[1],
		ui.short[2],
		ui.short[6],
		ui.short[7],
		ui.timed[0],
		ui.misc[48],
		ui.misc[49],
	];
	const prefixes = [...lookup]
		.filter(
			([key]) =>
				prefixNames.includes(key) ||
				key.endsWith(":") ||
				key.endsWith(" %d") ||
				key.endsWith(" %s"),
		)
		.map(([k, v]) => [k.replace(/ %[ds]$/, ""), v.replace(/ %[ds]$/, "")]);
	return {
		cube(ep: number, id: number) {
			return catalog<Record<string, Cube>>(locale, `cubes${ep}`)?.[id];
		},
		translate(text: string, help = false) {
			const key = normalize(text);
			if (help && messages.has(key)) return messages.get(key);
			const exact = lookup.get(key);
			if (exact) return exact;
			const page = key.match(/^Page (\d+) of (\d+)$/);
			if (page) return `${lookup.get("Page")} ${page[1]} / ${page[2]}`;
			const rank = key.match(/^#(\d+): (\d+)$/);
			if (rank)
				return lookup
					.get("#%d: %d")
					?.replace("%d", rank[1])
					.replace("%d", rank[2]);
			const music = key.match(/^(\d+) (.+)$/);
			if (music && lookup.has(music[2]))
				return `${music[1]} ${lookup.get(music[2])}`;
			for (const [prefix, value] of prefixes)
				if (key.startsWith(`${prefix} `)) {
					const suffix = key.slice(prefix.length + 1);
					return `${value} ${lookup.get(suffix) ?? suffix}`;
				}
		},
	};
}
