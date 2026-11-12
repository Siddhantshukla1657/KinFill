import sharp from 'sharp';
import * as fs from 'fs';
import * as path from 'path';

async function generate() {
  const root = process.cwd();
  const svgPath = path.resolve(root, 'public/logo.svg');
  const iconDir = path.resolve(root, 'public/icon');

  if (!fs.existsSync(iconDir)) {
    fs.mkdirSync(iconDir, { recursive: true });
  }

  const svgBuffer = fs.readFileSync(svgPath);

  const sizes = [16, 32, 48, 96, 128];
  for (const size of sizes) {
    const dest = path.join(iconDir, `${size}.png`);
    await sharp(svgBuffer)
      .resize(size, size, { fit: 'contain' })
      .png({ quality: 100 })
      .toFile(dest);
    console.log(`Generated icon ${size}x${size} -> ${dest}`);
  }
}

generate().catch((err) => {
  console.error(err);
  process.exit(1);
});
