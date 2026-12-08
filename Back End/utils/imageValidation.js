export const MAX_PROFILE_IMAGE_BYTES = 400 * 1024;

const DATA_URL_REGEX = /^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=\s]+)$/i;

function matchesImageMagicBytes(mimeType, buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) {
    return false;
  }

  const normalizedMime = mimeType.toLowerCase();
  if (normalizedMime === 'image/jpeg' || normalizedMime === 'image/jpg') {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }

  if (normalizedMime === 'image/png') {
    return (
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47 &&
      buffer[4] === 0x0d &&
      buffer[5] === 0x0a &&
      buffer[6] === 0x1a &&
      buffer[7] === 0x0a
    );
  }

  if (normalizedMime === 'image/webp') {
    const riff = buffer.subarray(0, 4).toString('ascii');
    const webp = buffer.subarray(8, 12).toString('ascii');
    return riff === 'RIFF' && webp === 'WEBP';
  }

  return false;
}

export function validateProfileImagePayload(value) {
  if (value === '' || value === null) {
    return { valid: true, value: '' };
  }

  if (typeof value !== 'string') {
    return {
      valid: false,
      status: 400,
      message: 'Invalid profile picture format. Expected a base64 image data URL.',
    };
  }

  const trimmed = value.trim();
  if (!trimmed) {
    return { valid: true, value: '' };
  }

  const match = DATA_URL_REGEX.exec(trimmed);
  if (!match) {
    return {
      valid: false,
      status: 400,
      message: 'Unsupported image format. Only base64 JPG, JPEG, PNG, and WEBP data URLs are allowed.',
    };
  }

  const declaredMime = match[1].toLowerCase();
  const base64Body = match[2].replace(/\s+/g, '');

  if (!base64Body || base64Body.length % 4 === 1) {
    return {
      valid: false,
      status: 400,
      message: 'Malformed base64 image payload.',
    };
  }

  const decodedBuffer = Buffer.from(base64Body, 'base64');
  if (!decodedBuffer || decodedBuffer.length === 0) {
    return {
      valid: false,
      status: 400,
      message: 'Image payload is empty or corrupted.',
    };
  }

  if (decodedBuffer.length > MAX_PROFILE_IMAGE_BYTES) {
    return {
      valid: false,
      status: 413,
      message: 'Profile image exceeds the 400 KB maximum optimized size limit.',
    };
  }

  if (!matchesImageMagicBytes(declaredMime, decodedBuffer)) {
    return {
      valid: false,
      status: 400,
      message: 'Image file content does not match the declared image type.',
    };
  }

  const normalizedMime = declaredMime === 'image/jpg' ? 'image/jpeg' : declaredMime;
  return {
    valid: true,
    value: `data:${normalizedMime};base64,${base64Body}`,
    bytes: decodedBuffer.length,
    mimeType: normalizedMime,
  };
}
