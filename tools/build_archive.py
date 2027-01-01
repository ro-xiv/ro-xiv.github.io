"""Build an atomic Pages snapshot of public, watermarked RoXiv editions."""
import datetime
from http.client import HTTPException
import json
import os
from pathlib import Path
import re
import shutil
import tempfile
import time
import urllib.request as http

ROOT = Path(__file__).resolve().parents[1]
REVISION = os.environ.get('GITHUB_SHA') or 'local'
LIVE = 'https://ro-xiv.github.io/archive/catalog.json'
BUILTIN = '2612.0001'
LIMITS = dict(title=300, authors=300, abstract=4000, subject=120, keywords=300, note=2000)
MIB = 1024 ** 2


def require(condition, reason):
    if not condition:
        raise ValueError(reason)


class NoRedirect(http.HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


client = http.build_opener(NoRedirect)


def fetch(url, pdf=False):
    limit = (16 if pdf else 12) * MIB
    req = http.Request(url, headers={'Cache-Control': 'no-cache', 'User-Agent': 'RoXiv-Pages/1'})
    for attempt in range(3):
        try:
            with client.open(req, timeout=35) as response:
                mime = 'application/pdf' if pdf else 'application/json'
                require(response.status == 200 and response.headers.get_content_type() == mime,
                        'Unexpected response from public archive')
                data = response.read(limit + 1)
                require(len(data) <= limit, 'Public response exceeded size limit')
                if pdf:
                    require(data.startswith(b'%PDF-') and data.rstrip().endswith(b'%%EOF')
                            and b'startxref' in data[-1024:], 'Invalid or truncated PDF')
                    return data
                return json.loads(data)
        except (OSError, HTTPException) as error:
            if attempt == 2 or getattr(error, 'code', 500) < 429:
                raise RuntimeError('Public archive request failed') from None
            time.sleep(2 ** attempt)


def records(data, key):
    require(isinstance(data, dict) and isinstance(data.get(key), list), 'Invalid catalog')
    result = []
    for raw in data[key]:
        require(isinstance(raw, dict) and raw.get('status', 'published') == 'published',
                'Invalid public record')
        pid, version = raw.get('id'), raw.get('version', 1)
        require(isinstance(pid, str) and re.fullmatch(r'[0-9]{4}\.[0-9]{4,10}', pid)
                and type(version) is int and 1 <= version <= 999999999, 'Invalid edition')
        if pid == BUILTIN and version == 1:
            continue  # Supplied by papers.js and the original local PDF.
        pages, posted = raw.get('pages'), raw.get('posted')
        require(type(pages) is int and 1 <= pages <= 150, 'Invalid page count')
        require(isinstance(posted, str) and re.fullmatch(r'[0-9]{4}-[0-9]{2}-[0-9]{2}', posted),
                'Invalid posting date')
        datetime.date.fromisoformat(posted)
        row = dict(id=pid, version=version, pages=pages, posted=posted)
        for field, size in LIMITS.items():
            value = raw.get(field, '')
            require(isinstance(value, str) and len(value) <= size, 'Invalid metadata')
            row[field] = value
        require(all(row[k].strip() for k in ('title', 'authors', 'abstract')), 'Incomplete metadata')
        result.append(row)
    return sorted(result, key=lambda r: (r['id'], r['version']))


def latest(endpoint):
    rows = records(fetch(endpoint), 'papers')
    require(len({r['id'] for r in rows}) == len(rows), 'Duplicate paper ID')
    return rows


def unchanged(rows):
    if os.environ.get('GITHUB_EVENT_NAME') != 'schedule':
        return False
    try:
        current = fetch(LIVE)
        return (isinstance(current, dict) and current.get('revision') == REVISION
                and current.get('papers') == rows and isinstance(current.get('versions'), list))
    except (RuntimeError, ValueError):
        return False  # A missing site can be rebuilt from the public service.


def build():
    endpoint = re.search(r"""\bSUBMIT_API\s*=\s*['"]([^'"]+)['"]""",
                         (ROOT / 'app.js').read_text(encoding='utf-8')).group(1)
    require(endpoint == 'https://roxiv-submissions.zetazeta176.chatgpt.site/api',
            'Check the public catalog origin')
    endpoint += '/papers'
    papers = latest(endpoint)
    if unchanged(papers):
        print('Public catalog is current.')
        return False
    out = ROOT / '_site'
    require(not out.exists(), 'Use a clean workspace for the Pages build')
    with tempfile.TemporaryDirectory(dir=ROOT) as tmp:
        site = Path(tmp) / 'site'
        archive = site / 'archive'
        archive.mkdir(parents=True)
        for name in ('.nojekyll', 'index.html', 'style.css', 'app.js', 'papers.js', 'assets', 'papers'):
            src = ROOT / name
            require(not src.is_symlink() and not any(p.is_symlink() for p in src.rglob('*')),
                    'Unexpected symlink in static files')
            (shutil.copytree if src.is_dir() else shutil.copyfile)(src, site / name)
        versions = []
        total = 0
        for paper in papers:
            pid, last = paper['id'], paper['version']
            url = endpoint + '/' + pid
            history = records(fetch(url), 'versions') if last > 1 else [paper]
            start = 2 if pid == BUILTIN else 1
            require(len(history) == last - start + 1 and history[-1] == paper
                    and all(r['id'] == pid and r['version'] == i for i, r in enumerate(history, start)),
                    'Incomplete or inconsistent public history')
            for row in history:
                pin = pid + 'v' + str(row['version']) + '.pdf'
                data = fetch(endpoint + '/' + pin, pdf=True)
                total += len(data)
                require(total < 900 * MIB, 'Archive approaching Pages capacity')
                (archive / pin).write_bytes(data)
                versions.append(row)
        manifest = dict(revision=REVISION, papers=papers, versions=versions)
        payload = json.dumps(manifest, ensure_ascii=False, separators=(',', ':')).encode()
        require(len(payload) <= 12 * MIB, 'Catalog too large for a single file')
        (archive / 'catalog.json').write_bytes(payload)
        require(latest(endpoint) == papers, 'Catalog changed during build. Retry with a fresh snapshot.')
        site.rename(out)
    print(f'Built {len(papers)} community papers and {len(versions)} editions.')
    return True


if __name__ == '__main__':
    changed = build()
    if 'GITHUB_OUTPUT' in os.environ:
        with open(os.environ['GITHUB_OUTPUT'], 'a', encoding='utf-8') as output:
            print('changed=' + str(changed).lower(), file=output)
