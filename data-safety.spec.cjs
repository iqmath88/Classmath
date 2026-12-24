const {test,expect}=require('@playwright/test');
test('durable writes and rejected invalid backup preserve data',async({page})=>{
 await page.goto('http://localhost:8765/Classmath/');
 await expect.poll(()=>page.evaluate(()=>window.MasarDB?.mode)).toBe('idb');
 const result=await page.evaluate(async()=>{
 const db=window.MasarDB,k='masar-education-test-safety';
 db.setItem(k,JSON.stringify({value:1}));db.setItem(k,JSON.stringify({value:2}));
 await db.whenFlushed();
 let rejected=false;
 try{await db.importAll({schema:'nibor-class-full-backup',schemaVersion:99,kv:{}})}catch(e){rejected=true}
 return {value:JSON.parse(db.getItem(k)).value,rejected,pending:db.pendingCount,error:!!db.lastError};
 });
 expect(result).toEqual({value:2,rejected:true,pending:0,error:false});
});
