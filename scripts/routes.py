"""Audit the actual static output and optionally a running release. No form actions."""
import re,json,os,sys,hashlib,subprocess,html
from urllib.parse import urljoin,urlparse
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
dir=Path(os.environ.get('DIST','dist'))
out=Path('private');out.mkdir(exist_ok=True)
report=out/(os.environ.get('AUDIT_NAME','routes')+'.json')
base=os.environ.get('TEST_URL','').rstrip('/')
manifest=json.loads((dir/'version.json').read_text())
v=manifest['version']
def route(p):
 return '/' if p.name=='index.html' else '/'+str(p.relative_to(dir).with_suffix(''))
def sha(b):return hashlib.sha256(b).hexdigest()
def snapshot(s):
 return {k:html.unescape(re.search(p,s).group(1))for k,p in [('title',r'<title>(.+?)</title>'),('heading',r'<h1>(.+?)</h1>'),('canonical',r'rel="canonical" href="([^"]+)"'),('version',r'name="edition" content="([^"]+)"')]}
pages={route(p):p.read_text()for p in dir.rglob('*.html')if p.name!='404.html'}
markers={r:set(re.findall(r'\bid="([^"]+)"',s))for r,s in pages.items()}
anchors=[];external=set();errors=[];edges=[]
for page,s in pages.items():
 for link in re.findall(r'<a\b[^>]*\bhref="([^"]+)"',s):
  link=html.unescape(link)
  if not link.startswith(('/','#')):external.add(link);continue
  u=urlparse(urljoin(page,link))
  edges.append((page,link))
  if u.path not in pages:errors.append([page,link,'missing page'])
  if u.fragment:
   anchors.append([page,link])
   if u.fragment not in markers.get(u.path,set()):errors.append([page,link,'missing anchor'])
 for slug in re.findall(r'id="(dish-RR-[^"]+|order|table|booking)"',s):
  anchors.append([page,'#'+slug])
  if s.count('id="'+slug+'"')!=1:errors.append([page,slug,'duplicate anchor'])
 if '<h1>' not in s or snapshot(s)['version']!=v or '/app-'+v+'.js'not in s or '/style-'+v+'.css' not in s:errors.append([page,'version'])
extra=['/version.json','/sw.js','/sitemap.xml','/robots.txt','/app-'+v+'.js','/style-'+v+'.css','/logo.webp','/brand.png']
if manifest.get('datasetSha256'):
 extra+=['/edition.json']
 assert manifest['datasetSha256']==sha((dir/'edition.json').read_bytes())
def get(url):
 p=subprocess.run(['curl','-sSL','--retry','1','--max-redirs','3','--max-time','18','-w','\n%{http_code} %{url_effective}',url],capture_output=True)
 body,_,last=p.stdout.rpartition(b'\n')
 code,_,dest=last.decode(errors='replace').partition(' ')
 return body,code,dest
def run(link):
 b,status,final=get(base+link)
 path=link.split('?')[0]
 row={'path':link,'status':status,'destination':final}
 try:
  assert status=='200' and urlparse(final).path==path
  if path in pages:
   real=b.decode()
   row.update(snapshot(real))
   assert snapshot(pages[path])==snapshot(real) and '/app-'+v+'.js' in real and '/style-'+v+'.css' in real
   assert markers[path]==set(re.findall(r'\bid="([^"]+)"',real))
  else:
   if path=='/version.json':assert json.loads(b)['version']==v
   else:assert b==(dir/path.lstrip('/')).read_bytes()
  row['verified']=True
 except (AssertionError,AttributeError,ValueError):
  row['verified']=False
 return row
audited=[]
if base:
 with ThreadPoolExecutor(5)as pool:
  audited=list(pool.map(run,[*pages,*extra,*[x+'?rrcheck='+v for x in ('/','/restaurants','/restaurants/rubirosa','/restaurants/semma','/version.json','/sw.js')]]))
 for entry in audited:
  if not entry['verified']:errors.append([entry['path'],'live response differs'])
 _,code,dest=get(base+'/collections')
 if code!='200'or urlparse(dest).path!='/guides':errors.append(['/collections','legacy redirect',code,dest])
 for u in ('/restaurants/rr-nonexistent-check','/private/ordering.xlsx','/data/edition.json'):
  if get(base+u)[1]!='404':errors.append([u,'negative route check'])
summary=dict(pages=len(pages),profiles=len([p for p in pages if p.startswith('/restaurants/')]),internalLinks=len(edges),anchors=len(anchors),external=len(external),httpChecked=len(audited),verified=sum(a['verified'] for a in audited),errors=len(errors))
report.write_text(json.dumps(dict(summary=summary,version=v,expected=manifest,base=base,errors=errors,pages=audited,internalLinks=edges,anchors=anchors,external=sorted(external)),indent=2,ensure_ascii=False))
print(summary,errors[:3])
if errors:sys.exit(1)
