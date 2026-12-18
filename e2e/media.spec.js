import { test,expect } from '@playwright/test';
import path from 'node:path';
const sample=path.resolve('e2e/artifacts/qa-fixture.png');
test.beforeEach(async({page})=>{
 await page.goto('/');await expect(page.getByRole('heading',{name:'Guildspace · QA isolated test'})).toBeVisible();
});
test('anonymous API access is rejected and test login exposes accessible controls',async({page,request})=>{
 expect((await request.get('http://127.0.0.1:4178/api/v2/media/posts')).status()).toBe(401);
 await expect(page.getByRole('button',{name:'Đăng nhập Google',exact:true})).toBeVisible();
 await expect(page.getByLabel('Ảnh',{exact:true})).toHaveCount(0);
 await page.getByRole('button',{name:'Đăng nhập Google',exact:true}).click();
 await expect(page.getByLabel('Ảnh',{exact:true})).toBeVisible();
 await expect(page.getByLabel('Chú thích',{exact:true})).toBeVisible();
});
test('regression: busy state is exposed during upload; confirmed post and image survive refresh',async({page},testInfo)=>{
 await page.getByRole('button',{name:'Đăng nhập Google',exact:true}).click();
 // Hold only the test storage response to observe the in-flight UI deterministically.
 let release;const held=new Promise(resolve=>{release=resolve;});
 await page.route('**/qa-storage',async route=>{await held;await route.continue();});
 await page.getByLabel('Ảnh',{exact:true}).setInputFiles(sample);
 const caption=`QA E2E ${testInfo.testId}`;
 await page.getByLabel('Chú thích',{exact:true}).fill(caption);
 await page.getByRole('button',{name:'Upload và đăng bài',exact:true}).click();
 try{await expect(page.locator('form')).toHaveAttribute('aria-busy','true');
 await expect(page.getByRole('button',{name:'Đang xử lý…',exact:true})).toBeDisabled();}
 finally{release();}
 await expect(page.getByRole('status')).toContainText('Đã xác minh và lưu bài đăng.');
 await expect(page.locator('form')).toHaveAttribute('aria-busy','false');
 const image=page.getByRole('img',{name:caption,exact:true});
 await expect(image).toBeVisible();await expect.poll(()=>image.evaluate(el=>el.complete&&el.naturalWidth>0)).toBe(true);
 await page.getByRole('button',{name:'Tải lại ảnh / làm mới liên kết',exact:true}).click();
 await expect(page.getByRole('img',{name:caption,exact:true})).toBeVisible();
 await page.screenshot({path:testInfo.outputPath('media-success.png'),fullPage:true});
});
test('invalid SVG shows an error and never sends a signing/post request',async({page})=>{
 await page.getByRole('button',{name:'Đăng nhập Google',exact:true}).click();
 const writes=[];page.on('request',request=>{if(request.method()==='POST')writes.push(request.url());});
 await page.getByLabel('Ảnh',{exact:true}).setInputFiles({name:'unsafe.svg',mimeType:'image/svg+xml',buffer:Buffer.from('<svg/>')});
 await page.getByRole('button',{name:'Upload và đăng bài',exact:true}).click();
 await expect(page.getByRole('alert')).toContainText('Chọn ảnh JPEG, PNG hoặc WebP.');
 expect(writes).toEqual([]);
});
test('file/caption/submit controls have a usable keyboard order',async({page})=>{
 await page.getByRole('button',{name:'Đăng nhập Google',exact:true}).click();
 await page.getByLabel('Ảnh',{exact:true}).focus();await page.keyboard.press('Tab');
 await expect(page.getByLabel('Chú thích',{exact:true})).toBeFocused();await page.keyboard.press('Tab');
 await expect(page.getByRole('button',{name:'Upload và đăng bài',exact:true})).toBeFocused();
});

test('full SPA: navigation, theme and Evidence pagination/filter remain usable',async({page})=>{
 await page.goto('/full.html');
 const nav=page.getByRole('navigation',{name:'Điều hướng chính'});
 await nav.getByRole('button',{name:'Evidence',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Evidence',exact:true})).toBeVisible();
 const cards=page.locator('.evidence-card');await expect(cards).toHaveCount(6);
 await page.getByRole('button',{name:'Next',exact:true}).click();
 await expect(page.getByText('Trang 2 / 3',{exact:true})).toBeVisible();
 await page.getByLabel('Tìm clip hoặc người chơi').fill('khong-co-clip-qa');
 await expect(page.getByRole('heading',{name:'Chưa có clip phù hợp'})).toBeVisible();
 await expect(page.getByRole('button',{name:'Next',exact:true})).toBeDisabled();
 await page.getByRole('button',{name:'Đổi giao diện sáng hoặc tối'}).click();
 await expect(page.locator('html')).toHaveAttribute('data-theme','light');
 await nav.getByRole('button',{name:'Chat',exact:true}).click();
 await expect(nav.getByRole('button',{name:'Chat',exact:true})).toHaveAttribute('aria-current','page');
 await expect(page.locator('html')).toHaveAttribute('data-theme','light');
});
