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
  for(const year of years) f.year.add(new Option(year,year));
  const table=el('table'), columns=make('div',null,'paper-columns'), searchYear=make('input');
  searchYear.type='search'; searchYear.inputMode='numeric'; searchYear.placeholder='Find year…'; searchYear.setAttribute('aria-label','Find examination year');
  searchYear.className='year-search';
  const infoBar=make('div',null,'paper-toolbar'), countYears=make('span',null,'paper-count');
  countYears.setAttribute('role','status');
  infoBar.append(countYears,searchYear);
  const papers=[];
  for(const paper of ['1','2']){
    const col=make('section',null,'paper-column'), heading=make('h2','Paper '+paper), list=make('div',null,'paper-list');
    heading.append(make('small','Leaving Cert Higher Level'));
    for(const year of years){
      const ctx=year+' · Paper '+paper, original=file({year,paper},'papers'), card=make('article',null,'paper-card');
      card.dataset.year=year;
      const thumb=link('',original,ctx,'paper-thumb'), fallback=make('span',null,'paper-fallback'), canvas=make('canvas');
      thumb.setAttribute('aria-label','Open original '+ctx);
      thumb.dataset.pdf=original;
      fallback.append(make('b',year),make('span','Paper '+paper),make('span','PDF'));
      canvas.setAttribute('aria-hidden','true');
      thumb.append(fallback,canvas);
      const details=make('div',null,'paper-details'), yearLink=link(year,original,ctx,'paper-year'), actions=make('div',null,'paper-actions');
      actions.append(link('Original',original,ctx),link('Solutions',file({year,paper},'worked'),ctx,'solution'),link('Marking scheme',scheme(year),ctx,'green'),link('Questions by topic',url({year,paper}),ctx));
      for(const a of [thumb,yearLink,...actions.querySelectorAll('a')]){if(!a.href.includes('?view=questions')){a.target='_blank';a.rel='noopener'}}
      details.append(yearLink,actions);card.append(thumb,details);list.append(card);papers.push(card);
    }
    col.append(heading,list);columns.append(col);
  }
  table.replaceChildren(infoBar,columns);
  function filterYears(){
    const value=searchYear.value.trim();let n=0;
    for(const card of papers){card.hidden=!!value&&!card.dataset.year.includes(value);if(!card.hidden)n++}
    countYears.textContent=n?n+' original papers · Newest first':'No matching papers';
  }
  searchYear.addEventListener('input',filterYears);filterYears();
  const yearStyles=make('style');
  yearStyles.textContent=`
    #years{background:#f4f7f7;padding:0 12px 15px;border-radius:8px}
    #years .years-note{padding:10px 0 0;margin:12px 0 5px}
    .paper-toolbar{display:flex;justify-content:space-between;align-items:center;gap:8px;margin:6px 0 10px}
    .paper-count{color:#607277;font-size:13px}
    .paper-toolbar .year-search{max-width:145px;margin:0;font:inherit;min-height:40px}
    .paper-columns{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px;align-items:start}
    .paper-column{min-width:0}.paper-column h2{position:sticky;top:0;z-index:3;font-size:18px;margin:0 0 8px;padding:11px 8px;background:#f4f7f7;border-bottom:2px solid #31545b}
    .paper-column h2 small{display:block;color:#607277;font-size:12px;font-weight:400}
    .paper-list{display:flex;flex-direction:column;gap:8px}
    .paper-card{display:grid;grid-template-columns:68px minmax(0,1fr);gap:12px;min-height:112px;align-items:center;background:white;border:1px solid #dce4e4;border-radius:8px;padding:9px;min-width:0}
    .paper-card:hover{border-color:#aabdc1}
    .paper-thumb{display:flex;align-items:center;justify-content:center;position:relative;width:68px;height:92px;background:#eef2f4;border:1px solid #c9d4d8;border-radius:3px;box-shadow:0 1px 3px #142b3115;text-decoration:none}
    .paper-thumb canvas{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;opacity:0;background:#fff;border-radius:2px}
    .paper-thumb.ready canvas{opacity:1}.paper-thumb.ready .paper-fallback{visibility:hidden}
    .paper-fallback{display:flex;flex-direction:column;text-align:center;gap:2px;font-size:10px;color:#52666e;font-weight:600}.paper-fallback b{font-size:15px}
    .paper-details{min-width:0}.paper-year{font-size:22px;font-weight:750;color:#172a2c;text-decoration:none;line-height:1.15}
    .paper-actions{display:flex;gap:4px 11px;flex-wrap:wrap;align-items:center;margin-top:6px}.paper-actions a{font-size:12px;line-height:1.3;min-height:30px;display:inline-flex;align-items:center}.paper-actions .solution{font-weight:650}
    @media(max-width:600px){#years{padding:0 4px 10px}.paper-columns{gap:7px}.paper-column h2{font-size:16px;padding:9px 3px}.paper-column h2 small{font-size:10px}.paper-card{grid-template-columns:44px minmax(0,1fr);gap:6px;min-height:104px;padding:6px}.paper-thumb{width:44px;height:62px}.paper-year{font-size:18px}.paper-actions{gap:0;flex-direction:column;align-items:flex-start;margin-top:1px}.paper-actions a{font-size:11px;min-height:27px}.paper-fallback{font-size:8px}.paper-fallback b{font-size:11px}}
    @media(max-width:350px){.paper-card{grid-template-columns:1fr;justify-items:center;text-align:center}.paper-actions{align-items:center}.paper-thumb{width:50px;height:68px}}
  `;
  document.head.append(yearStyles);
  if(!params.has('view')&&!['strand','section','year','paper','q'].some(n=>params.has(n))){
    import('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.min.mjs').then(pdfjs=>{
      pdfjs.GlobalWorkerOptions.workerSrc='https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.worker.min.mjs';
      if(!('IntersectionObserver' in window))return;
      let running=0, queue=[];
      async function cover(thumb){
        let doc;
        try{
          doc=await pdfjs.getDocument({url:thumb.dataset.pdf,disableAutoFetch:true,disableStream:true,rangeChunkSize:65536}).promise;
          const page=await doc.getPage(1),base=page.getViewport({scale:1}),v=page.getViewport({scale:250/base.width}),canvas=thumb.querySelector('canvas');
          canvas.width=Math.ceil(v.width);canvas.height=Math.ceil(v.height);await page.render({canvasContext:canvas.getContext('2d'),viewport:v}).promise;
          thumb.classList.add('ready');
        }catch(e){/* Original PDF link stays usable if cover preview is unavailable. */}finally{await doc?.destroy()}
      }
      function drain(){while(running<3&&queue.length){const thumb=queue.shift();running++;cover(thumb).finally(()=>{running--;drain()})}}
      const observer=new IntersectionObserver(entries=>{for(const entry of entries)if(entry.isIntersecting){observer.unobserve(entry.target);queue.push(entry.target)}drain()},{rootMargin:'140px'});
      table.querySelectorAll('.paper-thumb').forEach(t=>observer.observe(t));
    }).catch(()=>{});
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
