export interface CompressOptions {
  maxWidth: number;
  maxHeight: number;
  maxBytes: number;
  preserveAlpha?: boolean;
}

export interface CompressResult {
  dataUrl: string;
  bytes: number;
  width: number;
  height: number;
}

/** Limite prudente par document Firestore (la limite dure est 1 048 576 octets) */
export const FIRESTORE_DOC_SAFE_LIMIT_BYTES = 900 * 1024;

export function estimateJsonBytes(obj: unknown): number {
  try {
    return new Blob([JSON.stringify(obj)]).size;
  } catch {
    return JSON.stringify(obj || {}).length;
  }
}

export function formatKb(bytes: number): string {
  return `${Math.max(1, Math.round(bytes / 1024))} Ko`;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Impossible de lire le fichier image."));
    reader.readAsDataURL(file);
  });
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Format d'image non pris en charge."));
    img.src = src;
  });
}

function dataUrlByteSize(dataUrl: string): number {
  const commaIdx = dataUrl.indexOf(",");
  if (commaIdx === -1) return dataUrl.length;
  const base64 = dataUrl.slice(commaIdx + 1);
  return Math.ceil((base64.length * 3) / 4);
}

/**
 * Compresse une image en WebP côté navigateur pour l'enregistrer directement
 * dans un document Firestore (sans Firebase Storage).
 */
export async function compressImageToDataUrl(
  file: File,
  options: CompressOptions
): Promise<CompressResult> {
  if (!file.type.startsWith("image/")) {
    throw new Error("Veuillez sélectionner un fichier image valide (PNG, JPG, WebP ou SVG).");
  }

  // Conserver les SVG légers tels quels (idéal pour les logos vectoriels)
  if (file.type === "image/svg+xml") {
    const dataUrl = await readFileAsDataUrl(file);
    const bytes = dataUrlByteSize(dataUrl);
    if (bytes > options.maxBytes) {
      throw new Error(
        `Le logo SVG fait ${formatKb(bytes)} (max recommandé : ${formatKb(options.maxBytes)}). Simplifiez-le ou importez un PNG.`
      );
    }
    return { dataUrl, bytes, width: options.maxWidth, height: options.maxHeight };
  }

  const rawDataUrl = await readFileAsDataUrl(file);
  const img = await loadImageElement(rawDataUrl);

  const scale = Math.min(
    1,
    options.maxWidth / Math.max(1, img.naturalWidth || img.width),
    options.maxHeight / Math.max(1, img.naturalHeight || img.height)
  );

  let width = Math.max(1, Math.round((img.naturalWidth || img.width) * scale));
  let height = Math.max(1, Math.round((img.naturalHeight || img.height) * scale));

  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Impossible d'initialiser le compresseur Canvas.");
  }

  const qualities = [0.82, 0.72, 0.62, 0.5, 0.4];
  const candidateMimes = options.preserveAlpha
    ? ["image/webp", "image/png"]
    : ["image/webp", "image/jpeg"];

  for (let pass = 0; pass < 3; pass++) {
    canvas.width = width;
    canvas.height = height;
    ctx.clearRect(0, 0, width, height);
    if (!options.preserveAlpha) {
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(0, 0, width, height);
    }
    ctx.drawImage(img, 0, 0, width, height);

    for (const mime of candidateMimes) {
      if (mime === "image/png") {
        const dataUrl = canvas.toDataURL("image/png");
        const bytes = dataUrlByteSize(dataUrl);
        if (bytes <= options.maxBytes) {
          return { dataUrl, bytes, width, height };
        }
        continue;
      }

      for (const q of qualities) {
        const dataUrl = canvas.toDataURL(mime, q);
        if (!dataUrl.startsWith(`data:${mime}`)) continue;
        const bytes = dataUrlByteSize(dataUrl);
        if (bytes <= options.maxBytes) {
          return { dataUrl, bytes, width, height };
        }
      }
    }

    // Réduire légèrement les dimensions si toujours trop lourd
    width = Math.max(120, Math.round(width * 0.78));
    height = Math.max(80, Math.round(height * 0.78));
  }

  // Ultime tentative WebP / JPEG basse qualité
  canvas.width = width;
  canvas.height = height;
  ctx.drawImage(img, 0, 0, width, height);
  const fallbackUrl = canvas.toDataURL(
    options.preserveAlpha ? "image/webp" : "image/jpeg",
    0.35
  );
  const fallbackBytes = dataUrlByteSize(fallbackUrl);

  if (fallbackBytes > options.maxBytes * 1.35) {
    throw new Error(
      `Image trop lourde même compressée (${formatKb(fallbackBytes)}). Essayez une image plus simple ou une URL.`
    );
  }

  return { dataUrl: fallbackUrl, bytes: fallbackBytes, width, height };
}
