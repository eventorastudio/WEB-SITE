import { optimizeRaster } from '/shared/image-upload-optimizer.js?v=budget-1';

const imageUrls = new WeakMap();
const IMAGE_LIMITS = {
  logo: { maxEdge: 360, minEdge: 180, maxBytes: 64 * 1024 },
  photo: { maxEdge: 1080, minEdge: 540, maxBytes: 180 * 1024 },
};

export function displayImage(element, image) {
  const previous = imageUrls.get(element);
  if (previous) URL.revokeObjectURL(previous);
  imageUrls.delete(element);
  element.hidden = !image;
  if (!image) {
    element.removeAttribute('src');
    return;
  }
  const url = URL.createObjectURL(image);
  imageUrls.set(element, url);
  element.src = url;
}

export async function decodeImage(blob) {
  const url = URL.createObjectURL(blob);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    return image;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function canvasBlob(canvas, type, quality) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('No se pudo crear la imagen.')), type, quality);
  });
}

export async function prepareImage(file, logo = false) {
  if (!/^image\/(?:jpeg|png|webp|avif)$/.test(file.type) || !file.size || file.size > 10 * 1024 ** 2) {
    throw new Error('Agrega una imagen JPG, PNG, WebP o AVIF de hasta 10 MB.');
  }
  const image = await decodeImage(file).catch(() => {
    throw new Error('El navegador no pudo abrir esa imagen.');
  });
  if (!image.naturalWidth || image.naturalWidth * image.naturalHeight > 40_000_000) {
    throw new Error('La imagen tiene demasiados píxeles. Selecciona una de menor resolución.');
  }
  const result = await optimizeRaster({
    source: file,
    decoded: {
      width: image.naturalWidth,
      height: image.naturalHeight,
      draw: (context, width, height) => context.drawImage(image, 0, 0, width, height),
    },
    documentRef: document,
    ...IMAGE_LIMITS[logo ? 'logo' : 'photo'],
    allowJpeg: !logo || file.type === 'image/jpeg',
    preserveAlpha: logo && file.type !== 'image/jpeg',
  });
  if (!result) throw new Error('La imagen no cabe en el límite de guardado. Selecciona una de menor resolución.');
  return result.blob;
}
