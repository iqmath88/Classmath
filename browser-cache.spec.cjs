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
 const fixtures={'masar-education-release-test-lecture':{title:'محاضرة تجريبية',content:'x² + 2x + 1'},'masar-education-release-test-exam':{title:'امتحان تجريبي',questions:[{text:'أوجد المشتقة',mark:10}]}};
 await expect.poll(()=>page.evaluate(()=>!!window.MasarStorage&&['idb','local'].includes(window.MasarDB?.mode))).toBe(true);
 await page.evaluate(async data=>{for(const [k,v] of Object.entries(data))window.MasarStorage.set(k,v);await window.MasarDB.whenFlushed();if(window.MasarDB.pendingCount||window.MasarDB.lastError)throw Error('Save not confirmed')},fixtures);
 // Stop the actual HTTP server rather than relying on browser-specific offline emulation.
 process.kill(Number(fs.readFileSync('/tmp/classmath-http.pid','utf8').trim()),'SIGTERM');
 await expect.poll(async()=>{try{await fetch(base+'/network-probe');return false}catch{return true}}).toBe(true);
 expect(await page.evaluate(async()=>{try{return (await fetch('./masar-core.js?v=2.19.1')).ok}catch{return false}})).toBe(true);
 await page.reload({waitUntil:'domcontentloaded'});
 await expect.poll(()=>page.evaluate(()=>!!window.MasarStorage&&['idb','local'].includes(window.MasarDB?.mode))).toBe(true);
 await expect.poll(()=>page.evaluate(keys=>Object.fromEntries(keys.map(k=>[k,window.MasarStorage.get(k)])),Object.keys(fixtures))).toEqual(fixtures);
 await expect(page.locator('meta[name="application-version"]')).toHaveAttribute('content','2.19.1');
 expect(await page.evaluate(async()=>{const r=await fetch('./masar-core.js?v=2.19.1');return r.ok&&(await r.text()).length>1000})).toBe(true);

});
