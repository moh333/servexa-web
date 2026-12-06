/** Which part of the source to take and the size to draw it at. */
export interface EncodePlan {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
  width: number;
  height: number;
}

/**
 * The browser-side photo path, shared by visit photos and profile photos:
 * decode (turning it upright from its EXIF orientation), draw the planned
 * part at the planned size, re-encode as JPEG. Re-encoding also drops the
 * EXIF, location included. Null when the browser cannot decode the format
 * (HEIC outside Safari, say): the caller decides what to send instead.
 */
export async function encodeJpeg(
  file: Blob,
  plan: (width: number, height: number) => EncodePlan,
  quality: number,
): Promise<Blob | null> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    return null;
  }

  try {
    const { sx, sy, sw, sh, width, height } = plan(bitmap.width, bitmap.height);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    if (!context) {
      return null;
    }
    // A transparent PNG goes on white, not black
    context.fillStyle = '#ffffff'; // colour-literal-ok: JPEG has no alpha; flatten onto white before encoding
    context.fillRect(0, 0, width, height);
    context.drawImage(bitmap, sx, sy, sw, sh, 0, 0, width, height);
    return await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
  } finally {
    bitmap.close();
  }
}
