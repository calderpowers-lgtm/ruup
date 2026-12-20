import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const root = process.cwd();
const svg = fs.readFileSync(path.join(root, "public/brand/ruup-mark.svg"));

async function writePng(file, size) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  await sharp(svg).resize(size, size).png().toFile(file);
}

await writePng(path.join(root, "src/app/icon.png"), 512);
await writePng(path.join(root, "src/app/apple-icon.png"), 180);
await writePng(path.join(root, "public/icons/icon-192.png"), 192);
await writePng(path.join(root, "public/icons/icon-512.png"), 512);
await writePng(path.join(root, "public/favicon-32.png"), 32);
console.log("Generated RUUP icons");
