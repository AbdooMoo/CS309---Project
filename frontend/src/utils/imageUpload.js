export const IMAGE_UPLOAD_LIMITS = {
  maxOriginalBytes: 10 * 1024 * 1024,
  maxDimension: 512,
  fallbackDimension: 384,
  targetOptimizedBytes: 350 * 1024,
};

export const ALLOWED_IMAGE_MIME_TYPES = [
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
];

export const ALLOWED_IMAGE_EXTENSIONS = /\.(jpe?g|png|webp)$/i;

export const ALLOWED_IMAGE_ACCEPT = '.jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp';

export function estimateDataUrlBytes(dataUrl) {
  if (typeof dataUrl !== 'string') return 0;
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx === -1) return 0;
  const base64 = dataUrl.slice(commaIdx + 1).replace(/\s+/g, '');
  if (!base64) return 0;
  let padding = 0;
  if (base64.endsWith('==')) padding = 2;
  else if (base64.endsWith('=')) padding = 1;
  return Math.max(0, Math.floor((base64.length * 3) / 4) - padding);
}

function detectMagicMimeType(bytes) {
  if (!bytes || bytes.length < 12) return null;

  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'image/jpeg';
  }

  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return 'image/png';
  }

  const riff = String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]);
  const webp = String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]);
  if (riff === 'RIFF' && webp === 'WEBP') {
    return 'image/webp';
  }

  return null;
}

export async function validateImageFile(file) {
  if (!file || typeof file !== 'object') {
    throw new Error('No image file selected.');
  }

  const fileName = String(file.name || '');
  const fileType = String(file.type || '').toLowerCase();

  if (!ALLOWED_IMAGE_EXTENSIONS.test(fileName)) {
    throw new Error('Unsupported file extension. Please select a JPG, JPEG, PNG, or WEBP image.');
  }

  if (!fileType || !ALLOWED_IMAGE_MIME_TYPES.includes(fileType)) {
    throw new Error('Unsupported file type. Please select a valid JPG, JPEG, PNG, or WEBP image.');
  }

  if (file.size <= 0) {
    throw new Error('The selected image file is empty.');
  }

  if (file.size > IMAGE_UPLOAD_LIMITS.maxOriginalBytes) {
    throw new Error('Image size exceeds the 10 MB maximum limit. Please choose a smaller file.');
  }

  if (typeof file.slice === 'function') {
    const headerSlice = file.slice(0, 16);
    const buffer = await headerSlice.arrayBuffer();
    const detectedMime = detectMagicMimeType(new Uint8Array(buffer));
    if (!detectedMime) {
      throw new Error('Invalid or corrupted image file. The file contents are not a supported image.');
    }
    const normalizedDeclared = fileType === 'image/jpg' ? 'image/jpeg' : fileType;
    if (detectedMime !== normalizedDeclared) {
      throw new Error('Image file content does not match its declared file type.');
    }
  }
}

function loadImageElement(file) {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Could not decode the selected image. Please try another file.'));
    };
    img.src = objectUrl;
  });
}

function supportsWebpCanvas(canvas) {
  try {
    return canvas.toDataURL('image/webp', 0.8).startsWith('data:image/webp');
  } catch {
    return false;
  }
}

function renderCompressedAttempt(img, maxDim, useWebp, quality) {
  const sourceWidth = img.naturalWidth || img.width;
  const sourceHeight = img.naturalHeight || img.height;
  const scale = Math.min(1, maxDim / Math.max(sourceWidth, sourceHeight));
  const targetWidth = Math.max(1, Math.round(sourceWidth * scale));
  const targetHeight = Math.max(1, Math.round(sourceHeight * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Image compression is not supported in this browser.');
  }

  if (!useWebp) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, targetWidth, targetHeight);
  }
  ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

  const mimeType = useWebp ? 'image/webp' : 'image/jpeg';
  const dataUrl = canvas.toDataURL(mimeType, quality);
  return {
    dataUrl,
    mimeType,
    bytes: estimateDataUrlBytes(dataUrl),
    width: targetWidth,
    height: targetHeight,
  };
}

export async function processProfileImage(file) {
  await validateImageFile(file);
  const img = await loadImageElement(file);

  const probeCanvas = document.createElement('canvas');
  probeCanvas.width = 2;
  probeCanvas.height = 2;
  const useWebp = supportsWebpCanvas(probeCanvas);

  const qualitySteps = [0.86, 0.78, 0.7, 0.62, 0.54, 0.45, 0.36];
  const dimensionSteps = [
    IMAGE_UPLOAD_LIMITS.maxDimension,
    IMAGE_UPLOAD_LIMITS.fallbackDimension,
  ];

  for (const maxDim of dimensionSteps) {
    for (const quality of qualitySteps) {
      const attempt = renderCompressedAttempt(img, maxDim, useWebp, quality);
      if (attempt.bytes <= IMAGE_UPLOAD_LIMITS.targetOptimizedBytes) {
        return attempt;
      }
    }
  }

  throw new Error(
    'Image could not be compressed below 350 KB while maintaining quality. Please choose a simpler or smaller image.'
  );
}
