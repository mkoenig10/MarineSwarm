/* The Perk tree screen (docs/adr/0009): does showPerkTree actually build the
   run's board, reveal it whole, spend a pick and gate the next rung?

   Like tools/tree.js this needs a DOM it can read back rather than the usual
   write-only Proxy, so it uses the same hybrid trick: getElementById returns
   the harness Proxy for everything the boot code touches, and a real
   recording element for the four ids the Perk tree screen owns.

   Run: node tools/perktree.js */
const fs=require('fs'),path=require('path'),vm=require('vm');
const {script,anyProxy}=require('./harness');
function mkEl(tag){const el={tag,children:[],style:{},attrs:{},handlers:{},_text:'',innerHTML:'',
  appendChild(c){el.children.push(c);return c;},removeChild(c){const i=el.children.indexOf(c);if(i>=0)el.children.splice(i,1);return c;},
  setAttribute(k,v){el.attrs[k]=v;},getAttribute(k){return el.attrs[k];},
  addEventListener(t,f){(el.handlers[t]=el.handlers[t]||[]).push(f);},removeEventListener(){},
  get firstChild(){return el.children[0]||null;},getContext:()=>anyProxy(),
  getBoundingClientRect:()=>({x:0,y:0,width:0,height:0,top:0,left:0,right:0,bottom:0}),
  focus(){},blur(){},remove(){},insertBefore(c){el.children.unshift(c);return c;},
  querySelector(){return null;},prepend(){}};
  el.classList={_s:new Set(),add(...c){c.forEach(x=>el.classList._s.add(x));},
    remove(...c){c.forEach(x=>el.classList._s.delete(x));},
    toggle(c,on){on?el.classList._s.add(c):el.classList._s.delete(c);},
    contains(c){return el.classList._s.has(c);}};
  Object.defineProperty(el,'textContent',{get(){return el._text;},set(v){el._text=v;if(v==='')el.children.length=0;}});
  Object.defineProperty(el,'className',{get(){return [...el.classList._s].join(' ');},
    set(v){el.classList._s=new Set(String(v).split(/\s+/).filter(Boolean));}});
  const sa=el.setAttribute; el.setAttribute=(k,v)=>{if(k==='class')el.className=v;else sa(k,v);};
  return el;}
const REAL={}; const REALIDS=['perkTree','perkTip','perkSub','btnPerkGo'];
for(const id of REALIDS)REAL[id]=mkEl('div');
const html=fs.readFileSync(path.join(__dirname,'..','marine-swarm.html'),'utf8');
const timers=[];let tid=1;
const doc=new Proxy({},{get(o,k){
  if(k==='createElement')return t=>mkEl(t);
  if(k==='createElementNS')return (ns,t)=>mkEl(t);
  if(k==='getElementById')return id=>REAL[id]||anyProxy();
  if(k==='querySelector')return ()=>anyProxy();
  if(k==='querySelectorAll')return ()=>[];
  if(k==='addEventListener')return ()=>{};
  return anyProxy();}});
const win={addEventListener:()=>{},removeEventListener:()=>{},requestAnimationFrame:()=>0,
  matchMedia:()=>({matches:false,addEventListener:()=>{}}),innerWidth:1280,innerHeight:720,
  devicePixelRatio:1,getComputedStyle:()=>({getPropertyValue:()=>''})};
const sandbox={window:win,document:doc,navigator:{userAgent:'node'},localStorage:undefined,
  requestAnimationFrame:()=>0,setTimeout:(f)=>{timers.push({id:tid,f});return tid++;},
  clearTimeout:(id)=>{const i=timers.findIndex(t=>t.id===id);if(i>=0)timers.splice(i,1);},
  setInterval:()=>0,addEventListener:()=>{},matchMedia:()=>({matches:false,addEventListener:()=>{}}),
  Math:Object.create(Math),console};
sandbox.globalThis=sandbox;sandbox.self=sandbox;
vm.createContext(sandbox);vm.runInContext(script(html),sandbox,{timeout:20000});
const ms=win.__ms;
let fail=0;const ok=(n,c,x)=>c?console.log('  ok   '+n):(fail++,console.log('  FAIL '+n+' -> '+x));

ms.GAUNT.run={rung:1,seed:555,ph:'tree',picks:1,own:[],log:[]};
ms.showPerkTree();
const all=(el,cls,out)=>{out=out||[];for(const c of el.children||[]){
  if(c.classList&&c.classList.contains(cls))out.push(c);all(c,cls,out);}return out;};
const nodes=all(REAL.perkTree,'tnode');
ok('15 nodes rendered',nodes.length===15,nodes.length);
ok('3 lanes rendered',all(REAL.perkTree,'tlane').length===3);
ok('every node shows a perk name',nodes.every(n=>n.children[0]._text.length>2));
ok('header shows the pick',/1 PICK/.test(REAL.perkSub._text),REAL.perkSub._text);
ok('next-rung button disabled while a pick is unspent',REAL.btnPerkGo.disabled===true);
const st=el=>el.classList.contains('own')?'own':el.classList.contains('lock')?'lock'
  :el.classList.contains('aff')?'buy':'open';
ok('tier 0 is buyable',st(nodes[0])==='buy',st(nodes[0]));
ok('tier 1 is locked but revealed',st(nodes[1])==='lock'&&nodes[1].children[0]._text.length>2);
/* hold a locked node: it must still inspect */
nodes[4].handlers.pointerdown.forEach(f=>f({stopPropagation(){}}));
timers.splice(0).forEach(t=>t.f());
ok('holding a locked node inspects it',/—/.test(REAL.perkTip.innerHTML),REAL.perkTip.innerHTML);
nodes[4].handlers.pointerup.forEach(f=>f({}));
/* tap tier 0 of OFFENCE: spends the pick */
nodes[0].handlers.pointerdown.forEach(f=>f({stopPropagation(){}}));
nodes[0].handlers.pointerup.forEach(f=>f({}));
ok('tap buys the node',ms.GAUNT.run.own.join(',')==='0',ms.GAUNT.run.own.join(','));
ok('pick is spent',ms.GAUNT.run.picks===0);
ok('node repaints as owned',st(nodes[0])==='own',st(nodes[0]));
ok('its dependant opens',st(nodes[1])==='open',st(nodes[1]));
ok('button enabled once the pick is spent',REAL.btnPerkGo.disabled===false);
ok('perk recorded',ms.gauntPerks(ms.GAUNT.run).length===1,JSON.stringify(ms.gauntPerks(ms.GAUNT.run)));
/* a second tap must not buy with 0 picks */
nodes[5].handlers.pointerdown.forEach(f=>f({stopPropagation(){}}));
nodes[5].handlers.pointerup.forEach(f=>f({}));
ok('no pick, no purchase',ms.GAUNT.run.own.length===1);
console.log(fail?'\nFAILURES '+fail:'\nPERK UI OK');
process.exit(fail?1:0);
