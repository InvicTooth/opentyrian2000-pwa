import { defineConfig } from "cf/config";

export default defineConfig({
	worker: {
		name: "tyrian2000",
		compatibilityDate: "2026-12-15",
		workersDev: true,
	},
});
