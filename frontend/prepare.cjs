const sharp = require("sharp");
const fs = require("node:fs/promises");
const photos = require("./photo-widths.json");

async function prepare() {
  sharp.concurrency(1);
  await fs.mkdir("public/compact", {recursive: true});
  await sharp("public/images/brand-logo.png").resize(300).webp({lossless:true}).toFile("public/compact/brand.webp");
  for (const [src, widths] of Object.entries(photos)) {
    const photo = sharp("public" + src);
    const {width} = await photo.metadata();
    if (width !== widths.at(-1)) throw new Error("Update photo-widths for " + src);
    for (const size of widths.slice(0,-1)) {
      await photo.clone().resize(size).webp({quality:83}).toFile("public/compact/" + size + "-" + src.split("/").pop());
    }
  }
}
prepare().catch(error => { console.error(error); process.exitCode = 1; });
