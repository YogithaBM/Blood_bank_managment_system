import sharp from "sharp";
import { access, readdir, rename, rm, unlink, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const imageDirectory = join(projectRoot, "public", "images");
const maxWidth = 1000;
const maxBytes = 150_000;
const qualities = [88, 84, 80, 76, 72, 68, 64, 60, 56, 52, 48, 44, 40, 36, 32];
const widths = [1000, 900, 800, 700, 600, 500];
const imageJobs = [
  { name: "step-collect", crop: null },
  { name: "step-test", crop: "right-42-percent" },
  { name: "step-issue", crop: "top-28-percent" },
];
const extensionPattern = /\.(?:jpe?g|png|webp)$/i;

function imageBaseName(filename) {
  let baseName = filename;
  while (extensionPattern.test(baseName)) {
    baseName = baseName.replace(extensionPattern, "");
  }
  return baseName;
}

async function exists(path) {
  try {
    await access(path);
    return true;
  } catch (error) {
    if (error.code === "ENOENT") return false;
    throw error;
  }
}

function cropFor(job, width, height) {
  if (job.crop === "right-42-percent") {
    const left = Math.floor(width * 0.58);
    return { left, top: 0, width: width - left, height };
  }
  if (job.crop === "top-28-percent") {
    return { left: 0, top: 0, width, height: Math.max(1, Math.floor(height * 0.28)) };
  }
  return null;
}

async function prepare(job, sourcePath, outputPath, temporaryPath) {
  const { data: orientedImage, info } = await sharp(sourcePath)
    .rotate()
    .toBuffer({ resolveWithObject: true });

  if (!info.width || !info.height) {
    throw new Error(`Could not read dimensions for ${job.name}`);
  }

  const crop = cropFor(job, info.width, info.height);
  let result;

  for (const width of widths) {
    const outputWidth = Math.min(width, maxWidth);
    for (const quality of qualities) {
      let image = sharp(orientedImage);
      if (crop) image = image.extract(crop);

      const buffer = await image
        .resize({ width: outputWidth, withoutEnlargement: true })
        .jpeg({ quality, mozjpeg: true })
        .toBuffer();

      if (buffer.length < maxBytes) {
        result = { buffer, quality };
        break;
      }
    }
    if (result) break;
  }

  if (!result) {
    throw new Error(`Could not encode ${job.name} below ${maxBytes} bytes`);
  }

  const outputInfo = await sharp(result.buffer).metadata();
  if (!outputInfo.width || outputInfo.width > maxWidth) {
    throw new Error(`${job.name} exceeds the ${maxWidth}px maximum width`);
  }

  await writeFile(temporaryPath, result.buffer, { flag: "wx" });
  console.log(
    `${job.name}: ${outputInfo.width}x${outputInfo.height}, quality ${result.quality}, ${result.buffer.length} bytes`
  );
}

async function main() {
  const files = await readdir(imageDirectory, { withFileTypes: true });
  const entries = [];

  for (const job of imageJobs) {
    const matches = files.filter(
      (file) => file.isFile() && imageBaseName(file.name) === job.name
    );
    if (matches.length !== 1) {
      throw new Error(
        `Expected exactly one original for ${job.name}; found ${matches.length}`
      );
    }

    const sourcePath = join(imageDirectory, matches[0].name);
    const outputPath = join(imageDirectory, `${job.name}.jpg`);
    const temporaryPath = join(imageDirectory, `.${job.name}.prepared.tmp`);

    if (await exists(outputPath)) {
      throw new Error(`Output already exists; refusing to overwrite ${outputPath}`);
    }
    if (await exists(temporaryPath)) {
      throw new Error(`Temporary output already exists: ${temporaryPath}`);
    }

    entries.push({ job, sourcePath, outputPath, temporaryPath });
  }

  const prepared = [];
  try {
    for (const entry of entries) {
      await prepare(entry.job, entry.sourcePath, entry.outputPath, entry.temporaryPath);
      prepared.push(entry);
    }
  } catch (error) {
    await Promise.all(
      entries.map((entry) => rm(entry.temporaryPath, { force: true }))
    );
    throw error;
  }

  const committed = [];
  try {
    for (const entry of prepared) {
      await rename(entry.temporaryPath, entry.outputPath);
      committed.push(entry);
    }
  } catch (error) {
    await Promise.all(
      committed.map((entry) => rm(entry.outputPath, { force: true }))
    );
    await Promise.all(
      prepared.map((entry) => rm(entry.temporaryPath, { force: true }))
    );
    throw error;
  }

  for (const entry of prepared) {
    await unlink(entry.sourcePath);
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
