const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const source=fs.readFileSync('sw.js','utf8');
function setup({fail=false,peers=[]}={}){
 const handlers={},deleted=[],messages=[],scope='https://example.test/Classmath/';
 let activated=false;
 const cache={addAll:async()=>{if(fail)throw Error('missing asset')},match:async()=>new Response('cached')};
 const self={registration:{scope},addEventListener:(n,f)=>handlers[n]=f,skipWaiting:async()=>{activated=true},clients:{matchAll:async()=>peers,claim:async()=>{}}};
 vm.runInNewContext(source,{self,URL,Request,Response,caches:{open:async()=>cache,keys:async()=>['other-app','masar-education-2-19-0-math-symbols','nippur-class-cache-old','nippur-class-cache-v2.19.1'],delete:async k=>deleted.push(k)}});
 const run=(name,event={})=>{let promise;handlers[name]({...event,waitUntil:p=>promise=p});return promise};
 return {run,deleted,messages,activated:()=>activated,scope};
}
test('failed precache rejects installation',async()=>{const x=setup({fail:true});await assert.rejects(x.run('install'));assert.deepEqual(x.deleted,['nippur-class-cache-v2.19.1'])});
test('complete precache installs',async()=>{await setup().run('install')});
test('activation preserves unrelated and legacy caches',async()=>{const x=setup();await x.run('activate');assert.deepEqual(x.deleted,['nippur-class-cache-old'])});
test('second app window blocks activation',async()=>{const x=setup({peers:[{id:'b',url:'https://example.test/Classmath/'}]});await x.run('message',{data:{type:'SKIP_WAITING',protocol:'classmath-safe-update-v1'},source:{id:'a',postMessage:m=>x.messages.push(m.type)}});assert.equal(x.activated(),false);assert.deepEqual(x.messages,['UPDATE_BLOCKED_OTHER_TABS'])});
test('unrelated window does not block activation',async()=>{const x=setup({peers:[{id:'b',url:'https://example.test/Other/'}]});await x.run('message',{data:{type:'SKIP_WAITING',protocol:'classmath-safe-update-v1'},source:{id:'a'}});assert.equal(x.activated(),true)});

test('legacy client cannot force activation',async()=>{const x=setup();await x.run('message',{data:{type:'SKIP_WAITING'},source:{id:'a',postMessage:m=>x.messages.push(m.type)}});assert.equal(x.activated(),false);assert.deepEqual(x.messages,['UPDATE_BLOCKED_LEGACY_CLIENT'])});
