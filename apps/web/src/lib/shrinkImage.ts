/** Longest side worth keeping for each place an image is shown. */
const MAX_SIDE = { avatar: 800, banner: 1800, post: 2048 } as const;

/**
 * Scale a photo down in the browser before uploading it.
 *
 * Phone photos are far larger than anything shown on the site, and some hosts
 * refuse requests over about 4 MB. Redrawing also drops the photo's metadata,
 * such as where it was taken. GIFs are left alone, because redrawing one would
 * lose its animation. Anything that goes wrong falls back to the original file.
 */
export async function shrinkImage(file: File, kind: keyof typeof MAX_SIDE): Promise<File> {
  if (file.type === "image/gif") return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, MAX_SIDE[kind] / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    // A browser that cannot write WebP gives a PNG here, which is also accepted.
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/webp", 0.85));
    // JPEGs always use the redrawn copy, since they are what carries metadata.
    if (!blob || (scale === 1 && blob.size >= file.size && file.type !== "image/jpeg")) return file;
    return new File([blob], "image", { type: blob.type });
  } catch {
    return file;
  }
}
