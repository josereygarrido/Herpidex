"""One plain, clearly automated request at a time per site, with a pause; waits when told to and stops when refused."""
import json, os, time, urllib.error, urllib.parse, urllib.request
UA = {'User-Agent': 'species-guide-builder/1.0 (automated)'}
def get(url, pause=.6, raw=False):
    for i in range(5):
        time.sleep(pause)
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=40) as r: b = r.read()
            return b if raw else json.loads(b)
        except urllib.error.HTTPError as e:
            if e.code == 404: return None
            if e.code in (429, 500, 502, 503, 504): time.sleep(min(120, int(e.headers.get('Retry-After') or 0) or 5 * 2 ** i)); continue
            raise SystemExit(f'{url}: refused with {e.code}, stopping')
        except (TimeoutError, OSError): time.sleep(3 * 2 ** i)
    return None
q = lambda s: urllib.parse.quote(s, safe='')
def each(names, path, fn):
    """Runs fn for every name not yet saved; saves every 20 so that a stopped run loses little."""
    done = json.load(open(path)) if os.path.exists(path) else {}
    for i, n in enumerate(x for x in names if x not in done):
        try: done[n] = fn(n)
        except LookupError: print('no answer for', n, flush=True); continue
        if i % 20 == 19: save(path, done); print(len(done), flush=True)
    save(path, done); print('done', len(done)); return done
def save(path, d): json.dump(d, open(str(path) + '.tmp', 'w'), ensure_ascii=False); os.replace(str(path) + '.tmp', path)
