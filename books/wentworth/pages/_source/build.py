"""Rebuild from the screen PDF and TeX for Gutenberg 36670.
Run python _source/build.py path/to/pdf path/to/tex in the reader folder.
Uses PyMuPDF and the Python standard library. The edition's front and end matter
are included. No OCR, substituted fonts, or equation transcriptions are used.
"""
import json, gzip, re, sys, unicodedata
from pathlib import Path
import fitz

out = Path("data")
out.mkdir(exist_ok=True)
doc = fitz.open(sys.argv[1])
src = Path(sys.argv[2]).read_text(encoding="utf-8")
assert len(doc) == 269
BATCH = 16

def normal(t):
    return unicodedata.normalize("NFKC",t)

def clean(t):
    t = t.replace('~',' ').replace(r'\Add{.}', '.').replace(r'\therefore','∴').replace(r'\dots','…').replace('^{2}','²').replace('$-$','−').replace('$','')
    return ' '.join(t.strip().rstrip('.').split())

def dump(name, data, compress=True):
    raw = json.dumps(data, ensure_ascii=False, separators=(',',':')).encode()
    (out/name).write_bytes(gzip.compress(raw, compresslevel=8, mtime=0) if compress else raw)

titles = {int(n):clean(t) for n,t in re.findall(r'^\\Paragraph\{(\d+)\.((?:[^{}]|\{[^{}]*\})*)\}',src,re.M)}
assert list(titles) == list(range(1,193))
chapters = [[n-8,t[8:].strip('.')] for level,t,n in doc.get_toc() if t.startswith('Chapter ')]
chapters += [[221,'Answers'],[254,'Licence']]
articles, exercises, answers, search, paths, batch = [], {}, {}, [], {}, {}
glyph = re.compile(r'<path id="(font_.*?)" d="(.*?)"/>\s*')
use = re.compile(r'<use (?:data-text="[^"]*" )?xlink:href="#(font_\d+_\d+)" transform="matrix\(([\d.-]+),0,0,-\2,([\d.-]+),([\d.-]+)\)"( fill="#0000ff")?/>\s*')
for i,page in enumerate(doc):
    p = i - 7
    assert (page.rect.width,page.rect.height) == (342,504)
    text = normal(page.get_text())
    if 1 <= p <= 253:
        lines = text.splitlines()
        assert str(p) in [*lines[:2],lines[-1]]
        if lines[1] == str(p):
            lines = lines[2:]
        elif lines[-1] == str(p):
            lines.pop()
        text = '\n'.join(lines)
    search.append(' '.join(re.sub(r'(?<=\w)-\n(?=[a-z])','',text).split()))
    # Keep headings and y coordinates from the printed page.
    if 1 <= p <= 220:
        for b in page.get_text('dict')['blocks']:
            for line in b.get('lines',[]):
                for span in line['spans']:
                    m = re.match(r'(\d+)\.',span['text'])
                    if m and span['font']=='CMBX12' and abs(span['origin'][0]-26.6)<.2:
                        n = int(m[1])
                        articles.append([n,titles[n],p,round(span['bbox'][1],1)])
    words = []
    words0 = page.get_text("words")
    for j,(x,y,r,b,word,*_) in enumerate(words0):
        words.append([round(x*10),round(y*10),round((r-x)*10),round((b-y)*10),normal(word)])
        if 1<=p<=253 and word=='Exercise' and j+1<len(words0) and re.fullmatch(r'\d+\.',words0[j+1][4]):
            n = int(words0[j+1][4][:-1])
            if p<=220:
                assert n not in exercises
                exercises[n] = [p,round(y,1)]
            else:
                assert int(words0[j+3][4])==exercises[n][0]
                answers[n] = [p,round(y,1)]
    # Retain exact page geometry. Deduplicate glyph outlines across the edition.
    svg = page.get_svg_image().split('>',1)[1].rsplit('</svg>',1)[0]
    lookup = {name:paths.setdefault(shape,len(paths)) for name,shape in glyph.findall(svg)}
    svg = glyph.sub('',svg)
    def encode(m):
        return '@'+','.join([str(lookup[m[1]]),m[2],m[3],m[4]])+('b' if m[5] else '')+';'
    svg = use.sub(encode,svg)
    assert '<use' not in svg and 'font_' not in svg and '<script' not in svg
    links = [[*(round(x,2) for x in l['from']),l['page']-7] for l in page.get_links() if l.get('page',-1)>=0]
    batch[p]=[svg,words,links]
    if (i+1)%BATCH==0 or i==len(doc)-1:
        dump('pages-%02d.bin'%(i//BATCH),batch)
        batch={}
assert list(exercises)==list(answers)==list(range(1,82))
assert [a[0] for a in articles]==list(titles)
assert sum(bool(a[1]) for a in articles)==113
dump("glyphs.bin",list(paths))
dump("search.bin",search)
dump("book.json",dict(batch=BATCH, chapters=chapters, articles=articles,
    exercises=[exercises[n]+answers[n] for n in exercises]),False)
print(len(paths),'glyphs',len(articles),'articles',len(exercises),'exercises',len(search),'pages')
# Keep the entire credited source intact, including macro definitions and licence.
dump("source.bin",src)
