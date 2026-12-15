"""Verify the public production build without credentials. Run after promotion."""
import os,hashlib,json,subprocess,concurrent.futures,re,sys,xml.etree.ElementTree as ET
from pathlib import Path
root=os.environ.get('TEST_URL','https://roys-reservevercelapp.vercel.app').rstrip('/')
def get(url,status='200'):
 r=subprocess.run(['curl','--max-time','18','--retry','1','-sS','-w','%{http_code}',url],capture_output=True)
 assert r.returncode==0 and r.stdout[-3:].decode()==str(status), (url,r.stdout[-3:])
 return r.stdout[:-3]
live=json.loads(get(root+'/version.json'))
v=live['version']
assert hashlib.sha256(get(root+'/edition.json')).hexdigest()==live['datasetSha256']==json.loads(Path('dist/version.json').read_text())['datasetSha256']
assert v==json.loads(Path('dist/version.json').read_text())['version'],v
sitemap=ET.fromstring(get(root+'/sitemap.xml'))
urls=[el.text for el in sitemap.iter() if el.tag.endswith('}loc')]+[root+'/saved']
def check(url):
 assert url.startswith(root+'/')
 html=get(url).decode()
 assert f'name="edition" content="{v}"' in html and 'personal taste' in html and f'href="{url}"' in html,url
 assert 'Research Dashboard' not in html
with concurrent.futures.ThreadPoolExecutor(5) as pool:
 list(pool.map(check,urls))
for path in ['/private/ordering.xlsx','/private/normalized-v3.json','/scripts/venues.json','/data/edition.json','/private/quality.json','/private/research.xlsx','/private/normalized.json','/private/report.json','/private/approvals.json','/scripts/verified.json','/scripts/verified.py','/editorial.json','/inbox.jsonl']:
 get(root+path,404)
get(root+'/api/notes',405)
assert 'END:VCALENDAR' in get(root+'/app-'+v+'.js').decode()
assert v in get(root+'/sw.js').decode()
print(f'PASS: {len(urls)} public pages, assets, privacy, contact method and version {v}')
