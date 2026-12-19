"""Package only the built pages and their web assets for Bluehost."""
from hashlib import sha256
from html import escape
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urlsplit
from zipfile import ZipFile, ZIP_DEFLATED
import json
import re
import xml.etree.ElementTree as ET

root = Path('.gallery-preview')
origin = json.loads(Path('_data/site.json').read_text())['origin']
files = {'robots.txt', 'sitemap.xml'}
links = set()
redirects = Path('deploy-redirects')


class Links(HTMLParser):
    def handle_starttag(self, tag, attrs):
        for name, value in attrs:
            if name in ('src', 'href', 'content') and value and value.startswith(('/', origin + '/')):
                links.add(unquote(urlsplit(value).path))


for name in ('index.html', 'sketchbook/index.html', 'writing/index.html', 'about/index.html', 'photography/index.html'):
    if not (root / name).is_file():
        raise ValueError('Missing page ' + name)
if 'data-prices=' not in (root / 'sketchbook/index.html').read_text():
    raise ValueError('Print catalogue missing')
for f in root.rglob('*.html'):
    key = f.relative_to(root).as_posix()
    files.add(key)
    page = f.read_text()
    if '/personal-website/' in page or 'Invalid DateTime' in page or 'mybluehost.me' in page:
        raise ValueError('Unexpected content in ' + key)
    Links().feed(page)
    # Preserve old GitHub Pages paths after the move.
    dest = escape(origin + '/' + key.removesuffix('index.html'), quote=True)
    target = redirects / key
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(f'<!doctype html><meta charset="utf-8"><title>Pravan Omprakash</title>'
                      f'<link rel="canonical" href="{dest}"><meta http-equiv="refresh" content="0;url={dest}">'
                      f'<a href="{dest}">Continue to pravanomprakash.org</a>')
for loc in ET.parse(root / 'sitemap.xml').findall('.//{*}loc'):
    if not loc.text.startswith(origin + '/'):
        raise ValueError('Incorrect sitemap origin')
    links.add(unquote(urlsplit(loc.text).path))
for url in links:
    key = url.lstrip('/')
    if (root / key).is_dir():
        key += 'index.html'
    if not (root / key).is_file():
        raise ValueError('Broken link ' + url)
    files.add(key)
with ZipFile('portfolio.zip', 'w', ZIP_DEFLATED) as archive:
    for key in sorted(files):
        if not re.fullmatch(r'[a-zA-Z0-9_&/-]+\.(html|css|js|jpg|jpeg|webp|png|xml|txt|svg|gif|ico|woff2)', key):
            raise ValueError('Unsupported web file ' + key)
        archive.write(root / key, key)
Path('portfolio.sha256').write_text(sha256(Path('portfolio.zip').read_bytes()).hexdigest() + '\n')
print(f'Packaged {len(files)} files for {origin}')
