'use strict';
const el = id => document.getElementById(id);
function make(tag, label, cls) {
  const node=document.createElement(tag);
  if(label!=null) node.textContent=label;
  if(cls) node.className=cls;
  return node;
}
function link(text, path, context, cls) {
  const node=make('a',text,cls);
  node.href=path;
  if(context) node.setAttribute('aria-label', text+' · '+context);
  return node;
}
const file = (q,dir) => dir+'/'+q.year+'-P'+q.paper+'.pdf';
const scheme = year => 'papers/'+year+'-scheme.pdf';
const label = q => q.year+' · P'+q.paper+' · Q'+q.number;
const params=new URLSearchParams(location.search);
const strandNames={'1':'Statistics and probability','3':'Number','4':'Algebra'};
const shortNames = {'1.4':'Statistical reasoning','1.5':'Collecting and organising data','1.6':'Representing data','1.7':'Inference from data'};
const clean = str => str.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[-–_]/g,' ').replace(/[’']/g,'');
const number = n => n+' question'+(n===1?'':'s');
const url = args => '?'+new URLSearchParams({view:'questions',...args});
function init({questions:rows,sections}) {
  const f=el('filters').elements;
  const years=[...new Set(rows.map(r=>r.year))];
  const strands=[...new Set(rows.map(r=>r.strand))].sort();
  for(const s of strands) f.strand.add(new Option(s,s));
  const top=make('div',null,'row tablehead');
  for(const t of ['Year','Paper 1','Paper 2','SEC','']) top.append(make('span',t));
  el('table').append(top);
  for(const year of years){
    f.year.add(new Option(year,year));
    const r=make('div',null,'row');
    r.append(make('h3',year));
    for(const paper of ['1','2']){
      const group=make('div'), context=year+' · Paper '+paper;
      group.setAttribute('aria-label','Paper '+paper);
      group.append(link('Questions',file({year,paper},'papers'),context),link('Solutions',file({year,paper},'worked'),context));
      r.append(group);
    }
    r.append(link('Marking scheme',scheme(year),year,'green'),link('Find a question',url({year}),year,'guide'));
    el('table').append(r);
  }
  for(const [stem,title,name] of [['1','Statistics and Probability','statistics'],['4','Algebra','algebra']]){
    const panel=make('div',null,'topic'),links=make('div',null,'booklinks');
    const codes=Object.keys(sections).filter(k=>k[0]===stem);
    const count=rows.filter(q=>codes.some(c=>q.tags[c])).length;
    const base='booklets/'+name+'-';
    links.append(link('Questions',base+'questions.pdf',title,'primary'),link('Worked solutions',base+'worked.pdf',title));
    panel.append(make('h2',title),make('p',number(count)+' · A4 PDF'),links);
    for(const code of codes){
      const a=link('',url({section:code}),null,'section');
      a.append(make('b',code),make('span',sections[code].title),make('span',rows.filter(q=>q.tags[code]).length));
      panel.append(a);
    }
    el('topics').append(panel);
  }
  const names=['strand','section','year','paper','q'];
  function options(code=''){
    f.section.length=1;
    for(const [id,section] of Object.entries(sections)){
      if(!f.strand.value || f.strand.value===strandNames[id[0]]) f.section.add(new Option(id+' '+(shortNames[id]||section.title),id));
    }
    f.section.disabled=f.section.length===1;
    if(!f.section.disabled && sections[code] && (!f.strand.value || f.strand.value===strandNames[code[0]])) f.section.value=code;
  }
  for(const name of names) if(name!=='section' && params.has(name)) f[name].value=params.get(name);
  if(sections[params.get('section')]) f.strand.value=strandNames[params.get('section')[0]];
  options(params.get('section'));
  const search=new Map();
  for(const q of rows) search.set(q.id,clean([label(q),'paper '+q.paper,'question '+q.number,q.strand,q.skill,
    ...Object.entries(q.tags).map(([k,t])=>k+' '+sections[k].title+' '+t)].join(' ')));
  let filtered=[],checked=new Set(),revision=0,objectURL;
  function selection(){
    revision++;
    if(objectURL) URL.revokeObjectURL(objectURL);
    el('progress').replaceChildren();
    el('selected').textContent=checked.size+' of '+filtered.length+' selected';
    el('build').disabled=!checked.size;
  }
  function result(q){
    const row=make('article',null,'question'),h=make('h3'),desc=make('div'),actions=make('div',null,'actions');
    const title=label(q),box=make('input',null,'choice');
    box.type='checkbox';box.checked=checked.has(q.id);box.value=q.id;
    box.setAttribute('aria-label','Include '+title);
    box.onchange=()=>{box.checked ? checked.add(q.id):checked.delete(q.id);selection()};
    h.append(box,document.createTextNode(title));
    const meta=make('small',q.strand==='Algebra' && !Object.keys(q.tags).some(k=>k[0]==='4') ? 'Number' : q.strand);
    for(const code of Object.keys(q.tags).sort()) {
      const a=link(code,url({section:code}),sections[code].title);
      a.title=sections[code].title+' · '+q.tags[code];
      meta.append(a);
    }
    desc.append(meta,make('p',q.tags[f.section.value] || q.skill));
    const target=q.partPages?.[f.section.value] || q.first;
    actions.append(link('Question',file(q,'papers')+'#page='+target,title),
      link('Solution',file(q,'worked')+'#page='+target,title),
      link('SEC marks',scheme(q.year)+'#page='+q.marks,title,'green'));
    row.append(h,desc,actions);
    return row;
  }
  function render(sync=true){
    const section=f.section.value,strand=f.strand.value,terms=clean(f.q.value).trim().split(/\s+/);
    const scope=el('scope');
    scope.hidden=!section;
    if(section) scope.replaceChildren(make('strong',section+' '+sections[section].title),document.createTextNode(sections[section].skills));
    filtered=rows.filter(q=>(!f.year.value || f.year.value===q.year) && (!f.paper.value || f.paper.value===q.paper)
      && (!strand || (strand!=='Algebra' && q.strand===strand) || Object.keys(q.tags).some(c=>strandNames[c[0]]===strand))
      && (!section || q.tags[section]) && terms.every(t=>search.get(q.id).includes(t)));
    el('count').textContent=filtered.length?number(filtered.length):'No matching questions';
    el('builder').hidden=!filtered.length;
    checked=new Set(filtered.map(q=>q.id));
    selection();
    el('matches').replaceChildren(...filtered.map(result));
    if(sync) history.replaceState(null,'',url(Object.fromEntries(names.filter(n=>f[n].value).map(n=>[n,f[n].value]))));
  }
  el('filters').oninput=e=>{
    if(e.target===f.strand) options();
    if(e.target===f.section && f.section.value){
      const code=f.section.value;
      f.strand.value=strandNames[code[0]];
      options(code);
    }
    render();
  };
  el('filters').onsubmit=e=>e.preventDefault();
  el('filters').onreset=()=>setTimeout(()=>{options();render()},0);
  for(const id of ['all','none']) el(id).onclick=()=>{
    checked=new Set(id==='all'?filtered.map(r=>r.id):[]);
    for(const box of document.querySelectorAll('.choice')) box.checked=checked.has(box.value);
    selection();
  };
  el('edition').onchange=selection;
  el('build').onclick=async()=>{
    const active=++revision,progress=el('progress'),edition=el('edition').value;
    const chosen=filtered.filter(q=>checked.has(q.id));
    el('build').disabled=true;
    progress.textContent='Preparing pages…';
    try{
      if(!window.PDFLib) await new Promise((ok,fail)=>{
        const script=make('script');script.src='vendor/pdf-lib.min.js';script.onload=ok;script.onerror=fail;document.head.append(script);
      });
      const {PDFDocument,rgb}=window.PDFLib,output=await PDFDocument.create();
      const sets=edition==='pair'?['papers','worked']:[edition];
      const topic=sections[f.section.value]?.title || f.strand.value || 'Higher Level Mathematics';
      output.setTitle(topic+' | '+el('edition').selectedOptions[0].text);
      let cache=new Map(),key='',i=0;
      for(const q of chosen){
        if(key!==q.year+q.paper){cache.clear();key=q.year+q.paper}
        if(active!==revision) return;
        progress.textContent='Preparing '+(++i)+' of '+chosen.length+'…';
        for(const dir of sets){
          if(!cache.has(dir)){
            const r=await fetch(file(q,dir));
            if(!r.ok) throw Error('Unavailable PDF');
            cache.set(dir,await PDFDocument.load(await r.arrayBuffer()));
          }
          const pages=await output.copyPages(cache.get(dir),Array.from({length:q.last-q.first+1},(_,i)=>q.first-1+i));
          for(const [j,page] of pages.entries()){
            // The final part of Q7 and start of Q8 share a page on the 2017 paper.
            if(key==='20172' && q.first+j===12){
              const h=page.getHeight(),w=page.getWidth();
              const top=q.number===8;
              page.drawRectangle({x:0,y:top?h-503:0,width:w,height:top?503:h-503,color:rgb(1,1,1)});
            }
            output.addPage(page);
          }
        }
      }
      const bytes=await output.save();
      if(active!==revision)return;
      if(objectURL) URL.revokeObjectURL(objectURL);
      objectURL=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'}));
      const open=link('Open PDF',objectURL),save=link('Save PDF',objectURL);
      open.target='_blank'; open.rel='noopener';
      save.download='HL-Maths-'+(f.section.value||'selection')+'-'+edition+'.pdf';
      progress.replaceChildren(open,save,document.createTextNode(output.getPageCount()+' pages'));
    }catch(error){
      if(active===revision)progress.textContent='Could not assemble the PDF. Check your connection or try a smaller selection.';
    }finally{if(active===revision)el('build').disabled=false}
  };
  const page=params.get('view')==='booklets'?'booklets':params.get('view')==='questions'||names.some(n=>params.has(n))?'questions':'years';
  if(page==='questions') render(false);
  el(page).hidden=false;
  el(page+'Tab').setAttribute('aria-current','page');
  el('message').hidden=true;
}
fetch('catalogue.json').then(r=>r.json()).then(init).catch(()=>el('message').prepend('The question index could not load. '));
