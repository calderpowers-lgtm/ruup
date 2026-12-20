import { demoPortrait } from "../demo-data";

export function starterPortraits(name: string, accent = "#39E879"): string[] {
  return [0, 1, 2, 3, 4].map((slot) =>
    demoPortrait(`${name.slice(0, 1)}${slot + 1}`, slot % 2 === 0 ? accent : "#F5F3EC"),
  );
}

function drawToJpeg(source: CanvasImageSource, width: number, height: number): string {
  const max = 720;
  const scale = Math.min(1, max / Math.max(width, height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Could not read that photo.");
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.72);
}

async function compressWithImageElement(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("Could not read that photo."));
      img.src = url;
    });
    return drawToJpeg(image, image.naturalWidth || image.width, image.naturalHeight || image.height);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function compressImageFile(file: File): Promise<string> {
  if (file.type === "image/svg+xml") {
    const text = await file.text();
    return `data:image/svg+xml;utf8,${encodeURIComponent(text)}`;
  }
  try {
    const bitmap = await createImageBitmap(file);
    const dataUrl = drawToJpeg(bitmap, bitmap.width, bitmap.height);
    bitmap.close();
    return dataUrl;
  } catch {
    return compressWithImageElement(file);
  }
}
