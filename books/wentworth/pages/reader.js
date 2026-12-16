'use strict';
const byId=id=>document.getElementById(id);
const paper=byId('paper'), viewer=byId('viewer'), side=byId('side'), list=byId('list');
const q=byId('q'), num=byId('num'), source=byId('source'), part=byId('part'), code=byId('code');
const small=matchMedia('(max-width:840px)');
const labels=['Credits','Notes','Title','Copyright','Preface','iv','v','Contents'];
const pageName=p=>p<1?labels[p+7]:p>253?'Licence '+(p-253):'Page '+p;
const pageCode=p=>p<1?'F'+(p+8):p>253?'L'+(p-253):String(p);
const norm=s=>s.normalize('NFKC').toLowerCase().trim().replace(/\s+/g,' ');
const make=(tag,text,cls)=>{
  const el=document.createElement(tag);
  if(text!=null) el.textContent=text;
  if(cls) el.className=cls;
  return el;
};
let book, outlines, searchText, texParts, page=1, key='p1', tab='chapters', request=0;
const batches=new Map();
async function load(file){
  const res=await fetch('data/'+file);
  if(!res.ok) throw Error('Could not load '+file);
  if(file.endsWith('.json')) return res.json();
  return new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).json();
}
function pages(p){
  const n=Math.floor((p+7)/16);
  if(!batches.has(n)){
    batches.set(n,load('pages-'+String(n).padStart(2,'0')+'.bin').catch(e=>{batches.delete(n);throw e;}));
    if(batches.size>5) batches.delete(batches.keys().next().value);
  }
  return batches.get(n);
}
function showSide(yes){
  document.body.classList.toggle('hide',!yes);
  byId('contents').setAttribute('aria-expanded',String(yes));
  side.inert=!yes;
}
showSide(!small.matches);
small.addEventListener('change',()=>showSide(!small.matches));
byId('contents').onclick=()=>showSide(side.inert);
function chapter(p){
  return p<1?[-7,'Front matter']:book.chapters.filter(([start])=>start<=p).at(-1);
}
function go(k){
  if(small.matches) showSide(false);
  if(location.hash==='#'+k) render();
  else location.hash=k;
}
function turn(delta){
  if(page+delta>=-7&&page+delta<=261) go('p'+(page+delta));
}
byId('prev').onclick=byId('previousPage').onclick=()=>turn(-1);
byId('next').onclick=byId('nextPage').onclick=()=>turn(1);
num.onfocus=()=>num.select();
byId('jump').onsubmit=e=>{
  e.preventDefault();
  const v=num.value.toUpperCase().trim();
  const p=/^F[1-8]$/.test(v)?+v[1]-8:/^L[1-8]$/.test(v)?+v[1]+253:/^\d+$/.test(v)&&+v>=1&&+v<=253?+v:NaN;
  if(!Number.isFinite(p)){num.select();return;}
  num.blur();go('p'+p);
};
num.onblur=()=>num.value=pageCode(page);
if(!document.fullscreenEnabled) byId('full').style.display='none';
byId('full').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen();
document.onfullscreenchange=()=>{
  const text=document.fullscreenElement?'Exit full screen':'Full screen';
  byId('full').title=text;byId('full').setAttribute('aria-label',text);
};
document.addEventListener('keydown',e=>{
  if(source.open||e.altKey||e.ctrlKey||e.metaKey) return;
  if(e.key==='Escape'){
    if(q.value){q.value='';menu();highlight();}
    else if(small.matches) showSide(false);
    e.target.blur();return;
  }
  if(e.target.matches('input,select,textarea')) return;
  if(e.key==='/'){e.preventDefault();showSide(true);q.focus();q.select();}
  if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();turn(e.key==='ArrowRight'?1:-1);}
});
function link(label,k,cls=''){
  const a=make('a',label,cls);
  a.href='#'+k;
  if(k===key)a.setAttribute('aria-current','location');
  return a;
}
function row(title,k,number='',prefix=''){
  const a=link(null,k,'row');
  if(prefix)a.append(make('span',prefix,'number'));
  a.append(make('span',title));
  if(number)a.append(make('small',number));
  return a;
}
function exerciseRow(n,exercise){
  const group=make('div',null,'entry');
  group.append(row('Exercise '+n,'e'+n,exercise[0]),link('Answers','a'+n,'row'));
  return group;
}
function menu(scroll=false){
  if(!book)return;
  list.replaceChildren();
  const term=norm(q.value);
  for(const btn of document.querySelectorAll('nav button')) btn.setAttribute('aria-pressed',String(!term&&tab===btn.dataset.tab));
  if(term){
    const matches=[], target=term.match(/^(?:ex(?:ercise)?|ans(?:wer)?s?)\s*\.?\s*(\d+)$/);
    if(target&&book.exercises[+target[1]-1]) matches.push(exerciseRow(+target[1],book.exercises[+target[1]-1]));
    if(/^\d+$/.test(term)&&+term>0&&+term<=253)matches.push(row('Page '+term,'p'+(+term)));
    for(const [n,title,p] of book.articles) if(title&&norm(title).includes(term))matches.push(row(title,'t'+n,p,'§'+n));
    if(!searchText){list.append(...matches,make('div','Opening the search index…','sub'));return;}
    const hits=[];
    searchText.forEach((s,i)=>{
      const pos=norm(s).indexOf(term); if(pos===-1)return;
      const p=i-7, a=link(null,'p'+p,'row result');
      const from=Math.max(0,pos-35), to=pos+term.length+65;
      a.append(make('small',pageName(p)+' · '+chapter(p)[1]),document.createTextNode((from?'…':'')+s.slice(from,pos)),make('mark',s.slice(pos,pos+term.length)),document.createTextNode(s.slice(pos+term.length,to)+(to<s.length?'…':'')));
      hits.push(a);
    });
    if(matches.length)list.append(...matches);
    list.append(make('div',hits.length===1?'1 page':hits.length+' pages','sub'),...hits);
  } else if(tab==='chapters'){
    for(const [p,title] of book.chapters.slice(0,-1)){
      const a=row(title,'p'+p,p);
      if(chapter(page)[0]===p)a.setAttribute('aria-current','location');
      list.append(a);
    }
    list.append(make('div','About this edition','sub'));
    for(const [p,label] of [[-5,'Title page'],[-3,'Preface'],[0,'Printed contents'],[-7,'Gutenberg credits'],[-6,'Transcriber’s note'],[254,'Licence']])list.append(row(label,'p'+p));
  } else {
    let last='';
    const addTitle=p=>{
      const c=chapter(p)[1];
      if(c!==last){list.append(make('div',c,'sub'));last=c;}
    };
    if(tab==='topics'){
      for(const [n,title,p] of book.articles)if(title){addTitle(p);list.append(row(title,'t'+n,p,'§'+n));}
    }else{
      book.exercises.forEach((ex,i)=>{addTitle(ex[0]);list.append(exerciseRow(i+1,ex));});
    }
  }
  const active=list.querySelector('[aria-current]');
  if(scroll&&active)list.scrollTop=Math.max(0,active.offsetTop-list.offsetTop-list.clientHeight*.35);
}
document.querySelectorAll('nav button').forEach(btn=>btn.onclick=()=>{
  tab=btn.dataset.tab;q.value='';list.scrollTop=0;menu(true);highlight();
});
q.oninput=()=>{list.scrollTop=0;menu();highlight();};
q.onkeydown=e=>{if(e.key==='Enter'){const a=list.querySelector('a');if(a){e.preventDefault();a.click();}}};
document.addEventListener('click',e=>{
  const a=e.target.closest('a[href^="#"]');
  if(a&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey){e.preventDefault();go(a.hash.substring(1));}
});
function highlight(){
  const term=norm(q.value);
  const words=[...paper.querySelectorAll('.words span')];
  let first=null;
  for(let i=0;i<words.length;i++){
    const w=words[i];w.classList.remove('match');
    if(!term)continue;
    const candidate=norm(w.textContent);
    if(!term.includes(' ')&&candidate.includes(term)){
      w.classList.add('match');first??=w;
    }else if(term.includes(' ')&&candidate.includes(term.split(' ')[0])){
      const end=i+term.split(' ').length;
      if(norm(words.slice(i,end).map(x=>x.textContent).join(' ')).includes(term)){
        words.slice(i,end).forEach(x=>x.classList.add('match'));first??=w;
      }
    }
  }
  return first;
}
function draw([body,words,links],focusY){
  const used=new Set();
  const drawing=body.replace(/@(\d+),([\d.-]+),([\d.-]+),([\d.-]+)(b?);/g,(_,id,size,x,y,blue)=>{
    used.add(id);
    return '<use href="#g'+id+'" transform="matrix('+size+' 0 0 -'+size+' '+x+' '+y+')"'+(blue?' fill="#0000ff"':'')+'/>';
  });
  const defs=Array.from(used,id=>'<path id="g'+id+'" d="'+outlines[id]+'"/>').join('');
  paper.innerHTML='<svg aria-hidden="true" viewBox="0 0 342 504" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink"><defs>'+defs+'</defs>'+drawing+'</svg>';
  if(focusY){
    const band=make('div',null,'band');
    band.style.cssText='top:'+(focusY-2)/5.04+'%;height:3.3%';paper.append(band);
  }
  const layer=make('div',null,'words');
  const measure=document.createElement('canvas').getContext('2d');
  measure.font='100px Georgia, serif';
  for(const [x,y,w,h,word] of words){
    const span=make('span',word+' ');
    const scale=100*w/(h*measure.measureText(word).width)||1;
    span.style.cssText='left:'+x/34.2+'%;top:'+y/50.4+'%;font-size:'+h/34.2+'cqw;transform:scaleX('+scale+')';
    layer.append(span);
  }
  for(const [x,y,r,b,p] of links){
    const a=link(null,'p'+p);
    a.setAttribute('aria-label','Go to '+pageName(p));a.title=pageName(p);
    a.style.cssText='left:'+x/3.42+'%;top:'+y/5.04+'%;width:'+(r-x)/3.42+'%;height:'+(b-y)/5.04+'%';
    layer.append(a);
  }
  paper.append(layer);
}
document.addEventListener('copy',event=>{
  const selection=window.getSelection();
  if(!selection||selection.isCollapsed||!event.clipboardData||!paper.contains(selection.anchorNode)||!paper.contains(selection.focusNode))return;
  event.preventDefault();
  event.clipboardData.setData('text/plain',selection.toString().replace(/([a-z])- +([a-z])/g,'$1$2').trim());
});
function textLocation(){
  if(page<1)return page>=-3&&page<0?'../preface.html':'../';
  if(page>253)return '../edition.html#licence';
  const start=chapter(page)[0];
  const file=page>220?'answers.html':String(book.chapters.findIndex(c=>c[0]===start)+1).padStart(2,'0')+'.html';
  let section='';
  if(key[0]==='e'||key[0]==='a')section='e'+key.slice(1);
  else if(key[0]==='t')section='s'+key.slice(1);
  else if(page!==start){
    const choices=[];
    for(const [n,,p,y] of book.articles)if(p>=start&&p<=page)choices.push([p,y,'s'+n]);
    book.exercises.forEach(([p,y,a,ay],i)=>{
      if(p>=start&&p<=page)choices.push([p,y,'e'+(i+1)]);
      if(a>=start&&a<=page)choices.push([a,ay,'e'+(i+1)]);
    });
    choices.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
    section=(choices.find(c=>c[0]===page)||choices.at(-1))?.[2]||'';
  }
  return '../'+file+(section?'#'+section:'');
}

