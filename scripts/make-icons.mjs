import { mkdir } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const out = join(root, "assets", "images");

const NAVY = "#0E1B2C";
const MINT = "#34D399";

const mark = (shield, ticks) => `
  <path d="M512 232 L752 322 V512 C752 662 648 770 512 812 C376 770 272 662 272 512 V322 Z" fill="${shield}"/>
  <g fill="none" stroke="${ticks}" stroke-width="50" stroke-linecap="round" stroke-linejoin="round">
    <path d="M352 516 L424 588 L556 440"/>
    <path d="M500 566 L522 588 L668 424"/>
  </g>`;

const svg = (body, background = "") =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">${background}${body}</svg>`;

const scaled = (body, scale) =>
  `<g transform="translate(512 512) scale(${scale}) translate(-512 -512)">${body}</g>`;

const files = {
  "icon.png": svg(mark(MINT, NAVY), `<rect width="1024" height="1024" fill="${NAVY}"/>`),
  "android-icon-background.png": svg("", `<rect width="1024" height="1024" fill="${NAVY}"/>`),
  "android-icon-foreground.png": svg(scaled(mark(MINT, NAVY), 0.72)),
  "android-icon-monochrome.png": svg(scaled(mark("#FFFFFF", "#000000"), 0.72)),
  "splash-icon.png": svg(mark(MINT, NAVY)),
  "favicon.png": svg(mark(MINT, NAVY), `<rect width="1024" height="1024" rx="200" fill="${NAVY}"/>`),
};

let sharp;
try {
  sharp = (await import("sharp")).default;
} catch {
  console.warn("make-icons: sharp is not installed, so the app icons were not generated");
  process.exit(0);
}

await mkdir(out, { recursive: true });
for (const [name, source] of Object.entries(files)) {
  const size = name === "favicon.png" ? 48 : 1024;
  await sharp(Buffer.from(source)).resize(size, size).png().toFile(join(out, name));
}
console.log(`make-icons: wrote ${Object.keys(files).length} icons to assets/images`);
