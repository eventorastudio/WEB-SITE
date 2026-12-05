const imageUrls = new WeakMap();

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
  const max = logo ? 360 : 1000;
  const scale = Math.min(1, max / Math.max(image.naturalWidth, image.naturalHeight));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
  const context = canvas.getContext('2d');
  if (!logo) {
    context.fillStyle = '#fcf7eb';
    context.fillRect(0, 0, canvas.width, canvas.height);
  }
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvasBlob(canvas, logo ? 'image/png' : 'image/jpeg', .82);
}
