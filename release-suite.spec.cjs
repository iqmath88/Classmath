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

test('shared LaTeX API renders valid formulas and rejects invalid syntax',async({page})=>{
 await page.goto('http://localhost:8765/Classmath/');
 await expect.poll(()=>page.evaluate(()=>!!window.katex&&!!window.MasarMath?.renderLatex)).toBe(true);
 const result=await page.evaluate(()=>{const api=window.MasarMath;const target=document.createElement('span');const code=String.raw`\\frac{1}{2}`;api.renderLatex(code,target);return {rendered:!!target.querySelector('.katex'),valid:api.validateLatex(code).ok,invalid:api.validateLatex(String.raw`\\frac{`).ok}});
 expect(result).toEqual({rendered:true,valid:true,invalid:false});
});

test('shared insertion templates are independent and contain valid cursor positions',async({page})=>{
 const result=await page.evaluate(()=>{const api=window.MasarMath;const first=api.snippets();const labels=first.map(t=>t.label);const valid=first.every(t=>Number.isInteger(t.cursor)&&t.cursor>=0&&t.cursor<=t.latex.length);first[0].latex='changed';return {labels,valid,independent:api.snippets()[0].latex!=='changed'}});
 expect(result.labels).toEqual(['كسر','جذر','أس','تكامل','نهاية','مجموع','قيمة مطلقة']);expect(result.valid).toBe(true);expect(result.independent).toBe(true);
});

test('lecture math toolbar inserts and previews a shared fraction',async({page})=>{
 await page.evaluate(()=>window.renderLectures());
 await page.locator('.openProject').first().click();
 await page.locator('.chapterOpen').first().click();
 await page.locator('#newLectureBtn').click();
 await page.locator('[data-ltpl="lesson"]').click();
 await page.locator('[data-add-block="math"]').evaluate(el=>el.click());
 const block=page.locator('.mathBlockEditor').last();
 const area=block.locator('textarea');await area.fill('');
 await block.getByRole('button',{name:'كسر',exact:true}).click();
 await expect(area).toHaveValue(String.raw`\\frac{}{}`);
 await area.fill(String.raw`\\frac{1}{2}`);
 await expect(block.locator('.mathBlockPreview .katex')).toHaveCount(1);
});
