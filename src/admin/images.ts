"use client";

// Photo work happens in the admin's browser: resizing, encoding and the share
// picture are all done on their device, then stored in Supabase Storage. Nothing
// here runs on Vercel.
import { wordmark } from "@/components/paths";
import { PHOTO_WIDTHS, photoUrl } from "@/lib/site";
import { supabase } from "./supabase";
import type { PhotoRow } from "./types";

const BUCKET = "nn-photos";
const YEAR = "31536000";

type Encoded = { ext: "webp" | "jpg"; type: string };

let encoding: Promise<Encoded> | null = null;

/** WebP where the browser can make it (smaller files), JPEG otherwise (older Safari). */
function pickEncoding() {
  encoding ??= new Promise<Encoded>((resolve) => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 2;
    canvas.toBlob(
      (blob) => resolve(blob?.type === "image/webp" ? { ext: "webp", type: "image/webp" } : { ext: "jpg", type: "image/jpeg" }),
      "image/webp",
      0.8,
    );
  });
  return encoding;
}

function canvasOf(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("This browser can't process photos. Try Chrome or Safari.");
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = "high";
  return { canvas, context };
}

/** Halves the size in steps before the last resize, which keeps fine detail sharp. */
function scaled(source: CanvasImageSource, sourceWidth: number, sourceHeight: number, width: number) {
  let current: CanvasImageSource = source;
  let currentWidth = sourceWidth;
  let currentHeight = sourceHeight;
  while (currentWidth / 2 >= width) {
    const step = canvasOf(Math.round(currentWidth / 2), Math.round(currentHeight / 2));
    step.context.drawImage(current, 0, 0, step.canvas.width, step.canvas.height);
    current = step.canvas;
    currentWidth = step.canvas.width;
    currentHeight = step.canvas.height;
  }
  const height = Math.max(1, Math.round((sourceHeight * width) / sourceWidth));
  const out = canvasOf(width, height);
  out.context.drawImage(current, 0, 0, width, height);
  return out.canvas;
}

function toBlob(canvas: HTMLCanvasElement, type: string, quality: number) {
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Couldn't encode the photo"))), type, quality),
  );
}

async function decode(file: Blob) {
  try {
    return await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new Error("This file isn't a photo this browser can open. Use a JPG, PNG or WebP.");
  }
}

export type PreparedPhoto = {
  ext: "webp" | "jpg";
  width: number;
  height: number;
  blur: string;
  files: Array<{ width: number; blob: Blob }>;
};

/** Makes the three stored sizes (480, 960 and 1600 wide) and the blurred preview. */
export async function preparePhoto(file: File): Promise<PreparedPhoto> {
  const bitmap = await decode(file);
  try {
    const { ext, type } = await pickEncoding();
    const files: PreparedPhoto["files"] = [];
    for (const width of PHOTO_WIDTHS) {
      const target = Math.min(width, bitmap.width);
      const canvas = scaled(bitmap, bitmap.width, bitmap.height, target);
      files.push({ width, blob: await toBlob(canvas, type, width === 480 ? 0.72 : 0.8) });
    }
    const largest = Math.min(bitmap.width, 1600);
    const tiny = scaled(bitmap, bitmap.width, bitmap.height, 16);
    return {
      ext,
      width: largest,
      height: Math.round((bitmap.height * largest) / bitmap.width),
      blur: tiny.toDataURL(type, 0.4),
      files,
    };
  } finally {
    bitmap.close();
  }
}

/** Resizes, stores and records one photo at the end of a stay's list. */
export async function uploadPhoto(stayId: string, file: File, position: number, alt = ""): Promise<PhotoRow> {
  if (file.size > 40 * 1024 * 1024) throw new Error(`${file.name} is over 40 MB. Use a smaller photo.`);
  const prepared = await preparePhoto(file);
  const id = crypto.randomUUID();
  const path = `stays/${stayId}/${id}`;
  const storage = supabase().storage.from(BUCKET);
  const uploaded: string[] = [];
  try {
    for (const { width, blob } of prepared.files) {
      const name = `${path}-${width}.${prepared.ext}`;
      const { error } = await storage.upload(name, blob, { contentType: blob.type, cacheControl: YEAR, upsert: false });
      if (error) throw error;
      uploaded.push(name);
    }
    const row = {
      id,
      stay_id: stayId,
      position,
      path,
      ext: prepared.ext,
      width: prepared.width,
      height: prepared.height,
      blur: prepared.blur,
      alt,
    };
    const { data, error } = await supabase()
      .from("nn_photos")
      .insert(row)
      .select("id, stay_id, position, path, ext, width, height, blur, alt")
      .single();
    if (error) throw error;
    return data as PhotoRow;
  } catch (error) {
    if (uploaded.length) await storage.remove(uploaded);
    throw error;
  }
}

