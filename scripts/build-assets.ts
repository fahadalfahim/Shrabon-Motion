import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const ARTIFACT_DIR = "C:\\Users\\fardi\\.gemini\\antigravity\\brain\\dfabcb23-b1c3-410c-911d-6a0c171e9161";
const PUBLIC_DIR = path.resolve(process.cwd(), "public");

const IMAGES: Array<{ src: string; dest: string; width: number }> = [
  { src: "hero_car_1796403779240.jpg", dest: "images/hero-car.webp", width: 1920 },
  { src: "axio_main_clean_1796403796167.jpg", dest: "images/cars/axio-main.webp", width: 1440 },
  { src: "axio_interior_1796403812806.jpg", dest: "images/cars/axio-interior.webp", width: 1440 },
  { src: "premio_main_refined_1796403806759.jpg", dest: "images/cars/premio-main.webp", width: 1440 },
  { src: "premio_interior_1796403829474.jpg", dest: "images/cars/premio-interior.webp", width: 1440 },
  { src: "noah_main_clean_1796403804254.jpg", dest: "images/cars/noah-main.webp", width: 1440 },
  { src: "noah_interior_1796403815993.jpg", dest: "images/cars/noah-interior.webp", width: 1440 },
  { src: "outlander_main_1796403777930.jpg", dest: "images/cars/outlander-main.webp", width: 1440 },
  { src: "outlander_interior_1796403814640.jpg", dest: "images/cars/outlander-interior.webp", width: 1440 },
];

async function generateAppIcon(size: number, outFile: string, maskable = false) {
  const padding = maskable ? Math.round(size * 0.16) : Math.round(size * 0.1);
  const iconSize = size - padding * 2;
  const svgMark = fs.readFileSync(path.join(PUBLIC_DIR, "icons/logo-mark.svg"), "utf8");
  const markPng = await sharp(Buffer.from(svgMark)).resize(iconSize, iconSize).png().toBuffer();

  const bgSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">
    <defs>
      <radialGradient id="bg" cx="25%" cy="15%" r="85%">
        <stop offset="0%" stop-color="#1E1E22" />
        <stop offset="55%" stop-color="#0B0B0D" />
        <stop offset="100%" stop-color="#050506" />
      </radialGradient>
    </defs>
    <rect width="${size}" height="${size}" fill="url(#bg)" ${maskable ? "" : `rx="${Math.round(size * 0.22)}"`} />
    ${maskable ? "" : `<rect x="2" y="2" width="${size - 4}" height="${size - 4}" rx="${Math.round(size * 0.21)}" fill="none" stroke="rgba(255,255,255,0.22)" stroke-width="2" />`}
  </svg>`;

  await sharp(Buffer.from(bgSvg))
    .composite([{ input: markPng, left: padding, top: padding }])
    .png()
    .toFile(path.join(PUBLIC_DIR, outFile));
}

async function main() {
  fs.mkdirSync(path.join(PUBLIC_DIR, "images/cars"), { recursive: true });
  fs.mkdirSync(path.join(PUBLIC_DIR, "icons"), { recursive: true });

  for (const item of IMAGES) {
    const srcPath = path.join(ARTIFACT_DIR, item.src);
    const destPath = path.join(PUBLIC_DIR, item.dest);
    await sharp(srcPath)
      .resize({ width: item.width, withoutEnlargement: true })
      .webp({ quality: 86 })
      .toFile(destPath);
    console.log("Converted:", item.dest);
  }

  await generateAppIcon(512, "icons/icon-512.png", false);
  await generateAppIcon(512, "icons/icon-maskable-512.png", true);
  await generateAppIcon(192, "icons/icon-192.png", false);
  await generateAppIcon(180, "icons/apple-touch-icon.png", false);
  await generateAppIcon(32, "icons/favicon-32.png", false);
  console.log("Generated PWA icons cleanly.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
