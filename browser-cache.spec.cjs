const {test,expect}=require('@playwright/test');
const base='http://localhost:8765';
test('complete service worker install, isolated caches and offline reload',async({page,context})=>{
 await page.goto(base+'/Classmath/');
 await page.evaluate(async()=>{
   await caches.open('unrelated-app-test');
   await navigator.serviceWorker.register('./sw.js');
   await navigator.serviceWorker.ready;
 });
 await expect.poll(()=>page.evaluate(()=>!!navigator.serviceWorker.controller)).toBe(true);
 expect(await page.evaluate(async()=> (await caches.keys()).includes('unrelated-app-test'))).toBe(true);
 await context.setOffline(true);
 await page.reload({waitUntil:'domcontentloaded'});
 await expect(page.locator('meta[name="application-version"]')).toHaveAttribute('content','2.19.1');
 expect(await page.evaluate(async()=>{const r=await fetch('./masar-core.js?v=2.19.1');return r.ok&&(await r.text()).length>1000})).toBe(true);
 await context.setOffline(false);
});
