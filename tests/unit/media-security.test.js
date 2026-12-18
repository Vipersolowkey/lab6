import { describe,it,expect } from 'vitest';
import sharp from 'sharp';
import { verifyMedia } from '../../server/src/services/verifyMedia.js';
import { MAX_MEDIA_BYTES } from '../../server/src/services/mediaStorage.js';
import { createMediaApi } from '../../client/src/features/media/api.js';

describe('media content trust boundary',()=>{
 it('publishes a decoded WebP snapshot without a trailing executable payload',async()=>{
  const png=await sharp({create:{width:3,height:2,channels:3,background:'blue'}}).png().toBuffer();
  const tainted=Buffer.concat([png,Buffer.from('<script>malicious trailing bytes</script>')]);
  const clean=await verifyMedia(tainted,'image/png',tainted.length);
  const image=await sharp(clean).metadata();
  expect(image.format).toBe('webp');expect(image.width).toBe(3);expect(image.height).toBe(2);
  expect(clean.includes(Buffer.from('malicious trailing bytes'))).toBe(false);
 });
 it('rejects executable bytes with a claimed image MIME',async()=>{
  const file=Buffer.from('MZ fake image');
  await expect(verifyMedia(file,'image/png',file.length)).rejects.toMatchObject({status:422});
 });
 it('rejects actual bytes above 5 MiB before decoding',async()=>{
  const file=Buffer.alloc(MAX_MEDIA_BYTES+1);
  await expect(verifyMedia(file,'image/png',file.length)).rejects.toMatchObject({status:413});
 });
 it('rejects size mismatch and a corrupt image with valid PNG magic',async()=>{
  const file=Buffer.from([137,80,78,71,13,10,26,10,0,0]);
  await expect(verifyMedia(file,'image/png',file.length+1)).rejects.toMatchObject({status:422});
  await expect(verifyMedia(file,'image/png',file.length)).rejects.toMatchObject({status:422});
 });
});
describe('direct-upload client authorization',()=>{
 it('never sends the Firebase token to object storage and completes only after storage success',async()=>{
  const calls=[];
  const api=createMediaApi({base:'https://api.invalid',getToken:async()=> 'test-only-token',fetchImpl:async(url,options)=>{
   calls.push({url,options});
   if(url.endsWith('/sign'))return {ok:true,json:async()=>({uploadId:'test-id',url:'https://storage.invalid',fields:{key:'quarantine/test'}})};
   if(url==='https://storage.invalid')return {ok:true};
   return {ok:true,json:async()=>({data:{caption:'test'}})};
  }});
  await api.upload(new File(['png'],'test.png',{type:'image/png'}),'test',()=>{});
  expect(calls.map(c=>c.url)).toEqual(['https://api.invalid/api/v2/media/uploads/sign','https://storage.invalid','https://api.invalid/api/v2/media/posts']);
  expect(calls[0].options.headers.Authorization).toBe('Bearer test-only-token');
  expect(calls[1].options.headers).toBeUndefined();
  expect(JSON.parse(calls[2].options.body)).toEqual({uploadId:'test-id',caption:'test'});
 });
 it('does not create a post after object storage rejects the upload',async()=>{
  let calls=0;
  const api=createMediaApi({base:'',getToken:async()=> 'test',fetchImpl:async()=>{
   calls++;return calls===1?{ok:true,json:async()=>({url:'https://storage.invalid',fields:{}})}:{ok:false};
  }});
  await expect(api.upload(new File(['png'],'test.png',{type:'image/png'}),'',()=>{})).rejects.toThrow('S3');
  expect(calls).toBe(2);
 });
});
