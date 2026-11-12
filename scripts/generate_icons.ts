import sharp from 'sharp';
import * as fs from 'fs';
import * as path from 'path';

async function generate() {
  const root = process.cwd();
  const sourcePath = path.resolve(root, 'public/logo.png');
  const iconDir = path.resolve(root, 'public/icon');

  if (!fs.existsSync(iconDir)) {
    fs.mkdirSync(iconDir, { recursive: true });
  }

  const sizes = [16, 32, 48, 96, 128];
  for (const size of sizes) {
    const dest = path.join(iconDir, `${size}.png`);
    await sharp(sourcePath)
      .resize(size, size, { fit: 'contain' })
      .png({ quality: 100 })
      .toFile(dest);
    console.log(`Generated icon ${size}x${size} -> ${dest}`);
  }

  // Also generate public/logo.svg embedding the PNG
  const pngBase64 = fs.readFileSync(sourcePath).toString('base64');
  const svgContent = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="100%" height="100%">
  <image href="data:image/png;base64,${pngBase64}" width="512" height="512" />
</svg>`;
  fs.writeFileSync(path.resolve(root, 'public/logo.svg'), svgContent, 'utf-8');
  console.log('Updated public/logo.svg with new emblem.');
}

generate().catch((err) => {
  console.error(err);
  process.exit(1);
});
