'use strict';

const $ = id => document.getElementById(id);
const menu = $('contents'), toggle = $('toggle'), dialog = $('finder'), box = $('query');
const links = Array.from(menu.querySelectorAll('a'));
const current = menu.querySelector('[aria-current]');
function showMenu(open) {
  toggle.setAttribute('aria-expanded', String(open));
  menu.classList.toggle('open',open);
  if (open) revealPage();
}
function revealPage() {
  if (current.offsetTop + current.offsetHeight > menu.clientHeight) {
    menu.scrollTop = Math.max(0,current.offsetTop - menu.clientHeight/2);
  }
}
toggle.onclick = () => showMenu(!menu.classList.contains('open'));
document.addEventListener('click', event => {
  if (!toggle.contains(event.target) && !menu.contains(event.target)) showMenu(false);
});
revealPage();
const jump = $('jump');
if (jump) {
  const matchJump = () => {
    const m = location.hash.match(/^#(e\d+)/);
    jump.value = m ? m[1] : '';
  };
  jump.onchange = () => { if (jump.value) location.hash = jump.value; };
  window.addEventListener('hashchange',matchJump);
  matchJump();
}

// Use the chapter pages themselves as the search index. No third-party service.
const normal = s => s.toLowerCase().replace(/\s+/gu,' ').replace(/[’‘]/g,"'").replace(/−/g,'-').trim();
const chapters = links.slice(1,-1);
const index = chapters.map(link => ({
  href:link.href, label:'Contents', title:[...link.children].map(c=>c.textContent).join(' · '), score:0,
  terms: normal(link.lastElementChild.textContent)
}));
// Read native maths in a linear form for text snippets. Keep powers and
// denominators distinct, e.g. x² and 1/2, even outside a MathML context.
function asText(el) {
  if (el.nodeType === 3) return el.data;
  const kids = [...el.childNodes].map(asText);
  switch (el.localName) {
    case 'mphantom': return '';
    case 'mfrac': return kids.map(x=>/[+−]/.test(x) ? '('+x+')' : x).join('/');
    case 'msup': return kids[0] + ({'2':'²','3':'³'}[kids[1]] || '^('+kids[1]+')');
    case 'msqrt': return '√('+kids.join('')+')';
    case 'mtr': return kids.join('')+'  ';
    case 'br': return ' ';
    default: return kids.join('');
  }
}
function readChapter(doc, link) {
  const name = link.lastElementChild.textContent;
  const items = [];
  let section = '';
  for (const el of doc.querySelectorAll('article p[id],article h2[id]')) {
    let title = asText(el).replace(/\s+/gu,' ').trim();
    if (el.classList.contains('exercise')) {
      title = el.firstElementChild.textContent;
      section = title;
    } else if (el.classList.contains('section')) {
      section = '§ '+el.id.slice(1);
    } else if (el.tagName==='H2') section = '';
    if (!title) continue;
    const label = name + (section && section!==title ? ' · '+section : '');
    items.push({href:link.href+'#'+el.id,label,title,
      terms:normal((el.classList.contains('section') ? section+' ' : '')+title),
      score:el.tagName==='H2' ? 1 : el.classList.contains('section') ? 2 : 3});
  }
  return items;
}
let pending, ready=false, partial=false;
function buildIndex() {
  if (pending) return pending;
  pending = Promise.all(chapters.map(async link => {
    try {
      if (link === current) return readChapter(document,link);
      const response = await fetch(link.href);
      if (!response.ok) throw Error();
      const page = new DOMParser().parseFromString(await response.text(),'text/html');
      if (!page.querySelector('article')) throw Error();
      return readChapter(page,link);
    } catch {partial=true;return [];}
  })).then(pages => {
    index.push(...pages.flat());
    ready=true;
    if (dialog.open) results();
  });
  return pending;
}
function results() {
  const query = normal(box.value).replace(/^§\s*/,'§ ').replace(/^ex\.?\s+(\d+)/,'exercise $1');
  const matches = !query ? index.slice(0,chapters.length) :
    index.filter(row => /^(?:exercise|§) \d+$/.test(query) ?
      (row.terms===query || row.terms.startsWith(query+' ')) : row.terms.includes(query))
         .sort((a,b)=>a.score-b.score);
  const count = matches.length;
  const label = count===1 ? '1 match' : count+' matches';
  $('status').textContent = !query ? 'Browse by chapter or enter a word or phrase.' : !ready ?
    'Searching the chapters…' : (count>80 ? 'Showing the first 80 of '+count+' matches.' : count ? label : 'No matches. Try a shorter phrase.') +
    (partial ? ' Some chapters could not be loaded. Reload to try again.' : '');
  const list = $('results');
  list.replaceChildren();
  for (const row of matches.slice(0,80)) {
    const a = document.createElement('a'), small=document.createElement('small');
    small.textContent=row.label;
    const offset=Math.max(0,normal(row.title).indexOf(query)-50);
    a.append(small,(offset?'…':'')+row.title.slice(offset,offset+160)+(row.title.length>offset+160?'…':''));
    a.href=row.href;
    a.onclick=()=>dialog.close();
    list.append(a);
  }
  list.scrollTop=0;
}
$('find').onclick = () => { showMenu(false); dialog.showModal(); box.focus(); box.select(); results(); buildIndex(); };
$('close').onclick = () => dialog.close();
box.oninput=results;
box.onkeydown = e => {
  if (e.key==='Enter' && !e.isComposing) {
    e.preventDefault();
    buildIndex().then(()=>{if(dialog.open) $('results').querySelector('a')?.click();});
  }
  if (e.key==='ArrowDown') {e.preventDefault();$('results').querySelector('a')?.focus();}
};
dialog.addEventListener('click',e=>{
  if (e.target!==dialog) return;
  const b=dialog.getBoundingClientRect();
  if (e.clientX<b.left || e.clientX>b.right || e.clientY<b.top || e.clientY>b.bottom) dialog.close();
});
document.addEventListener('keydown',e=>{
  if (dialog.open) return;
  if (e.key==='Escape' && menu.classList.contains('open')) {showMenu(false);toggle.focus();}
  if (e.key==='/' && !e.altKey && !e.ctrlKey && !e.metaKey) {e.preventDefault();$('find').click();}
});

// Keep wide calculations at a readable scale. The longest retain their
// natural layout and can be scrolled without moving the whole page.
const reader=document.querySelector('article');
function fitMaths() {
  const candidates=[...reader.querySelectorAll('p:has(math), .plate, .work')];
  for (const node of candidates) {
    node.classList.remove('long');
    node.style.removeProperty('font-size');
  }
  const expand=candidates.filter(node=>node.parentElement.classList.contains('multicols') &&
    node.scrollWidth>node.clientWidth+1);
  expand.forEach(n=>n.classList.add('long'));
  const resize=candidates.filter(n=>n.clientWidth && n.scrollWidth>n.clientWidth+1)
    .map(n=>[n,parseFloat(getComputedStyle(n).fontSize),n.clientWidth/n.scrollWidth]);
  for (const [node,size,scale] of resize) {
    node.style.fontSize=Math.max(size*.81, size*scale*.98)+'px';
  }
}
let previousWidth=reader.clientWidth;
fitMaths();
new ResizeObserver(()=>{
  if (reader.clientWidth===previousWidth) return;
  previousWidth=reader.clientWidth;
  fitMaths();
}).observe(reader);

// The page view uses the original pagination and supplies the corresponding TeX.
{
  const original = document.createElement('a');
  original.textContent = 'Original pages & TeX';
  original.style.color = 'var(--green)';
  const file = location.pathname.split('/').pop();
  const chapter = parseInt(file,10);
  const start = [1,24,42,58,67,82,92,110,117,136,162,175,189,197,203][chapter-1];
  const initial = file==='answers.html' ? 221 : file==='preface.html' ? -3 :
    file==='edition.html' ? -6 : start || 1;
  const markers = Array.from(document.querySelectorAll('article [id]')).filter(node=>/^[se]\d+$/.test(node.id));
  function matchPage() {
    const target = location.hash.match(/^#([se]\d+)/);
    let id = target && target[1];
    if (scrollY>0 && (!id || !$(id) || $(id).getBoundingClientRect().bottom<0 ||
                     $(id).getBoundingClientRect().top>innerHeight)) {
      const current = markers.filter(node=>node.getBoundingClientRect().top<115).at(-1);
      id = current?.id;
    }
    const key = id ? id.replace(/^s/,'t').replace(/^e/,file==='answers.html'?'a':'e') : 'p'+initial;
    original.href = 'pages/#'+key;
  }
  menu.querySelector('.kicker').after(original);
  matchPage();
  window.addEventListener('hashchange',matchPage);
  original.addEventListener('pointerenter',matchPage);
  original.addEventListener('focus',matchPage);
  original.addEventListener('click',matchPage);
}
