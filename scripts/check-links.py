"""Read-only destination audit. A successful transport alone never verifies a venue."""
from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import urlparse
from collections import defaultdict, Counter
from concurrent.futures import ThreadPoolExecutor
import json,re,datetime,subprocess,os,unicodedata
P=Path('private')
P.mkdir(exist_ok=True)
records=json.loads(Path('data/edition.json').read_text())['restaurants']
urls=defaultdict(list)
bykey={r['key']:r for r in records}
for r in records:
 for f in ('book','menu','policy','phone','website','site','map'):
  if r.get(f):urls[r[f]].append([r['key'],f])
class Links(HTMLParser):
 def handle_starttag(self,tag,attrs):
  u=dict(attrs).get('href') or ''
  if tag=='a' and u.startswith(('https://','tel:')) and not urls.get(u):urls[u].append(['site','link'])
for f in Path('dist').rglob('*.html'):Links().feed(f.read_text())
if (P/'normalized-v3.json').exists():
 for i in json.loads((P/'normalized-v3.json').read_text())['items']:
  if not i['blockedBy'] and i['priceSource'] and not urls.get(i['priceSource']):urls[i['priceSource']].append([i['restaurantId'],'menu source'])
def fold(s):return re.sub('[^a-z0-9]','',unicodedata.normalize('NFKD',s.lower()))
def classify(job):
 u,refs=job
 result=dict(url=u,used=refs,checked=datetime.date.today().isoformat(),review=True)
 def done(status):
  result.update(result=status,review=status!='identity matched')
  return result
 if u.startswith('tel:'):return done('telephone syntax valid, not called' if re.fullmatch(r'tel:\+\d{10,15}',u)else 'incorrect destination')
 if not u.startswith('https://'):return done('incorrect destination')
 proc=subprocess.run(['curl','--proto','=https','--silent','--show-error','--location','--max-time','17','--max-redirs','6','--max-filesize','15000000','-w','\n%{http_code} %{url_effective}',u],capture_output=True)
 page,_,last=proc.stdout.rpartition(b'\n')
 status,_,dest=last.decode(errors='replace').partition(' ')
 result.update(status=status,final=dest)
 uri=urlparse(dest)
 if status in ['404','410']:return done('broken')
 if status=='401' or re.search(r'/(login|signin|auth)(/|$)',uri.path):return done('authentication required')
 if status in ('403','429','451'):return done('restricted')
 if status!='200' or proc.returncode:return done('temporarily unavailable')
 if uri.hostname and re.search('resy.com|opentable.com|exploretock.com|sevenrooms.com',uri.hostname)and uri.path.strip('/') in ('','home','cities','search','discover'):return done('incorrect destination')
 if page[:4]==b'%PDF':return done('document needs visual check')
 content=page.decode(errors='replace')
 title=re.search(r'<title[^>]*>(.*?)</title>',content,re.S|re.I)
 result['title']=' '.join(title[1].split())[:145]if title else ''
 plain=' '.join(re.sub(r'<[^>]*>',' ',re.sub(r'<(script|style)\b.*?</\1>','',content,flags=re.I|re.S)).split())
 if re.search(r'no longer accepting reservations|permanently closed|page not found|404 not found',plain[:2200],re.I):return done('incorrect destination')
 if re.search('access denied|just a moment|verify you are human|enable javascript|forbidden|robot check',plain[:400],re.I):return done('restricted')
 if len(plain)<120:return done('browser verification required')
 full=fold(plain)
 if any(k in bykey and fold(bykey[k]['name'])in full and any(x in full for x in ['newyork','nyc','brooklyn','manhattan',fold(bykey[k]['area'])])for k,f in refs):return done('identity matched')
 return done('manual destination check')
with ThreadPoolExecutor(7)as pool:results=list(pool.map(classify,urls.items()))
(P/'links.json').write_text(json.dumps(results,indent=2,ensure_ascii=False))
print(len(results),'destinations',dict(Counter(x['result'] for x in results)))

