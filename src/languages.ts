import type en from "../locales/en/app.json";

const packs = import.meta.glob<typeof en>("../locales/*/app.json", {
	eager: true,
	import: "default",
});
export const languages = Object.fromEntries(
	Object.entries(packs).map(([path, ui]) => [path.split("/")[2], ui]),
);
export type Locale = string;
export const locales = Object.keys(languages);
const preference = "tyrian.locale";

function parseLocale(tag: string) {
	try {
		return new Intl.Locale(tag.replaceAll("_", "-"));
	} catch {
		return undefined;
	}
}

export function initialLocale(): Locale {
	const saved = localStorage.getItem(preference);
	if (saved && Object.hasOwn(languages, saved)) return saved;

	const available = locales.map((id) => ({ id, tag: parseLocale(id) }));
	const preferred = navigator.languages?.length
		? navigator.languages
		: [navigator.language];
	for (const name of preferred) {
		const requested = parseLocale(name);
		if (!requested) continue;
		const variants = available.filter(
			({ tag }) => tag?.language === requested.language,
		);
		const script = requested.maximize().script;
		const match =
			variants.find(({ tag }) => tag?.baseName === requested.baseName) ??
			variants.find(
				({ tag }) => tag?.baseName === `${requested.language}-${script}`,
			) ??
			variants.find(({ tag }) => tag?.baseName === requested.language) ??
			variants.find(({ tag }) => tag?.maximize().script === script);
		if (match) return match.id;
	}
	return "en";
}

export function selectLocale(locale: Locale) {
	localStorage.setItem(preference, locale);
}
