import { S3Client, GetObjectCommand, PutObjectCommand } from '@aws-sdk/client-s3';
import { createPresignedPost } from '@aws-sdk/s3-presigned-post';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
export const MAX_MEDIA_BYTES = 5 * 1024 * 1024;
export const UPLOAD_SECONDS = 300;
export function mediaError(status, message) { return Object.assign(new Error(message), { status, publicMessage: message }); }
export async function signMediaPost(client, bucket, key, mimeType, size) {
  return createPresignedPost(client, { Bucket: bucket, Key: key, Expires: UPLOAD_SECONDS,
    Fields: { 'Content-Type': mimeType },
    Conditions: [['eq', '$Content-Type', mimeType], ['content-length-range', size, size]],
  });
}
export function createMediaStorage() {
  let client;
  function config() {
    const bucket = process.env.MEDIA_S3_BUCKET;
    if (!bucket || !process.env.AWS_REGION) throw mediaError(503, 'ChÆ°a cáº¥u hÃ¬nh AWS S3.');
    client ||= new S3Client({ region: process.env.AWS_REGION, requestHandler: { requestTimeout: 30000, connectionTimeout: 5000 } });
    return { client, bucket };
  }
  return {
    async sign(key, mimeType, size) {
      const { client, bucket } = config();
      return signMediaPost(client, bucket, key, mimeType, size);
    },
    async read(key) {
      const { client, bucket } = config();
      let result;
      try { result = await client.send(new GetObjectCommand({ Bucket: bucket, Key: key })); }
      catch (error) { if (error.name === 'NoSuchKey') throw mediaError(409, 'ChÆ°a tÃ¬m tháº¥y file upload.'); throw error; }
      if (result.ContentLength > MAX_MEDIA_BYTES) { result.Body.destroy(); throw mediaError(413, 'File vÆ°á»£t quÃ¡ 5 MiB.'); }
      let size = 0; const chunks = [];
      for await (const chunk of result.Body) {
        size += chunk.length;
        if (size > MAX_MEDIA_BYTES) { result.Body.destroy(); throw mediaError(413, 'File vÆ°á»£t quÃ¡ 5 MiB.'); }
        chunks.push(chunk);
      }
      return Buffer.concat(chunks);
    },
    async save(key, bytes) {
      const { client, bucket } = config();
      await client.send(new PutObjectCommand({ Bucket: bucket, Key: key, Body: bytes,
        ContentType: 'image/webp', CacheControl: 'private, max-age=300' }));
    },
    async view(key) {
      const { client, bucket } = config();
      return getSignedUrl(client, new GetObjectCommand({ Bucket: bucket, Key: key }), { expiresIn: 300 });
    },
  };
}
