// fork: turns a picture file into a small `data:image/` URL that fits in the sidebar layout.

// Stays under the size the layout accepts when it reads an icon back.
const MAX_DATA_URL_LENGTH = 38_000;
const SIZES = [64, 48, 32] as const;
const MAX_FILE_BYTES = 10 * 1024 * 1024;

export async function helmIconFromFile(file: File): Promise<string> {
  if (!file.type.startsWith("image/") || file.size > MAX_FILE_BYTES) {
    throw new Error("Not a picture, or too large");
  }
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const width = image.naturalWidth > 0 ? image.naturalWidth : 64;
    const height = image.naturalHeight > 0 ? image.naturalHeight : 64;
    for (const size of SIZES) {
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      const context = canvas.getContext("2d");
      if (!context) break;
      const scale = Math.min(size / width, size / height);
      const drawWidth = width * scale;
      const drawHeight = height * scale;
      context.drawImage(
        image,
        (size - drawWidth) / 2,
        (size - drawHeight) / 2,
        drawWidth,
        drawHeight,
      );
      for (const type of ["image/png", "image/webp"] as const) {
        const data = canvas.toDataURL(type, 0.85);
        if (data.startsWith("data:image/") && data.length <= MAX_DATA_URL_LENGTH) return data;
      }
    }
    throw new Error("Picture is too detailed to shrink");
  } finally {
    URL.revokeObjectURL(url);
  }
}
