import sharp from 'sharp';
import { MAX_MEDIA_BYTES, mediaError } from './mediaStorage.js';
export const MEDIA_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export async function verifyMedia(bytes, declaredType, declaredSize) {
  if (bytes.length > MAX_MEDIA_BYTES) throw mediaError(413, 'File vượt quá 5 MiB.');
  if (bytes.length !== declaredSize) throw mediaError(422, 'Dung lượng thực không khớp khai báo.');
  const type = bytes.subarray(0, 3).equals(Buffer.from([255,216,255])) ? 'image/jpeg'
    : bytes.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10])) ? 'image/png'
    : bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP' ? 'image/webp' : null;
  if (type !== declaredType) throw mediaError(422, 'Magic bytes không khớp định dạng khai báo.');
  try {
    // Full decode + re-encode removes metadata/trailing executable payloads.
    const image = sharp(bytes, { limitInputPixels: 20000000, failOn: 'warning', animated: false });
    const metadata = await image.metadata();
    if (metadata.pages > 1) throw new Error('Animated images not supported');
    const clean = await image.rotate().webp({ quality: 85 }).toBuffer();
    if (clean.length > MAX_MEDIA_BYTES) throw mediaError(413, 'Ảnh sau xử lý vượt quá 5 MiB.');
    return clean;
  } catch (error) {
    if (error.publicMessage) throw error;
    throw mediaError(422, 'Ảnh hỏng, ảnh động hoặc vượt giới hạn 20 megapixel.');
  }
}
