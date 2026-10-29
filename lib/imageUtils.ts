// Photos are saved inside the club's Firestore document (1 MB limit per
// document), so shrink them to a small JPEG data URL first.
const MAX_BYTES = 300_000; // per image, leaves room for a photo + receipt

const loadImage = (file: File): Promise<HTMLImageElement> =>
  new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Could not read image')); };
    img.src = url;
  });

export const compressImage = async (file: File, maxDimension: number): Promise<string> => {
  const img = await loadImage(file);
  let dimension = maxDimension;

  // Step quality down, then size, until the image fits
  for (let attempt = 0; attempt < 8; attempt++) {
    const scale = Math.min(1, dimension / Math.max(img.width, img.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(img.width * scale);
    canvas.height = Math.round(img.height * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas not supported');
    ctx.fillStyle = '#fff'; // transparent PNGs would otherwise turn black
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    for (const quality of [0.8, 0.65, 0.5]) {
      const dataUrl = canvas.toDataURL('image/jpeg', quality);
      if (dataUrl.length <= MAX_BYTES) return dataUrl;
    }
    dimension = Math.round(dimension * 0.75);
  }
  throw new Error('Image too large');
};

// Browsers block opening data: URLs directly in a new tab, so go via a blob.
// Kept synchronous so mobile popup blockers treat it as part of the tap.
export const openImageInNewTab = (url: string) => {
  if (!url.startsWith('data:')) {
    window.open(url, '_blank', 'noopener,noreferrer');
    return;
  }
  const [header, base64] = url.split(',');
  const mime = header.match(/data:(.*?);/)?.[1] || 'image/jpeg';
  const bytes = Uint8Array.from(atob(base64), c => c.charCodeAt(0));
  window.open(URL.createObjectURL(new Blob([bytes], { type: mime })), '_blank');
};
