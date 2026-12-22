const {test,expect}=require('@playwright/test');
const base='http://localhost:8765';
const fs=require('node:fs');
test('complete service worker install, isolated caches and offline reload',async({page,context})=>{
 await page.goto(base+'/Classmath/');
 await page.evaluate(async()=>{
   await caches.open('unrelated-app-test');
   await navigator.serviceWorker.register('./sw.js');
   await navigator.serviceWorker.ready;
 });
 await expect.poll(()=>page.evaluate(()=>!!navigator.serviceWorker.controller)).toBe(true);
 expect(await page.evaluate(async()=> (await caches.keys()).includes('unrelated-app-test'))).toBe(true);
 expect(await page.evaluate(async()=>{const c=await caches.open('nippur-class-cache-v2.19.1');return !!(await c.match(new URL('./index.html',location.href).href))})).toBe(true);
 console.log('Before offline',await page.evaluate(async()=>({controller:navigator.serviceWorker.controller?.scriptURL,cacheKeys:(await (await caches.open('nippur-class-cache-v2.19.1')).keys()).map(r=>r.url),online:navigator.onLine})));
 // Stop the actual HTTP server rather than relying on browser-specific offline emulation.
 process.kill(Number(fs.readFileSync('/tmp/classmath-http.pid','utf8').trim()),'SIGTERM');
 await expect.poll(async()=>{try{await fetch(base+'/network-probe');return false}catch{return true}}).toBe(true);
 expect(await page.evaluate(async()=>{try{return (await fetch('./masar-core.js?v=2.19.1')).ok}catch{return false}})).toBe(true);
 await page.reload({waitUntil:'domcontentloaded'});
 await expect(page.locator('meta[name="application-version"]')).toHaveAttribute('content','2.19.1');
 expect(await page.evaluate(async()=>{const r=await fetch('./masar-core.js?v=2.19.1');return r.ok&&(await r.text()).length>1000})).toBe(true);

});
