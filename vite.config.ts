import { svelte } from "@sveltejs/vite-plugin-svelte";
import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
	build: {
		rolldownOptions: {
			input: ["index.html", "gallery.html", "src/gallery/frame.html"],
		},
	},
	plugins: [
		svelte({ configFile: false }),
		VitePWA({
			workbox: {
				navigateFallbackDenylist: [/^\/gallery(?:\.html)?(?:\?|$)/],
				ignoreURLParametersMatching: [
					/^(scene|size|portrait|safe|fit|lang)$/,
					/^utm_/,
					/^fbclid$/,
				],
				maximumFileSizeToCacheInBytes: 16 * 1024 * 1024,
				globPatterns: ["**/*.{js,css,html,wasm,data,woff2,png,txt,svg,ogg}"],
			},
			manifest: {
				name: "OpenTyrian 2000",
				short_name: "Tyrian",
				lang: "en",
				display: "standalone",
				theme_color: "#000000",
				background_color: "#000000",
				icons: [192, 512].map((n) => ({
					src: `/icon-${n}.png`,
					sizes: `${n}x${n}`,
					type: "image/png",
				})),
			},
		}),
	],
});
