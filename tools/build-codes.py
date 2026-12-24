"""Turns the OBDex fault-code data (CC0) into small files the page can load.
Usage: python3 -I tools/build-codes.py /path/to/obdex"""
import sys, glob, json, os, yaml
out = {}
for f in glob.glob(os.path.join(sys.argv[1], 'data/generic/*.yaml')):
    d = yaml.load(open(f, encoding='utf8'), Loader=getattr(yaml, 'CSafeLoader', yaml.SafeLoader))
    for e in (d if isinstance(d, list) else next(v for v in d.values() if isinstance(v, list))):
        causes = sorted(e.get('common_causes') or [], key=lambda c: {'high': 0, 'medium': 1, 'low': 2}.get(c.get('likelihood'), 3))
        out.setdefault(e['code'][:2], {})[e['code']] = [e['title']['en'], [c['label']['en'] for c in causes[:3]]]
for k, v in out.items():
    json.dump(v, open(f'data/codes-{k}.json', 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':')); print(k, len(v), os.path.getsize(f'data/codes-{k}.json') // 1024, 'KB')
