"""Offline validation and append-only protection. Python standard library only."""
import json, re, sys, subprocess
from pathlib import Path
from datetime import date
from urllib.parse import urlsplit, parse_qsl
def canonical_url(url):
    """Retain vacancy-identifying query parameters; discard only known tracking keys."""
    p = urlsplit(url)
    tracking = {'utm_source','utm_medium','utm_campaign','utm_term','utm_content','utm_id','gclid','fbclid','msclkid','mc_cid','mc_eid'}
    query = tuple(sorted((k, v) for k, v in parse_qsl(p.query, keep_blank_values=True)
                         if k.lower() not in tracking))
    return (p.netloc.lower(), p.path.rstrip('/'), query)

# Regression checks for query-routed recruitment platforms and tracking links.
assert canonical_url('https://jobs.polyu.edu.hk/job_detail.php?job=260915005') != canonical_url('https://jobs.polyu.edu.hk/job_detail.php?job=261211004')
assert canonical_url('https://jobs.polyu.edu.hk/job_detail.php?job=261211004&utm_source=chatgpt') == canonical_url('https://jobs.polyu.edu.hk/job_detail.php?job=261211004')
assert canonical_url('https://example.org/jobs?jobId=1&lang=en') == canonical_url('https://example.org/jobs?lang=en&jobId=1')
assert canonical_url('https://example.org/jobs?jobId=1') != canonical_url('https://example.org/jobs?jobId=2')

root=Path(__file__).resolve().parents[1]
doc=json.loads((root/'data/jobs.json').read_text())
schema=json.loads((root/'data/jobs.schema.json').read_text())
assert set(doc)=={'version','updated_at','jobs'} and doc['version']==1
date.fromisoformat(doc['updated_at'])
required=set(schema['properties']['jobs']['items']['required'])
ids=set(); refs=set(); urls={}
for j in doc['jobs']:
    assert required<=set(j)<=set(schema['properties']['jobs']['items']['properties']), ('unexpected/missing fields',j.get('id'))
    assert re.fullmatch(r'[a-z0-9][a-z0-9-]+',j['id'])
    assert j['id'] not in ids
    ids.add(j['id'])
    for k in ('institution','title','region','type','verification','source_type'):
        assert isinstance(j[k],str) and j[k].strip()
    assert j['status'] in ('open','rolling','unverified','closed','cancelled')
    assert isinstance(j['fields'],list) and all(isinstance(x,str) for x in j['fields'])
    for k in ('first_seen','last_verified','posted','deadline','priority_review_date'):
        if j.get(k) is not None: date.fromisoformat(j[k])
    assert j['first_seen'] and j['last_verified'] and j['last_verified']>=j['first_seen']
    for k in ('url','apply_url'):
        if j[k] is not None:
            p=urlsplit(j[k]); assert p.scheme=='https' and p.netloc and not p.username and not p.password
    canonical=canonical_url(j['url'])
    assert canonical not in urls, ('duplicate vacancy URL', urls.get(canonical), j['id'])
    urls[canonical]=j['id']
    if j['ref']:
        ref=(j['institution'].casefold(),j['ref'])
        assert ref not in refs; refs.add(ref)
    for k in ('remote','paid'): assert j[k] is None or type(j[k]) is bool
    for k in ('salary','duration_months'): assert j[k] is None or type(j[k]) in (int,float) and j[k]>=0
if len(sys.argv)>1 and sys.argv[1]!='0'*40:
    old=subprocess.run(['git','show',sys.argv[1]+':data/jobs.json'],cwd=root,capture_output=True,text=True)
    if old.returncode==0:
        previous={j['id']:j for j in json.loads(old.stdout)['jobs']}
        assert previous.keys()<=ids,'Never delete historical jobs'
        for j in doc['jobs']:
            if j['id'] in previous: assert j['first_seen']==previous[j['id']]['first_seen'],'first_seen is immutable'
print('Validated',len(ids),'public jobs')
