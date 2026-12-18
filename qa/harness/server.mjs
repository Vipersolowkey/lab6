import { createServer } from 'node:http';
import { Readable } from 'node:stream';
import { randomUUID } from 'node:crypto';
import { createServer as createViteServer } from 'vite';
import react from '@vitejs/plugin-react';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import sharp from 'sharp';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { mkdir } from 'node:fs/promises';
import { createApp } from '../../server/src/app.js';
const repo = fileURLToPath(new URL('../../',import.meta.url));
const sourceRoot = path.resolve(process.env.QA_WORKSPACE_ROOT || repo);
const output = path.resolve(process.env.QA_OUTPUT_DIR || path.join(repo,'qa/artifacts/local'));
await mkdir(output,{recursive:true});
const mongo = await MongoMemoryServer.create();
await mongoose.connect(mongo.getUri());
const objects = new Map(), pending = new Map(); let base; let ready=false;
const storage = {
  async sign(key,mime,size) { const nonce=randomUUID();pending.set(nonce,{key,mime,size});return {url:base+'/qa-storage',fields:{key,'Content-Type':mime,nonce}}; },
  async read(key) { if(!objects.has(key)) throw Object.assign(new Error('Missing test object'),{status:409});return objects.get(key); },
  async save(key,bytes) { objects.set(key,bytes); },
  async view(key) { return base+'/qa-verified/'+key; },
};
let app;
const makeApp=()=>createApp({media:{storage,verifyToken:async token=>{if(token!=='qa-test-alice')throw new Error('Invalid test token');return {uid:'qa-test-alice'};},requestLimit:200}});
const api=createServer(async(req,res)=>{
 try {
  if(req.url==='/qa-health') {if(!ready){res.writeHead(503);res.end('Starting');return;}res.setHeader('Content-Type','application/json');res.end(JSON.stringify({qaIsolated:true,auth:'test-double',storage:'test-double',database:'isolated-mongod'}));return;}
  if(req.url==='/qa-storage'&&req.method==='POST') {
   res.setHeader('Access-Control-Allow-Origin',process.env.CLIENT_ORIGIN);
   const request=new Request(base+'/qa-storage',{method:'POST',headers:req.headers,body:Readable.toWeb(req),duplex:'half'});
   const form=await request.formData(), expected=pending.get(form.get('nonce')),file=form.get('file');
   if(!expected||form.get('key')!==expected.key||form.get('Content-Type')!==expected.mime||!(file instanceof File)||file.size!==expected.size||file.size>5242880){res.writeHead(400);res.end('Test policy rejected');return;}
   // Intentional delay makes the programmatic busy state observable in the QA demo.
   await new Promise(resolve=>setTimeout(resolve,800));
   objects.set(expected.key,Buffer.from(await file.arrayBuffer()));pending.delete(form.get('nonce'));res.writeHead(204);res.end();return;
  }
  if(req.url.startsWith('/qa-verified/')) {const data=objects.get(req.url.slice('/qa-verified/'.length));if(!data){res.writeHead(404);res.end();return;}res.setHeader('Content-Type','image/webp');res.end(data);return;}
  app(req,res);
 }catch {res.writeHead(500);res.end('Test harness error');}
});
await new Promise(resolve=>api.listen(Number(process.env.QA_API_PORT||0),'127.0.0.1',resolve));base='http://127.0.0.1:'+api.address().port;
const vite=await createViteServer({configFile:false,publicDir:path.join(repo,'client/public'),root:fileURLToPath(new URL('./',import.meta.url)),plugins:[react()],resolve:{dedupe:['react','react-dom'],alias:{'@qa-component':path.join(sourceRoot,'client/src/features/media/MediaPosts.jsx'),'@qa-auth':path.join(sourceRoot,'client/src/features/chat/AuthContext.js')}},server:{host:'127.0.0.1',port:Number(process.env.QA_UI_PORT||0),strictPort:true,fs:{allow:[repo,sourceRoot]}},define:{'import.meta.env.VITE_API_URL':JSON.stringify(base)}});
await vite.listen();const url='http://127.0.0.1:'+vite.httpServer.address().port;
process.env.CLIENT_ORIGIN=url;app=makeApp();
await sharp({create:{width:64,height:64,channels:3,background:'#2867df'}}).png().toFile(path.join(output,'qa-fixture.png'));
ready=true;
console.log(JSON.stringify({ready:true,url,api:base,fixture:path.join(output,'qa-fixture.png')}));
let closing=false;async function close(){if(closing)return;closing=true;await vite.close();await new Promise(resolve=>{api.close(resolve);api.closeAllConnections();});await mongoose.disconnect();await mongo.stop();process.exitCode=0;}
process.on('message',message=>{if(message==='shutdown')void close();});
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>void close());
