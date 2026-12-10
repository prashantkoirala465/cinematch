"use client";

const MAX_INPUT_BYTES = 8 * 1024 * 1024;
const TARGET_WIDTH = 720;
const TARGET_HEIGHT = 960;

/**
 * Crops an uploaded portrait to 3:4 and re-encodes it as a small JPEG so the
 * API can store it without shipping a multi-megabyte camera photo.
 */
export async function fileToPortraitDataUrl(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) {
    throw new Error("Choose a JPEG, PNG or WebP image.");
  }
  if (file.size > MAX_INPUT_BYTES) {
    throw new Error("That photo is larger than 8 MB.");
  }

  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement("canvas");
  canvas.width = TARGET_WIDTH;
  canvas.height = TARGET_HEIGHT;

  const context = canvas.getContext("2d");
  if (!context) throw new Error("Could not read that image.");

  const sourceRatio = bitmap.width / bitmap.height;
  const targetRatio = TARGET_WIDTH / TARGET_HEIGHT;

  let sourceWidth = bitmap.width;
  let sourceHeight = bitmap.height;
  let sourceX = 0;
  let sourceY = 0;

  if (sourceRatio > targetRatio) {
    sourceWidth = bitmap.height * targetRatio;
    sourceX = (bitmap.width - sourceWidth) / 2;
  } else {
    sourceHeight = bitmap.width / targetRatio;
    sourceY = (bitmap.height - sourceHeight) / 2;
  }

  context.drawImage(
    bitmap,
    sourceX,
    sourceY,
    sourceWidth,
    sourceHeight,
    0,
    0,
    TARGET_WIDTH,
    TARGET_HEIGHT,
  );
  bitmap.close();

  return canvas.toDataURL("image/jpeg", 0.82);
}
