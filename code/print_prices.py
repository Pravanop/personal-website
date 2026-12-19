"""Read the gallery's local Excel table without additional Python packages."""
import json
import sys
from pathlib import Path
from zipfile import ZipFile
from xml.etree import ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
BOOK = ROOT / 'outputs/print-gallery/Print Prices.xlsx'
SIZES = ['A6', 'A5', 'A4', 'A3', 'A2', 'A1', '4″ × 4″', '6″ × 6″']


def rows(path):
    with ZipFile(path) as book:
        def xml(name):
            return ET.fromstring(book.read(name))

        def text(node):
            return ''.join(t.text or '' for t in node.iterfind('.//{*}t')).strip()

        shared = [text(i) for i in xml('xl/sharedStrings.xml')] if 'xl/sharedStrings.xml' in book.namelist() else []
        sheet = xml('xl/worksheets/sheet1.xml')
        for row in sheet.findall('{*}sheetData/{*}row'):
            cells = dict.fromkeys('ABCDEFG', '')
            for cell in row.findall('{*}c'):
                col = cell.get('r').rstrip('0123456789')
                if col not in cells:
                    continue
                if cell.find('{*}f') is not None:
                    raise ValueError(f"Enter a value instead of a formula in {cell.get('r')}")
                kind = cell.get('t')
                value = cell.findtext('{*}v') or ''
                cells[col] = shared[int(value)] if kind == 's' else text(cell) if kind == 'inlineStr' else value.strip()
            yield int(row.get('r')), list(cells.values())


def prices(records):
    gallery = json.loads((ROOT / '_data/sketchbook.json').read_text())
    titles = {g['id'] + '/' + w['number']: w['title'] for g in gallery for w in g['works']}
    offers = {}
    seen = set()
    if next(records, (0, []))[1] != ['Gallery ID', 'Artwork', 'Size', 'India (INR)', 'International (USD)', 'Print type', 'Edition size']:
        raise ValueError('Restore the original Prints headers and column order.')
    for n, (key, title, size, india, abroad, material, edition) in records:
        if not india and not abroad:
            continue
        def check(valid, message):
            if not valid:
                raise ValueError(f'Print Prices.xlsx row {n} — {message}')
        check(key in titles and title == titles[key], 'Match the gallery ID and plaque title.')
        check(size in SIZES, 'Choose a size from the list.')
        check((key, size) not in seen, 'Duplicate artwork and size.')
        seen.add((key, size))
        check(material in ('Art print', 'Canvas print'), 'Choose a print type.')
        options = {}
        if material == 'Canvas print':
            options['material'] = 'canvas print'
        if edition:
            check(edition.isdecimal() and int(edition) > 0, 'Use a positive edition size.')
            options['edition'] = int(edition)
        offer = offers.setdefault(key, dict(options, IN={}, INT={}))
        check(all(offer.get(k) == options.get(k) for k in ('material', 'edition')), 'Use the same print type and edition size for every size.')
        for region, value in [('IN', india), ('INT', abroad)]:
            if value:
                check(value.isdecimal() and 0 < int(value) <= 10**12, 'Enter positive whole prices or leave blank.')
                offer[region][size] = int(value)
    for offer in offers.values():
        for region in ('IN', 'INT'):
            offer[region] = {s: offer[region][s] for s in SIZES if s in offer[region]}
    return offers


if __name__ == '__main__':
    try:
        print(json.dumps(prices(rows(BOOK))))
    except (ValueError, OSError) as error:
        sys.exit(str(error))
