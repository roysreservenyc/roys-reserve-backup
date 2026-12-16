"""Check exactly the named deployment. The site's canonical origin never changes."""
import os,hashlib,json,subprocess,concurrent.futures,re,sys,xml.etree.ElementTree as ET
from pathlib import Path
from urllib.parse import urlsplit
root=os.environ.get('TEST_URL','https://roys-reservevercelapp.vercel.app').rstrip('/')
origin=urlsplit(root)
assert origin.scheme in ('http','https') and origin.netloc and not (origin.path or origin.query or origin.fragment or origin.username)
canonical='https://roys-reservevercelapp.vercel.app'
def get(url,status='200'):
 r=subprocess.run(['curl','--max-time','18','--retry','1','-sS','-w','%{http_code}',url],capture_output=True)
 assert r.returncode==0 and r.stdout[-3:].decode()==str(status), (url,r.stdout[-3:])
 return r.stdout[:-3]
live=json.loads(get(root+'/version.json'))
v=live['version']
assert hashlib.sha256(get(root+'/edition.json')).hexdigest()==live['datasetSha256']==json.loads(Path('dist/version.json').read_text())['datasetSha256']
assert v==json.loads(Path('dist/version.json').read_text())['version'],v
sitemap=get(root+'/sitemap.xml')
assert sitemap==Path('dist/sitemap.xml').read_bytes(), 'Sitemap differs from candidate'
urls=[el.text for el in ET.fromstring(sitemap).iter() if el.tag.endswith('}loc')]+[canonical+'/saved']
assert len(urls)==len(set(urls))
def check(url):
 assert url.startswith(canonical+'/')
 route=url[len(canonical):]
 html=get(root+route).decode()
 assert f'name="edition" content="{v}"' in html and 'personal taste' in html and f'rel="canonical" href="{url}"' in html,url
 assert f'/app-{v}.js' in html and f'/style-{v}.css' in html,url
 assert 'Research Dashboard' not in html
with concurrent.futures.ThreadPoolExecutor(5) as pool:
 list(pool.map(check,urls))
for path in ['/private/ordering.xlsx','/private/normalized-v3.json','/scripts/venues.json','/data/edition.json','/private/quality.json','/private/research.xlsx','/private/normalized.json','/private/report.json','/private/approvals.json','/scripts/verified.json','/scripts/verified.py','/editorial.json','/inbox.jsonl']:
 get(root+path,404)
get(root+'/api/notes',405)
for file in ['app-'+v+'.js','style-'+v+'.css','sw.js']:
 assert get(root+'/'+file)==(Path('dist')/file).read_bytes(),file
print(f'PASS: {len(urls)} public pages, assets, privacy, contact method and version {v}')