function setPairs(){
  const box=byId('pairs');box.replaceChildren();
  book.exercises.forEach(([p,y,a,ay],i)=>{
    const n=i+1;
    const [next=221,nextY=0,nextAnswer=254,nextAnswerY=0]=book.exercises[i+1]||[];
    const isAfter=(p1,y1,p2,y2)=>p1>p2||p1===p2&&y1>y2;
    const continued=page>p && chapter(page)[0]===chapter(p)[0] &&
      (page<next||page===next&&nextY>65) &&
      !book.articles.some(([,,start,top])=>isAfter(start,top,p,y)&&isAfter(page,65,start,top));
    if(page===p||continued)box.append(link('Answers '+n,'a'+n));
    if(page===a||(page>a&&(page<nextAnswer||page===nextAnswer&&nextAnswerY>65)))box.append(link('Ex. '+n,'e'+n));
  });
}
function locate(){
  const m=location.hash.match(/^#([peat])(-?\d{1,3})$/);
  if(m){
    const n=+m[2],type=m[1];
    if(type==='p'&&n>=-7&&n<=261)return [n,0,'p'+n];
    if(type==='t'&&book.articles[n-1])return [...book.articles[n-1].slice(2),'t'+n];
    if((type==='e'||type==='a')&&book.exercises[n-1]){
      const ex=book.exercises[n-1];
      return [...(type==='e'?ex.slice(0,2):ex.slice(2)),type+n];
    }
  }
  return [1,0,'p1'];
}
function fail(err){
  console.error(err);
  const msg=make('div','This page could not be opened. ','status');
  const retry=make('a','Retry');retry.href=location.href;retry.onclick=e=>{e.preventDefault();location.reload();};
  const original=make('a','Original edition');original.href='https://www.gutenberg.org/ebooks/36670';
  msg.append(retry,' · ',original);paper.replaceChildren(msg);
}
async function render(){
  if(!book||!outlines)return;
  const ticket=++request;
  let y;
  [page,y,key]=locate();
  byId('textView').href=textLocation();
  num.value=pageCode(page);
  byId('context').textContent=key[0]==='t'?('§'+key.slice(1)+' '+book.articles[+key.slice(1)-1][1]):chapter(page)[1];
  byId('pageLabel').textContent=pageName(page);
  byId('prev').disabled=byId('previousPage').disabled=page===-7;
  byId('next').disabled=byId('nextPage').disabled=page===261;
  document.title=pageName(page)+' · Wentworth · The First Steps in Algebra';
  menu(!q.value);setPairs();
  try{
    const batch=await pages(page);
    if(ticket!==request)return;
    draw(batch[page],y);
    const hit=highlight();
    const top=y?paper.clientHeight*y/504:hit?.offsetTop||0;
    viewer.scrollTop=Math.max(0,top-55);
    if(small.matches&&side.inert) viewer.focus({preventScroll:true});
  }catch(e){if(ticket===request)fail(e);}
}
function indexTex(src){
  const chunks=[...src.matchAll(/^\\(Paragraph(?=\{\d+\.)|Exercise|AnsTo|Chapter|BackMatter|Answers)\b.*$/gm)];
  const items=[];
  chunks.forEach((m,i)=>{
    const type={Paragraph:'t',Exercise:'e',AnsTo:'a'}[m[1]];
    if(!type)return;
    const n=+m[0].match(/\{(\d+)\./)[1];
    const label=type==='t'?'§'+n+' '+(book.articles[n-1][1]||'Article'):type==='e'?'Exercise '+n:'Answers '+n;
    const [p,y]=type==='t'?book.articles[n-1].slice(2):book.exercises[n-1].slice(type==='a'?2:0);
    items.push({id:type+n,label,p,y,text:src.slice(m.index,chunks[i+1]?.index).trim()});
  });
  items.push({id:'all',label:'Complete TeX source',text:src});
  for(const item of items)part.add(new Option(item.label,item.id));
  return items;
}
function displayTex(){
  code.textContent=texParts.find(t=>t.id===part.value).text;
  code.scrollTop=0;byId('copy').textContent='Copy TeX';
}
part.onchange=displayTex;
byId('tex').onclick=async()=>{
  if(!book)return;
  source.showModal();code.textContent='Opening the TeX source…';
  try{
    texParts??=indexTex(await load('source.bin'));
    const record=texParts.find(t=>t.id===key)||texParts.find(t=>t.p===page)||
      (page>0&&page<=253?texParts.filter(t=>t.p<page).at(-1):null);
    part.value=record?.id||'all';displayTex();
  }catch(e){code.textContent='The original source is available on Project Gutenberg, book 36670.';console.error(e);}
};
byId('closeSource').onclick=()=>source.close();
byId('copy').onclick=async()=>{
  if(!texParts)return;
  try{await navigator.clipboard.writeText(code.textContent);byId('copy').textContent='Copied';}
  catch{const r=document.createRange();r.selectNodeContents(code);getSelection().removeAllRanges();getSelection().addRange(r);byId('copy').textContent='Text selected';}
};
window.addEventListener('hashchange',render);
async function start(){
  const [info,glyphs]=await Promise.all([load('book.json'),load('glyphs.bin'),pages(1)]);
  book=info;outlines=glyphs;
  await render();
  try{searchText=await load('search.bin');if(q.value)menu();}
  catch{q.placeholder='Find a topic';searchText=[];}
}
start().catch(fail);
