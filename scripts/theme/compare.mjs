// Compares two folders of screenshots made by capture.js.
//   node scripts/theme/compare.mjs <beforeDir> <afterDir>
// One line per picture: "name  changed=NN.NN%". A pixel counts when any channel differs by more
// than 12/255. Pictures over 0.10% get <afterDir>/<name>.diff.png with the changed pixels in
// magenta. Exit 1 if a picture is missing or its size differs.
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const CHANNEL = 12;
const DIFF_PICTURE_ABOVE = 0.1;

const [beforeDir, afterDir] = process.argv.slice(2);
if (!beforeDir || !afterDir) {
  console.error("Usage: node scripts/theme/compare.mjs <beforeDir> <afterDir>");
  process.exit(2);
}

const pictures = (dir) => fs.readdirSync(dir).filter((f) => f.endsWith(".png") && !f.endsWith(".diff.png"));
const raw = (file) => sharp(file, { limitInputPixels: false }).removeAlpha().raw().toBuffer({ resolveWithObject: true });

let failed = false;
const names = [...new Set([...pictures(beforeDir), ...pictures(afterDir)])].sort();
for (const name of names) {
  const a = path.join(beforeDir, name);
  const b = path.join(afterDir, name);
  const label = name.replace(/\.png$/, "");
  const missing = [a, b].find((f) => !fs.existsSync(f));
  if (missing) {
    console.log(`${label}  MISSING ${missing}`);
    failed = true;
    continue;
  }
  const [one, two] = await Promise.all([raw(a), raw(b)]);
  if (one.info.width !== two.info.width || one.info.height !== two.info.height) {
    console.log(`${label}  SIZE ${one.info.width}x${one.info.height} -> ${two.info.width}x${two.info.height}`);
    failed = true;
    continue;
  }
  const { width, height, channels } = one.info;
  const marked = Buffer.alloc(width * height * 3);
  let changed = 0;
  for (let p = 0; p < width * height; p++) {
    const i = p * channels;
    const differs = [0, 1, 2].some((c) => Math.abs(one.data[i + c] - two.data[i + c]) > CHANNEL);
    if (differs) changed++;
    for (let c = 0; c < 3; c++) marked[p * 3 + c] = differs ? [255, 0, 255][c] : two.data[i + c] >> 1;
  }
  const percent = (changed / (width * height)) * 100;
  console.log(`${label}  changed=${percent.toFixed(2)}%`);
  if (percent > DIFF_PICTURE_ABOVE) {
    await sharp(marked, { raw: { width, height, channels: 3 }, limitInputPixels: false }).png().toFile(path.join(afterDir, `${label}.diff.png`));
  }
}
process.exit(failed ? 1 : 0);
