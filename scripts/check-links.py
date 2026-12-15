"""Review only. Check HTTPS destinations without following markup or modifying content."""
import json, concurrent.futures, subprocess, datetime, pathlib, re
directory=pathlib.Path('private')
directory.mkdir(exist_ok=True)
urls={}
for row in json.load(open('data/edition.json'))['restaurants']:
    for key in ('book','menu','policy','extraSource','website','site','phone','map'):
        if row.get(key):urls.setdefault(row[key],[]).append([row['key'],key])
if (directory/'normalized-v3.json').exists():
    for i in json.load(open(directory/'normalized-v3.json'))['items']:
        if not i['blockedBy']:
            use=[i['restaurantId'],'menu source']
            if use not in urls.setdefault(i['priceSource'],[]):urls[i['priceSource']].append(use)
for url in re.findall(r'href="(https://[^"]+)"',pathlib.Path("lib/pages.js").read_text()):
    urls.setdefault(url,[]).append(['site','sources'])
urls['https://tally.so/r/VpzdLJ']=[['site','Ask Roy']]
def check(pair):
    url,used=pair
    result=dict(url=url,used=used,checked=str(datetime.date.today()),review=True)
    if not url.startswith('https://') or 'google.com/maps/' in url:
        result['reason']='Check manually'
        return result
    r=subprocess.run(['curl','--proto','=https','-sSL','--max-time','20','--max-redirs','6','--max-filesize','14000000','-o','/dev/null','-w','%{http_code} %{url_effective}',url],text=True,capture_output=True)
    status,_,final=r.stdout.partition(' ')
    result.update(status=status,final=final,review=r.returncode!=0 or status!='200' or bool(re.search('/(login|lander|error|404)|exploretock.com/$',final)))
    return result
with concurrent.futures.ThreadPoolExecutor(5) as workers:results=list(workers.map(check,urls.items()))
(directory/'links.json').write_text(json.dumps(results,indent=2,ensure_ascii=False))
print('Destinations:',len(results),'Review:',[(r['used'],r.get('status')) for r in results if r['review']])
