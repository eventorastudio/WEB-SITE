// Prefers a full-size encode at a high quality, with downscaling as a fallback.
export async function optimizeRaster({
    source, decoded, documentRef, maxEdge, maxBytes, minEdge = 480,
    allowJpeg = source.type === 'image/jpeg', preserveAlpha = !allowJpeg
}) {
    const largest = Math.max(decoded.width, decoded.height);
    const withinDimensions = largest <= maxEdge;
    let best = withinDimensions && source.size <= maxBytes
        ? { blob: source, width: decoded.width, height: decoded.height }
        : null;
    if (best && source.size <= maxBytes * 0.33) return best;

    const canvas = documentRef.createElement('canvas');
    const context = canvas.getContext('2d', { alpha: preserveAlpha });
    if (!context) return best;
    const formats = allowJpeg ? ['image/webp', 'image/jpeg'] : ['image/webp', 'image/png'];
    const firstEdge = Math.min(largest, maxEdge);
    const smallest = Math.min(firstEdge, minEdge);
    try {
        for (let edge = firstEdge; edge >= smallest;) {
            const width = Math.max(1, Math.round(decoded.width * edge / largest));
            const height = Math.max(1, Math.round(decoded.height * edge / largest));
            canvas.width = width;
            canvas.height = height;
            if (!preserveAlpha) {
                context.fillStyle = '#ffffff';
                context.fillRect(0, 0, width, height);
            }
            context.imageSmoothingEnabled = true;
            context.imageSmoothingQuality = 'high';
            decoded.draw(context, width, height);

            for (const type of formats) {
                const qualities = type === 'image/png' ? [undefined] : [0.86, 0.76, 0.65];
                for (const quality of qualities) {
                    const blob = await new Promise(resolve => canvas.toBlob(resolve, type, quality));
                    if (!blob || blob.type !== type || blob.size === 0) break;
                    if (blob.size > maxBytes) continue;
                    if (best && blob.size >= best.blob.size) return best;
                    return { blob, width, height };
                }
            }
            if (best || edge === smallest) break;
            edge = Math.max(smallest, Math.floor(edge * 0.79));
        }
        return best;
    } finally {
        canvas.width = 1;
        canvas.height = 1;
    }
}
