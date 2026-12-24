const {test,expect}=require('@playwright/test');
test.beforeEach(async({page})=>{
 await page.goto('http://localhost:8765/Classmath/');
 await expect.poll(()=>page.evaluate(()=>!!window.MasarDocumentCore&&!!window.katex&&['idb','local'].includes(window.MasarDB?.mode))).toBe(true);
 await page.locator('#swSkip').click({timeout:3000}).catch(()=>{});
});
test('math document serialization and rendering',async({page})=>{
 const result=await page.evaluate(()=>{
 const c=window.MasarDocumentCore;
 const formulas=['\\frac{1}{2}','\\sqrt{x}','\\int_0^1 x dx','\\begin{matrix}1&2\\\\3&4\\end{matrix}'];
 const doc=c.migrateLecture({title:'رياضيات',blocks:formulas.map(latex=>c.createBlock('math',{latex}))});
 const restored=c.deserialize(c.serialize(doc));
 return {title:restored.title,formulas:restored.blocks.map(b=>b.latex),valid:formulas.every(f=>katex.renderToString(f,{throwOnError:true}).includes('katex'))};
 });
 expect(result.title).toBe('رياضيات');expect(result.formulas).toHaveLength(4);expect(result.valid).toBe(true);
});
test('exam draft persists after close and reopen',async({page})=>{
 await page.evaluate(()=>openExamBuilder());
 await page.locator('#ebTitle').fill('اختبار الرياضيات');
 await page.locator('#ebAddQ').click();
 await page.locator('#ebClose').click();
 page.on('dialog',d=>d.accept());
 await page.evaluate(()=>openExamBuilder());
 await expect(page.locator('#ebTitle')).toHaveValue('اختبار الرياضيات');
});
test('PDF engine produces a real PDF and cleans its stage',async({page})=>{
 const result=await page.evaluate(async()=>{
 const r=await window.NiborPDF.exportLecture({title:'اختبار PDF'},{paginate:()=>'<div class="lecturePaper lecturePagedPaper" style="width:794px;height:1123px;background:white"><p>اختبار الرياضيات</p></div>'});
 return {header:await r.blob.slice(0,5).text(),size:r.blob.size,pages:r.pages,stage:!!document.querySelector('.pdfStage')};
 });
 expect(result.header).toBe('%PDF-');expect(result.size).toBeGreaterThan(1000);expect(result.pages).toBe(1);expect(result.stage).toBe(false);
});
test('record document processing benchmark',async({page})=>{
 const samples=await page.evaluate(()=>{
 const c=window.MasarDocumentCore;
 return [12,60,120].map(n=>{const start=performance.now();const d=c.migrateLecture({title:'قياس',blocks:Array.from({length:n},()=>c.createBlock('text',{content:'نص تجريبي'}))});const restored=c.deserialize(c.serialize(d));return {blocks:restored.blocks.length,ms:performance.now()-start}});
 });
 console.log('DOCUMENT_BENCHMARK',JSON.stringify(samples));expect(samples.map(s=>s.blocks)).toEqual([12,60,120]);
});

test('PDF rejects overlapping exports and recovers after failure',async({page})=>{
 const result=await page.evaluate(async()=>{const api=window.NiborPDF;let release;const gate=new Promise(r=>release=r);const first=api.exportLecture({title:'test'},{paginate:async()=>{await gate;return ''}}).catch(e=>e.message);let second;try{await api.exportLecture({title:'test'},{paginate:()=>''})}catch(e){second=e.message}finally{release()}const failure=await first;const retry=await api.exportLecture({title:'test'},{quality:'draft',paginate:()=>'<div class="lecturePaper lecturePagedPaper" style="width:794px;height:1123px">Test</div>'});return {second,failure,pages:retry.pages,stage:!!document.querySelector('.pdfStage')}});
 expect(result).toEqual({second:'PDF_EXPORT_IN_PROGRESS',failure:'NO_PAGES',pages:1,stage:false});
});
