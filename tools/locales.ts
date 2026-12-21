import { existsSync, readdirSync } from "node:fs";

export const locales = readdirSync("locales").filter((name) =>
	existsSync(`locales/${name}/app.json`),
);
