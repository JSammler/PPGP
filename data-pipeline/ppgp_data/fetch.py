"""Pobieranie plików z rejestru sources.json. Raz pobrany plik nie jest pobierany ponownie.

Plik pobrany ręcznie wystarczy położyć w data/raw pod ścieżką z rejestru.
"""
import argparse, datetime as dt, hashlib, json, time, urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
RAW = ROOT / "data/raw"
MANIFEST = RAW / "manifest.json"
REGISTRY = ROOT / "data-pipeline/sources.json"


def load_registry():
    """Rozwija rejestr do listy {id, url, path, licencja}."""
    out = []
    for g in json.loads(REGISTRY.read_text()):
        for f in g["pliki"]:
            name = f if isinstance(f, str) else f["nazwa"]
            url = g["baza"] + (f if isinstance(f, str) else f["url"])
            out.append(dict(grupa=g["id"], url=url, path=f'{g["id"]}/{name}', licencja=g["licencja"]))
    return out


def download(url, tries=4):
    for i in range(tries):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "ppgp-data/1.0"})
            with urllib.request.urlopen(req, timeout=90) as r:
                return r.read()
        except Exception:
            if i == tries - 1:
                raise
            time.sleep(2 ** (i + 1))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--grupa", action="append")
    a = ap.parse_args()
    man = json.loads(MANIFEST.read_text()) if MANIFEST.exists() else {}
    todo = [x for x in load_registry() if not a.grupa or x["grupa"] in a.grupa]

    def one(x):
        p = RAW / x["path"]
        new = not p.exists()
        try:
            if new:
                data = download(x["url"])
                if data[:15].lower().startswith((b"<!doctype html", b"<html")) and not p.suffix == ".html":
                    raise ValueError("serwer zwrócił stronę HTML zamiast pliku")
                p.parent.mkdir(parents=True, exist_ok=True)
                p.write_bytes(data)
            h = hashlib.sha256(p.read_bytes()).hexdigest()
            old = man.get(x["path"], {})
            if not new and old.get("sha256") not in (None, h):
                raise ValueError("plik na dysku różni się od manifestu")
            date = old.get("pobrano") if not new and old else dt.date.today().isoformat()
            return x["path"], dict(url=x["url"], licencja=x["licencja"], pobrano=date, sha256=h, bajty=p.stat().st_size), None
        except Exception as e:
            return x["path"], None, f"{type(e).__name__}: {e}"

    bad = 0
    with ThreadPoolExecutor(3) as ex:
        for path, rec, err in ex.map(one, todo):
            if err:
                bad += 1
                print("BŁĄD", path, err)
            else:
                man[path] = rec
    RAW.mkdir(parents=True, exist_ok=True)
    MANIFEST.write_text(json.dumps(dict(sorted(man.items())), ensure_ascii=False, indent=1))
    print(f"{len(todo) - bad}/{len(todo)} plików gotowych")
    return bad


if __name__ == "__main__":
    raise SystemExit(1 if main() else 0)