export function photoFiles(photo: Pick<PhotoRow, "path" | "ext">) {
  return PHOTO_WIDTHS.map((width) => `${photo.path}-${width}.${photo.ext}`);
}

/** Removes stored files. Failures are ignored: a stray file costs nothing and hurts nobody. */
export async function removeFiles(paths: string[]) {
  if (paths.length === 0) return;
  for (let start = 0; start < paths.length; start += 100) {
    await supabase().storage.from(BUCKET).remove(paths.slice(start, start + 100));
  }
}

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Couldn't load the cover photo"));
    image.src = src;
  });
}

/**
 * The 1200 × 630 picture WhatsApp, Facebook and others show when a stay's page
 * is shared: the cover photo, the stay's door plate and the logo, like the
 * originals made for the site.
 */
export async function makeShareImage(
  stay: { id: string; name: string; unit: string },
  cover: Pick<PhotoRow, "path" | "ext" | "width" | "height">,
) {
  const W = 1200;
  const H = 630;
  const { canvas, context: ctx } = canvasOf(W, H);
  const photo = await loadImage(photoUrl(cover, 1600));

  // Cover-fit the photo.
  const scale = Math.max(W / photo.naturalWidth, H / photo.naturalHeight);
  const drawWidth = photo.naturalWidth * scale;
  const drawHeight = photo.naturalHeight * scale;
  ctx.drawImage(photo, (W - drawWidth) / 2, (H - drawHeight) / 2, drawWidth, drawHeight);

  const ink = "#242529";
  const mustard = "#eeba3a";
  const family = getComputedStyle(document.body).fontFamily || "sans-serif";
  await Promise.all([document.fonts.load(`600 72px ${family}`), document.fonts.load(`500 28px ${family}`)]);

  // Logo tile, top right.
  const tile = 104;
  const tileX = W - 48 - tile;
  const tileY = 48;
  ctx.fillStyle = ink;
  ctx.fillRect(tileX, tileY, tile, tile);
  const pad = 16;
  const markScale = Math.min((tile - pad * 2) / wordmark.width, (tile - pad * 2) / wordmark.height);
  ctx.save();
  ctx.translate(
    tileX + (tile - wordmark.width * markScale) / 2,
    tileY + (tile - wordmark.height * markScale) / 2,
  );
  ctx.scale(markScale, markScale);
  ctx.fillStyle = mustard;
  const num = new Path2D(wordmark.num);
  ctx.fill(num, "evenodd");
  ctx.translate(0, wordmark.rowOffset);
  ctx.fill(num, "evenodd");
  ctx.translate(0, -wordmark.rowOffset);
  ctx.fill(new Path2D(wordmark.stays), "evenodd");
  ctx.restore();

  // Door plate, bottom left: the unit number in mustard and the name in white.
  const name = stay.name.toUpperCase();
  const unitFont = `600 76px ${family}`;
  const nameFont = `500 28px ${family}`;
  ctx.font = unitFont;
  const unitWidth = stay.unit ? ctx.measureText(stay.unit).width : 0;
  ctx.font = nameFont;
  ctx.letterSpacing = "4px";
  const nameWidth = ctx.measureText(name).width;
  const plateX = 48;
  const plateWidth = Math.min(W - 96, Math.max(unitWidth, nameWidth) + 64);
  const plateHeight = stay.unit ? 166 : 92;
  const plateY = H - 48 - plateHeight;
  ctx.fillStyle = ink;
  ctx.fillRect(plateX, plateY, plateWidth, plateHeight);
  ctx.textBaseline = "alphabetic";
  if (stay.unit) {
    ctx.letterSpacing = "2px";
    ctx.font = unitFont;
    ctx.fillStyle = mustard;
    ctx.fillText(stay.unit, plateX + 32, plateY + 94, plateWidth - 64);
  }
  ctx.letterSpacing = "4px";
  ctx.font = nameFont;
  ctx.fillStyle = "#ffffff";
  ctx.fillText(name, plateX + 32, plateY + plateHeight - 34, plateWidth - 64);

  const blob = await toBlob(canvas, "image/jpeg", 0.86);
  const path = `share/${stay.id}/${Date.now()}.jpg`;
  const { error } = await supabase()
    .storage.from(BUCKET)
    .upload(path, blob, { contentType: "image/jpeg", cacheControl: YEAR, upsert: false });
  if (error) throw error;
  return path;
}
