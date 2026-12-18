import { chromium,expect } from '@playwright/test';
import { fork } from 'node:child_process';
import { getDefaultEnvironment } from '@modelcontextprotocol/client/stdio';
import { createInterface } from 'node:readline';
import { once } from 'node:events';
import { mkdir,writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const repo=fileURLToPath(new URL('../',import.meta.url));
const output=path.join(repo,'docs/evidence/web');await mkdir(output,{recursive:true});
const child=fork(path.join(repo,'qa/harness/server.mjs'),[],{cwd:repo,windowsHide:true,stdio:['ignore','pipe','pipe','ipc'],env:{...getDefaultEnvironment(),QA_OUTPUT_DIR:output}});
child.stderr.on('data',()=>{});
let browser;
try{
 const target=await new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>reject(new Error('Harness startup timeout')),30000);
  createInterface({input:child.stdout}).on('line',line=>{try{const value=JSON.parse(line);if(value.ready){clearTimeout(timer);resolve(value);}}catch{ /* Vite diagnostics are not readiness messages. */ }});
  child.once('error',reject);child.once('exit',code=>reject(new Error('Harness exited '+code)));
 });
 browser=await chromium.launch({headless:true});const page=await browser.newPage({viewport:{width:1366,height:960},deviceScaleFactor:1});
 await page.route('**/*',route=>{const url=new URL(route.request().url());return ['127.0.0.1','localhost'].includes(url.hostname)?route.continue():route.abort();});
 const manifest=[];
 async function shot(file,caption){await page.screenshot({path:path.join(output,file),fullPage:false});manifest.push({file,caption,url:page.url(),viewport:{width:1366,height:960}});}
 await page.goto(target.url+'/full.html');
 const nav=page.getByRole('navigation',{name:'Điều hướng chính'});
 await nav.getByRole('button',{name:'Evidence',exact:true}).click();
 await expect(page.locator('.evidence-card')).toHaveCount(6);
 await page.locator('.evidence-card img').first().evaluate(img=>img.decode());
 await shot('01-evidence.png','SPA thực - Evidence, danh sách clip mẫu và phân trang.');
 await page.getByRole('button',{name:'Next',exact:true}).click();await expect(page.getByText('Trang 2 / 3',{exact:true})).toBeVisible();
 await page.locator('.evidence-toolbar select').selectOption('VALORANT');
 await shot('02-evidence-filter.png','SPA thực - lọc VALORANT và tự điều chỉnh trang.');
 await nav.getByRole('button',{name:'Chat',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Chat cùng đồng đội'})).toBeVisible();
 await shot('03-chat.png','SPA thực - Chat chỉ xem dữ liệu mẫu, chưa đăng nhập Firebase.');
 await page.route('**/api/v2/reels',route=>route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({error:'QA capture: sample mode requested'})}));
 await nav.getByRole('button',{name:'Reels',exact:true}).click();
 await page.getByRole('button',{name:'Xem dữ liệu mẫu',exact:true}).click();
 await expect(page.getByRole('region',{name:'Danh sách Reels, cuộn dọc để chuyển video'})).toBeVisible();
 await shot('04-reels-sample.png','SPA thực - Reels chế độ mẫu. Media ngoài mạng bị chặn; ảnh poster là minh họa local.');
 await page.goto(target.url);
 await page.getByRole('button',{name:'Đăng nhập Google',exact:true}).click();
 await page.getByLabel('Ảnh',{exact:true}).setInputFiles(target.fixture);
 await page.getByLabel('Chú thích',{exact:true}).fill('Minh chứng Lab 6 - ảnh kiểm thử');
 await page.getByRole('button',{name:'Upload và đăng bài',exact:true}).click();
 await expect(page.getByRole('status')).toContainText('Đã xác minh và lưu bài đăng.');
 await expect(page.getByRole('img',{name:'Minh chứng Lab 6 - ảnh kiểm thử'})).toBeVisible();
 await shot('05-upload-success.png','Harness dùng component/API thật - upload, xác minh WebP và lưu MongoDB tạm. Auth/storage là test doubles.');
 await page.getByLabel('Ảnh',{exact:true}).setInputFiles({name:'not-an-image.svg',mimeType:'image/svg+xml',buffer:Buffer.from('<svg/>')});
 await page.getByRole('button',{name:'Upload và đăng bài',exact:true}).click();
 await expect(page.getByRole('alert')).toContainText('Chọn ảnh JPEG, PNG hoặc WebP.');
 await shot('06-upload-rejected.png','Harness thật - từ chối SVG, hiển thị lỗi thay vì thành công giả.');
 await writeFile(path.join(output,'manifest.json'),JSON.stringify({capturedAt:new Date().toISOString(),method:'Playwright Chromium, actual SPA and isolated test harness',cloud:'Firebase and S3 are test doubles; MongoDB is temporary and real',screenshots:manifest},null,2));
 console.log(`Saved ${manifest.length} genuine browser screenshots to docs/evidence/web`);
}finally{
 await browser?.close();
 if(child.connected){child.send('shutdown');await Promise.race([once(child,'exit'),new Promise(resolve=>setTimeout(resolve,5000))]);}
 if(child.exitCode===null)child.kill();
}
