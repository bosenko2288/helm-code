// fork: turns a picture file into a small `data:image/` URL that fits in the sidebar layout.

// Stays under the size the layout accepts when it reads an icon back.
const MAX_DATA_URL_LENGTH = 38_000;
const SIZES = [64, 48, 32] as const;
const MAX_FILE_BYTES = 10 * 1024 * 1024;

/** Reads a picture from a `data:`, `blob:` or http(s) URL. */
export async function helmFileFromUrl(url: string): Promise<File> {
  // The page may not fetch() a data: URL (its policy has no data: in connect-src), so decode it here.
  const inline = /^data:([^;,]+)(;base64)?,(.*)$/s.exec(url);
  if (inline) {
    const [, type, base64, payload] = inline;
    const bytes = base64
      ? Uint8Array.from(atob(payload!), (char) => char.charCodeAt(0))
      : new TextEncoder().encode(decodeURIComponent(payload!));
    return new File([bytes], "favicon", { type: type! });
  }
  const readMedia = window.desktopBridge?.readMedia;
  // data: and blob: URLs are fetched here; only http(s) needs the desktop app to dodge CORS.
  if (/^https?:/i.test(url) && readMedia) {
    const media = await readMedia(url);
    if (!media || media.status < 200 || media.status >= 300 || media.data.length === 0) {
      throw new Error("Could not read the picture");
    }
    return new File([new Uint8Array(media.data)], "favicon", {
      type: media.mimeType.split(";")[0] ?? "",
    });
  }
  const response = await fetch(url);
  if (!response.ok) throw new Error("Could not read the picture");
  const blob = await response.blob();
  return new File([blob], "favicon", { type: blob.type });
}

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
