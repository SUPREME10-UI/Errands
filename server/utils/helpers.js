export const escapeHtml = value => String(value ?? '')
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&#39;');

export const normalizeCourierName = name => String(name || '')
  .replace(/\s*\([^)]*\)\s*/g, ' ')
  .replace(/\s+/g, ' ')
  .trim()
  .toLowerCase();

export function decodeProfilePicture(value) {
  if (!value) return null;
  const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);
  if (!match) {
    const error = new Error('Profile picture must be a JPEG, PNG, or WebP image.');
    error.statusCode = 400;
    throw error;
  }

  const [, mimeType, encodedImage] = match;
  const image = Buffer.from(encodedImage, 'base64');
  if (image.length > 1024 * 1024) {
    const error = new Error('Profile pictures must be no larger than 1 MB after processing.');
    error.statusCode = 400;
    throw error;
  }

  const isJpeg = mimeType === 'image/jpeg'
    && image[0] === 0xff && image[1] === 0xd8
    && image[image.length - 2] === 0xff && image[image.length - 1] === 0xd9;
  const isPng = mimeType === 'image/png'
    && image.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'));
  const isWebp = mimeType === 'image/webp'
    && image.toString('ascii', 0, 4) === 'RIFF'
    && image.toString('ascii', 8, 12) === 'WEBP';
  if (!image.length || !(isJpeg || isPng || isWebp)) {
    const error = new Error('The uploaded file is not a valid JPEG, PNG, or WebP image.');
    error.statusCode = 400;
    throw error;
  }

  return { image, mimeType };
}
