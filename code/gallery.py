"""Sync local artwork and Word plaques to the files used by Eleventy."""
from pathlib import Path
from xml.etree import ElementTree as ET
from zipfile import ZipFile
from tempfile import TemporaryDirectory
import hashlib, json, re, subprocess, os

os.chdir(Path(__file__).resolve().parents[1])
catalog = Path('_data/sketchbook.json')
groups = json.loads(catalog.read_text())
rooms = {g['id']:g for g in groups}
mounts = {'ivory','charcoal','np'}
def check(condition, message):
    if not condition:
        raise SystemExit('Gallery: ' + message)

def cell_text(cell):
    return '\n'.join(''.join(('\n' if t.tag == 'w:br' else t.text or '') for t in p.iter() if t.tag in ('w:t','w:br')) for p in cell.findall('w:p')).strip()

with ZipFile('Gallery Plaques.docx') as doc:
    root = ET.fromstring(doc.read('word/document.xml'))
for el in root.iter():
    el.tag = el.tag.replace('{http://schemas.openxmlformats.org/wordprocessingml/2006/main}', 'w:')
entries = {}
for table in root.iter('w:tbl'):
    rows = [[cell_text(c) for c in row.findall('w:tc')] for row in table.findall('w:tr')]
    slug = rows[0][0]
    check(slug in rooms and rows[0][1:] == ['No.', 'Title', 'Mount', 'Plaque'], 'Restore the table headings for ' + slug)
    for row in rows[1:]:
        if not any(row[1:]): continue
        check(len(row)==5, 'Expected five columns in ' + slug)
        _, num, title, mount, caption = row
        check(re.fullmatch('[0-9]+', num) and title and caption, 'Fill in number, title and plaque for ' + slug + ' ' + title)
        key = slug, num.zfill(2)
        check(key not in entries, 'Duplicate Word number ' + '/'.join(key))
        mount = mount.lower() or 'np'
        if mount in {'no', 'none', 'no mount'}: mount = 'np'
        check(mount in mounts, 'Use Ivory, Charcoal or NP for ' + title)
        entries[key] = (title, mount, caption)

def export(src, dest, tmp):
    if src.suffix.lower()=='.pdf':
        info = subprocess.check_output(['pdfinfo',src],text=True)
        check(re.search(r'^Pages:\s+1$', info, re.M), 'Expected one page in ' + str(src))
        subprocess.run(['pdftoppm','-singlefile','-scale-to','2200','-png',src,tmp/'page'],check=True)
        src = tmp/'page.png'
    if src.suffix.lower()=='.webp':
        subprocess.run(['dwebp',src,'-quiet','-o',tmp/'web.png'],check=True)
        src = tmp/'web.png'
    info = subprocess.check_output(['sips','-g','pixelWidth','-g','pixelHeight',src],text=True)
    w,h = map(int,re.findall(r'pixel\w+: (\d+)',info))
    resize = ['-resize','2200','0'] if w>h else ['-resize','0','2200']
    subprocess.run(['cwebp','-quiet','-q','89',*(resize if max(w,h)>2200 else []),src,'-o',dest],check=True)

with TemporaryDirectory(dir='.') as folder:
    tmp=Path(folder)
    pending=[]
    for slug,g in rooms.items():
        old={a['number']:a for a in g['works']}
        by_title={a['title']:a for a in g['works']}
        works=[]
        sources={}
        source_folder = Path('assets/images/sketchbook') / g.get('sourceFolder', slug)
        for src in source_folder.iterdir():
            if src.name.startswith('.') or not src.is_file(): continue
            m=re.fullmatch(r'([0-9]+)[_-].+\.(jpg|jpeg|png|webp|pdf)',src.name,re.I)
            if not m: continue
            num=m[1].zfill(2)
            check(num not in sources, 'Two files share number '+slug+'/'+num)
            sources[num]=src
        for num,a in old.items():
            check((slug,num) in entries, 'Missing Word row for '+slug+'/'+num)
        for key in sorted([k for k in entries if k[0]==slug],key=lambda k:int(k[1])):
            num=key[1]
            title,mount,caption=entries[key]
            check(num in sources, 'Missing numbered source for '+slug+'/'+num)
            src=sources[num]
            digest=hashlib.sha256(src.read_bytes()).hexdigest()
            dest=Path('assets/art')/slug/(num+'.webp')
            prior=old.get(num,{})
            if not dest.exists() or prior.get('sourceHash')!=digest:
                out=tmp/(slug+num+'.webp')
                export(src,out,tmp)
                pending.append((out,dest))
            metadata=by_title.get(title,prior if prior.get('sourceHash')==digest else {})
            works.append(dict(number=num,title=title,caption=caption,mount=mount,
                              alt=metadata.get('alt',title),
                              image='/'+dest.as_posix(),sourceHash=digest))
        for num in sources:
            if (slug,num) not in entries: print('Waiting for plaque:',sources[num])
        g['works']=works
    for out,dest in pending:
        dest.parent.mkdir(parents=True,exist_ok=True)
        out.replace(dest)
    updated=tmp/'catalog.json'
    updated.write_text(json.dumps(groups,indent=2,ensure_ascii=False)+'\n')
    updated.replace(catalog)
print(f'{len(entries)} plaques ready. {len(pending)} images converted.')
