/* =========================================================
   نيبور كلاس v2.9.7 — تصدير المحاضرة إلى PDF داخل التطبيق
   - صفحات A4 مطابقة للمعاينة، بلا رابط الصفحة والتاريخ اللذين يضيفهما سفاري.
   - المكتبات (html2canvas + jsPDF، رخصة MIT) تُحمَّل عند أول تصدير فقط.
   - الصفحة التي يفيض محتواها تُقسَّم عند سطر فارغ بدل قص النص.
   ========================================================= */
(function(global){
"use strict";
const LIBS=[["html2canvas","html2canvas.min.js"],["jspdf","jspdf.umd.min.js"]];
const A4W=210,A4H=297;
function loadScript(src){return new Promise((res,rej)=>{const s=document.createElement("script");s.src=src;s.async=true;s.onload=res;s.onerror=()=>rej(new Error("LIB_LOAD_FAILED:"+src));document.head.appendChild(s)})}
async function ensureLibs(){for(const [g,src] of LIBS){if(!global[g])await loadScript(src)}if(!global.html2canvas||!global.jspdf||!global.jspdf.jsPDF)throw new Error("LIBS_MISSING")}
let exporting=false;
const QUALITY={draft:{dpi:150,jpeg:0.82},standard:{dpi:220,jpeg:0.92},print:{dpi:300,jpeg:0.97}};
const nextFrame=()=>new Promise(r=>requestAnimationFrame(()=>setTimeout(r,0)));
function safeName(t){return (String(t||"محاضرة").replace(/[\\/:*?"<>|\u0000-\u001f]+/g," ").replace(/\s+/g," ").trim().slice(0,80)||"محاضرة")}
// أفضل موضع للقطع: أقرب سطر خالٍ من النص فوق الموضع المثالي (حتى 22% من الصفحة)
function rowDark(ctx,w,y){const d=ctx.getImageData(0,y,w,1).data;let dark=0;for(let i=0;i<d.length;i+=4){if(d[i]*0.3+d[i+1]*0.59+d[i+2]*0.11<150&&++dark>6)break}return dark}
// أفضل موضع للقطع: شريط من الأسطر الخالية (لا نقاط ولا حركات) فوق الموضع المثالي، حتى 30% من الصفحة
function findCut(ctx,w,ideal,minY){
  const band=Math.max(6,Math.round(w/260));const lo=Math.max(minY+band,Math.floor(ideal-(ideal-minY)*0.3));
  let run=0;
  for(let y=Math.floor(ideal);y>=lo;y--){if(rowDark(ctx,w,y)<=6){if(++run>=band)return y+Math.floor(band/2)}else run=0}
  return Math.floor(ideal);
}
function regionHasInk(ctx,w,y0,y1){for(let y=y0;y<y1;y+=3){if(rowDark(ctx,w,y)>6)return true}return false}
async function renderPaper(paper,scale){
  return global.html2canvas(paper,{scale,backgroundColor:"#ffffff",useCORS:true,logging:false,imageTimeout:4000,windowWidth:Math.max(document.documentElement.clientWidth,900)});
}
async function exportLecture(lecture,opts){
  opts=opts||{};const onProgress=opts.onProgress||function(){};
  const paginate=opts.paginate,waitAssets=opts.waitAssets||(async()=>{});
  if(typeof paginate!=="function")throw new Error("PAGINATOR_MISSING");
  if(exporting)throw new Error("PDF_EXPORT_IN_PROGRESS");
  const quality=QUALITY[opts.quality]||QUALITY.standard;
  exporting=true;
  try{onProgress("تحميل أدوات PDF…");await ensureLibs()}catch(e){exporting=false;throw e}
  document.body.classList.add("pdfExporting");
  const stage=document.createElement("div");stage.className="pdfStage";stage.setAttribute("aria-hidden","true");
  try{
    onProgress("ترتيب الصفحات…");
    const html=await paginate(lecture);
    stage.innerHTML=html;document.body.appendChild(stage);
    await waitAssets(stage);await nextFrame();
    const papers=[...stage.querySelectorAll(".lecturePaper")];if(!papers.length)throw new Error("NO_PAGES");
    // v2.13.0: اتجاه كل صفحة من ورقتها (عمودي/أفقي)، فتصح الملازم المختلطة
    const orientOf=p=>p.dataset.orient==="landscape"?"landscape":"portrait";
    const {jsPDF}=global.jspdf;const pdf=new jsPDF({orientation:orientOf(papers[0]),unit:"mm",format:"a4",compress:true});
    let PW=A4W,PH=A4H;
    pdf.setProperties({title:lecture.title||"محاضرة",author:lecture.teacher||"",creator:"نيبور كلاس"});
    let first=true,curO=orientOf(papers[0]);const addImg=(c,y,h)=>{if(!first)pdf.addPage("a4",curO);first=false;pdf.addImage(c.toDataURL("image/jpeg",quality.jpeg),"JPEG",0,y,PW,h,undefined,"FAST")};
    for(let i=0;i<papers.length;i++){
      onProgress("إنشاء الصفحة "+(i+1)+" من "+papers.length+"…");await nextFrame();
      const p=papers[i],body=p.querySelector(".lectureDocBody");curO=orientOf(p);PW=curO==="landscape"?A4H:A4W;PH=curO==="landscape"?A4W:A4H;
      const tall=!p.classList.contains("lecturePagedPaper")||(body&&body.scrollHeight>body.clientHeight+2);
      if(tall)p.classList.add("pdfTall");
      const r=p.getBoundingClientRect();if(!r.width||!r.height)throw new Error("PDF_EMPTY_PAGE");const scale=Math.min(opts.maxScale||quality.dpi/96,quality.dpi/96,Math.sqrt(15e6/Math.max(1,r.width*r.height)));
      const canvas=await renderPaper(p,scale);
      const pageH=canvas.width*PH/PW;
      if(canvas.height<=pageH+1){addImg(canvas,0,PH*Math.min(1,canvas.height/pageH));canvas.width=canvas.height=0;continue}
      // صفحة أطول من A4: تقسيم عند سطر فارغ، مع هامش علوي وسفلي للأجزاء التالية
      const ctx=canvas.getContext("2d",{willReadFrequently:true});const margin=Math.round(canvas.width*12/PW);
      let y=0,part=0;
      while(y<canvas.height-4){
        const room=part===0?pageH-margin:pageH-2*margin;const ideal=y+room;
        const fitsAll=canvas.height-y<=pageH-(part===0?0:margin);
        const cut=(fitsAll||ideal>=canvas.height)?canvas.height:Math.max(y+1,Math.min(canvas.height,Math.floor(ideal),findCut(ctx,canvas.width,ideal,y+room*0.5)));
        if(part>0&&!regionHasInk(ctx,canvas.width,y,cut)){y=cut;continue}
        const h=cut-y,slice=document.createElement("canvas");slice.width=canvas.width;slice.height=Math.round(pageH);
        const sx=slice.getContext("2d");sx.fillStyle="#fff";sx.fillRect(0,0,slice.width,slice.height);sx.drawImage(canvas,0,y,canvas.width,h,0,part===0?0:margin,canvas.width,h);
        addImg(slice,0,PH);slice.width=slice.height=0;y=cut;part++;
      }
      canvas.width=canvas.height=0; // v2.11.0: تحرير ذاكرة اللوحة فورًا (مهم على الآيباد مع الملازم الطويلة)
    }
    onProgress("تجهيز الملف…");
    const blob=pdf.output("blob");
    return {blob,file:new File([blob],safeName(lecture.title)+".pdf",{type:"application/pdf"}),pages:pdf.getNumberOfPages()};
  }finally{stage.remove();document.body.classList.remove("pdfExporting");exporting=false}
}
global.NiborPDF={exportLecture,ensureLibs,safeName};
})(window);
