// Draw at sprite resolution. CSS scales this bitmap together with the hit target.
export type Sprite =
	| "base"
	| "knob"
	| "back"
	| "ok"
	| "rear"
	| "fire"
	| "both"
	| "lock"
	| "unlock";
const bronze = [
	"#17130f",
	"#30271f",
	"#504235",
	"#796550",
	"#ac9578",
	"#d9c9af",
];
const brass = [
	"#211912",
	"#433327",
	"#675039",
	"#93734f",
	"#bfa176",
	"#ead5af",
];
export function sprite(canvas: HTMLCanvasElement, type: Sprite) {
	const ctx = canvas.getContext("2d");
	if (!ctx) return;
	const w = canvas.width,
		h = canvas.height,
		c = w / 2;
	function rect(
		x: number,
		y: number,
		width: number,
		height: number,
		color: string,
	) {
		if (!ctx) return;
		ctx.fillStyle = color;
		ctx.fillRect(x, y, width, height);
	}
	function rim(
		inset: number,
		colors: string[],
		light: number,
		shade: number,
		corner: number,
	) {
		const size = h - inset * 2;
		for (let y = 0; y < size; y++) {
			const cut = Math.max(0, corner - Math.min(y, size - 1 - y));
			const left = inset + cut,
				right = w - left;
			rect(
				left,
				inset + y,
				right - left,
				1,
				colors[y < size / 2 ? light : shade],
			);
			if (y > 0 && y < size - 1) {
				rect(left, inset + y, 1, 1, colors[light]);
				rect(right - 1, inset + y, 1, 1, colors[shade]);
			}
		}
	}
	function ring(r: number, colors: string[], light: number, shade: number) {
		for (let y = -r; y < r; y++) {
			const span = Math.round(Math.sqrt(r * r - (y + 0.5) ** 2));
			const mid = Math.max(-span, Math.min(span, -y));
			rect(c - span, c + y, mid + span, 1, colors[light]);
			rect(c + mid, c + y, span - mid, 1, colors[shade]);
		}
	}
	function disc(r: number, p: string[]) {
		ring(r, p, 1, 0);
		ring(r - 1, p, 5, 2);
		ring(r - 2, p, 4, 1);
		ring(r - 4, p, 3, 2);
		ring(r - 5, p, 2, 3);
		ring(r - 6, p, 1, 1);
	}
	if (type === "base") {
		disc(c, bronze);
		ring(c - 7, bronze, 0, 0);
		ring(c - 10, bronze, 2, 1);
		ring(c - 11, bronze, 1, 1);
		for (let i = 0; i < 8; i++) {
			ctx.save();
			ctx.translate(c, c);
			ctx.rotate(((i >> 1) * Math.PI) / 2);
			if (i % 2) {
				rect(-21, -21, 3, 3, bronze[0]);
				rect(-20, -20, 1, 1, bronze[5]);
			} else {
				for (let r = 0; r < 5; r++)
					rect(-r - 1, -c + 2 + r, 2 * r + 2, 1, brass[r === 4 ? 3 : 5]);
				rect(-2, -c + 7, 4, 3, brass[4]);
				rect(-1, -c + 12, 2, 5, bronze[3]);
			}
			ctx.restore();
		}
		return;
	}
	if (type === "knob") {
		disc(c, brass);
		ring(c - 6, bronze, 3, 2);
		ring(c - 7, bronze, 2, 2);
		for (let y = -5; y <= 5; y += 2) rect(c - 5, c + y, 10, 1, bronze[1]);
		ring(4, brass, 1, 4);
		ring(3, brass, 4, 3);
		rect(c - 1, c - 2, 2, 1, brass[5]);
		return;
	}
	const lock = type === "lock" || type === "unlock";
	const p =
		type === "fire" || type === "ok" || type === "lock" ? brass : bronze;
	rim(0, bronze, 2, 0, 4);
	rim(1, p, 5, 2, 3);
	rim(2, p, 4, 1, 3);
	rim(3, p, 3, 2, 2);
	rim(4, p, 1, 1, 2);
	if (lock) {
		const open = type === "unlock",
			x = open ? c - 1 : c - 4;
		const ink = open ? p[5] : p[0];
		if (!open) rim(3, p, 4, 4, 2);
		rect(x + 1, 3, 6, 2, ink);
		rect(x, 4, 2, 6, ink);
		rect(x + 6, 4, 2, open ? 3 : 6, ink);
		rect(c - 5, 9, 10, 7, open ? p[4] : p[1]);
		rect(c - 5, 9, 10, 1, ink);
		rect(c - 1, 11, 2, 3, open ? p[0] : p[5]);
		return;
	}
	for (let y = 6; y < h - 5; y += 2) rect(5, y, w - 10, 1, p[0]);
	const hi = p[5],
		lo = p[4];
	if (type === "back") {
		// A hooked arrow to distinguish Back from leftward steering.
		for (let i = 0; i < 7; i++) rect(c - 10 + i, 11 - i, 1, 1 + 2 * i, hi);
		rect(c - 3, 9, 10, 4, hi);
		rect(c + 6, 10, 3, 3, hi);
		rect(c + 7, 12, 3, 5, lo);
		rect(c + 4, 16, 5, 2, lo);
		return;
	}
	if (type === "ok") {
		for (let i = 0; i < 22; i++) {
			const y = i < 7 ? 18 + i : 31 - i;
			rect(c - 11 + i, y, 2, 6, lo);
			rect(c - 11 + i, y, 2, 3, hi);
		}
		return;
	}
	if (type === "rear") {
		for (const side of [0, 1]) {
			ctx.save();
			ctx.translate(c, h / 2);
			if (side) ctx.rotate(Math.PI);
			rect(-11, -6, 9, 2, lo);
			rect(-11, -5, 2, 10, lo);
			for (let i = 0; i < 4; i++) rect(-14 + i, 3 + i, 8 - 2 * i, 1, hi);
			ctx.restore();
		}
		for (let i = 0; i < 14; i++)
			rect(c + 2 - Math.floor(i / 2), 5 + i, 2, 1, hi);
	} else {
		for (const dx of type === "both" ? [-6, 6] : [0]) {
			const x = c + dx;
			rect(x - 1, 7, 2, 8, hi);
			rect(x - 2, 10, 4, 4, lo);
			rect(x - 3, 16, 6, 9, p[3]);
			rect(x - 2, 15, 4, 8, lo);
			rect(x - 1, 15, 2, 6, hi);
			rect(x - 5, 20, 2, 6, lo);
			rect(x + 3, 20, 2, 6, lo);
			rect(x - 2, 26, 4, 2, hi);
			if (type === "fire") {
				for (const n of [-1, 1]) {
					rect(x + n * 7 - 1, 12, 2, 6, lo);
					rect(x + n * 7 - 1, 12, 2, 3, hi);
				}
			}
		}
	}
}
