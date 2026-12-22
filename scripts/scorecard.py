"""Build the private release ledger. Unknown evidence is an open issue, never a menu exception."""
import json,datetime as dt,collections,sys,re,os
from pathlib import Path
from openpyxl import Workbook
from openpyxl.styles import PatternFill,Font,Alignment
from openpyxl.utils import get_column_letter
P=Path('private');P.mkdir(exist_ok=True)
def load(file,default=None):
 f=Path(file)
 return json.loads(f.read_text()) if f.exists()else default
now=dt.date.today()
public=load('data/edition.json')
old=load(P/'previous/v3/data/edition.json')
data=public['restaurants']
assert len(data)==len({r['key']for r in data})==100
norm=load(P/'normalized-v3.json',{})
raw={i['itemId']:i for i in norm.get('items',[])}
live={i['id']for r in data for i in r['items']}
validation=load(P/'validation.json',{})
checks=load(P/'links.json',[])
routes=load(P/'routes.json',{})
deployed=load(P/'production-v3.json',{})
scenarios={x['id']:x for x in load(P/'scenarios.json',[])}
manifest=load('dist/version.json',{})
qa=P/'v4-tests'
def log(name):
 p=qa/(name+'.log')
 return p.read_text() if p.exists() else ''
def joined(seq):return ' • '.join(map(str,seq))
def asdate(d):
 try:return dt.date.fromisoformat(d)
 except (TypeError,ValueError):return None
def active(d):
 return bool(asdate(d) and 0<=(now-asdate(d)).days<=30)
def category(r,c):
 return sum(i['category']==c for i in r['items'])
def baseline(d):
 rs=d['restaurants']
 return {'Restaurants':len(rs),'Selections including sizes':sum(len(r['items'])for r in rs),'With selections':sum(bool(r['items'])for r in rs),'Without selections':sum(not r['items']for r in rs),**{c:sum(category(r,c)>0 for r in rs)for c in ('meat_seafood','vegetarian','cocktail','mocktail','na_beer','dessert')},'Price sets enabled':sum(bool(r.get('priced'))for r in rs),'Table estimates enabled':sum(bool(r.get('priced') and r['orders'])for r in rs),'Reviewed policies':sum(bool(r.get('bookingVerified'))for r in rs),'With orders':sum(bool(r['orders'])for r in rs),'All nine standard':sum(bool(r.get('ordered'))for r in rs),'Total orders':sum(len(r['orders'])for r in rs),'Standard orders':sum(o['veg'] in (0,o['size']//2,o['size'])for r in rs for o in r['orders']),'Custom orders':sum(o['veg']not in (0,o['size']//2,o['size'])for r in rs for o in r['orders'])}
after=baseline(public);before=baseline(old) if old else {}
counts=[{'Metric':f,'V3':before.get(f),'V4':x,'Difference':x-before[f] if before else None}for f,x in after.items()]
cats={'meat_seafood':7,'vegetarian':7,'cocktail':3,'mocktail':3,'dessert':2}
meals=[];ledger=[];diets=[];policies=[];prices=[];fresh=[];exception=[];approvals=[];testrows=[];inventory=[]
expectedRounds=sum(3 if any(i['category']in ('cocktail','mocktail','na_beer') and i['id'] in o['lines'] for i in r['items']) else 1 for r in data for o in r['orders'])
qaPass=all(f'{n} px passed {expectedRounds} meal/round combinations' in log('browser') for n in (320,375,390,430,768,1440))
profilePass=log('profiles').count('100 profiles passed')==2
engines=sum(len(re.findall('^'+e+r' \d+ pass ',log('engines'),re.M))for e in ('chromium','webkit','firefox'))
site=load(P/'deployment.json',{})
for x in checks:
 inventory.append({'Destination':x['url'],'Review':x.get('result'),'Response':x.get('status'),'Redirect':x.get('final'),'Title':x.get('title'),'Used by':joined(' '.join(v)for v in x.get('used',[])),'Reviewed':x.get('checked')})
 inventory[-1]['Matching PDF text']=joined(x.get('documentEvidence',{}).get('selections',[]))
 inventory[-1]['Document SHA256']=x.get('documentEvidence',{}).get('sha256')
for r in data:
 k=r['key'];n=r['number'];head={'ID':k,'Restaurant':r['name']}
 g=norm.get('editorial',{}).get(k,{})
 cov=norm.get('coverage',{}).get(k,{})
 food=r['items'];ids={i['id']for i in food}
 held=[i for uid,i in raw.items()if i['restaurantId']==k and uid not in live]
 tests=scenarios.get(k,{})
 fmt=r.get('format')
 special=fmt in ('Omakase','Tasting menu','Cocktail bar') or n in (29,30,92)
 reason=fmt if special else ''
 if n in (29,30,92):reason='Whole-menu experience, evaluate menu options'
 if special and fmt!='Cocktail bar' and not category(r,'tasting_menu'):reason+=' • verify courses'
 if r.get('maxParty',6)<6:reason+=' • party limit '+str(r['maxParty'])
 # A fixed group dinner can coexist with a smaller à la carte service.
 fixed_size=cov.get('Mandatory set menu party size')
 if fixed_size is not None:
  source=cov.get('Exception URL')
  supported=any(i['category']=='tasting_menu' and raw.get(i['id'],{}).get('priceSource')==source for i in food)
  if fixed_size not in (2,4,6) or not source or source!=g.get('Booking policy') or not supported:
   raise ValueError(f'{k} needs an approved group menu and matching official policy')
  reason=f'Mandatory set menu for {fixed_size} only. Dietary accommodations require separate review.'
 issues=[]
 status='Directory only' if not food else 'Selected menu options' if not r['orders'] else 'Nine standard meals' if r.get('ordered') else 'Selected meals'
 if not food:issues.append('No public selections')
 if not r.get('menu'):issues.append('No separate menu link')
 if not r.get('bookingVerified')or not active(r.get('bookingVerified')):issues.append('Booking policy due')
 if not r.get('book')and r['schedule']['type']!='walk_in':issues.append('No direct booking action')
 if not fmt:issues.append('Unverified format')
 if g.get('Operating status')!='Current menu or booking activity seen':issues.append('Reconfirm operating status')
 if not r.get('dietType'):issues.append('Diet not assessed')
 if not active(g.get('Menu verified')):issues.append('Menu check due')
 if len(ids)!=len(food):issues.append('Duplicate ID')
 if len(set((i['category'],i['rank'])for i in food))!=len(food):issues.append('Duplicate category rank')
 if not all(raw.get(i['id'],{}).get('publicationStatus')=='Approved' and not raw[i['id']]['blockedBy'] for i in food):issues.append('Publication evidence missing')
 if any(i['vegetarian'] in ('as_served','modified') and not raw.get(i['id'],{}).get('dietSource') for i in food):issues.append('Dietary evidence missing')
 if any(i['id'] not in raw or not raw[i['id']].get('independentEvidence') for i in food if not i.get('listing')):issues.append('Cross-check independent evidence for selections')
 dup=[i['record']for i in validation.get('diagnostics',[]) if 'duplicate' in i['reason'].lower()and i['record']in ids]
 if dup:issues.append('Check menu variant duplicate')
 cc={c:category(r,c)for c in [*cats,'na_beer']}
 if food and sum(cc[c]for c in ['cocktail','mocktail','na_beer']) and not any(i['category']in('meat_seafood','vegetarian','other','dessert','tasting_menu')for i in food):issues.append('Drinks only')
 if food and not any(i['category']in('cocktail','mocktail','na_beer','wine','sake','champagne','beverage_pairing') for i in food):issues.append('No beverages')
 catstatus={}
 for c,goal in cats.items():
  ct=cc[c];hold=sum(i['category']==c for i in held)
  if c=='vegetarian'and r.get('dietType')=='Not accommodated':v='Not accommodated by policy'
  elif c=='dessert'and cov.get('Category exception') and cov.get('Exception URL'):v=cov['Category exception']
  elif fmt in ('Tasting menu','Omakase')or n in (29,30,92):v='Assess as menu courses'
  elif fmt=='Cocktail bar'and c in ('vegetarian','meat_seafood','dessert'):v='Check bar food separately'
  elif ct>=goal:v='Count met, review evidence'
  else:
   v=('Partial' if ct else 'Awaiting confirmation' if hold else 'Not established')+' • '+str(ct)+'/'+str(goal)
   issues.append(c+' '+str(ct)+'/'+str(goal))
  catstatus[c]=v
 if special and fmt!='Cocktail bar':
  for c in ('tasting_menu','beverage_pairing'):
   if not category(r,c):issues.append('Check '+c)
 if reason or cov.get('Category exception')or r.get('dietType')=='Not accommodated':
  exception.append({**head,'Treatment':reason,'Dessert':cov.get('Category exception'),'Menu source':cov.get('Exception URL')or g.get('Official menu')or r.get('site'),'Vegetarian policy':r.get('diet')if r.get('dietType')=='Not accommodated'else None,'Reservation source':g.get('Booking policy') or r.get('book')})
 dtype=r.get('dietType')or 'Not assessed'
 mains=[i for i in food if i.get('main')and i['vegetarian'] in ('as_served','modified')]
 def applicable(s,v):return not special and s!=fixed_size and s<=r.get('maxParty',6)and (not v or dtype!='Not accommodated')
 req=[];missing=[];avail=[]
 for size in [2,4,6]:
  for v in range(size+1):
   std=v in (0,size//2,size)
   o=next((o for o in r['orders']if (o['size'],o['veg'])==(size,v)),None)
   name=str(size)+'/'+str(v)
   required=std and applicable(size,v)
   if required:
    req.append(name)
    (avail if o else missing).append(name)
   check=next((t for t in tests.get('scenarios',[])if (t['size'],t['veg'])==(size,v)),{})
   if bool(o)!=check.get('present') or o and not check.get('rounds'):issues.append('Missing or outdated order test '+name)
   meals.append({**head,'Guests':size,'Vegetarians':v,'Standard':std,'Required':required,'Available':bool(o),'Decision':'Reviewed menu combination' if o else 'Missing'if required else 'Optional custom'if not std else reason or dtype,'Rounds tested':check.get('rounds'),'Order lines':len(o['lines'])if o else 0,'Browser':('Passed' if qaPass else 'Pending')if o else 'Unavailable','Rationale':o.get('note')if o else ''})
 if missing:issues.append('Missing '+str(len(missing))+' standard orders')
 if r.get('mixed') and not mains:issues.append('Mixed without substantial main')
 diets.append({**head,'Verdict':dtype,'Public note':r.get('diet'),'Savory options':cc['vegetarian'],'As served':sum(i['vegetarian']=='as_served'and i['category']=='vegetarian'for i in food),'Modified':sum(i['vegetarian']=='modified'and i['category']=='vegetarian'for i in food),'Substantial mains':joined(i['name']for i in mains),'Vegetarian desserts':sum(i['category']=='dessert'and i['vegetarian']in('as_served','modified')for i in food),'Compatible drinks':sum(i['category']in('mocktail','cocktail','wine','sake','beverage_pairing')and i['vegetarian']in ('as_served','modified')for i in food),'Mixed reviewed':bool(r.get('mixed')),'Vegetarian meals':sum(o['veg']==o['size']for o in r['orders']),'Mixed meals':sum(0<o['veg']<o['size']for o in r['orders']),'Held savory candidates':sum(i['category']=='vegetarian'for i in held),'Follow-up':cov.get('Dietary follow-up') or cov.get('V4 open questions')})
 activeprices=0;due=[]
 for i in food:
  entry=raw.get(i['id'],{})
  d=entry.get('priceVerifiedAt')or i.get('verifiedAt')
  price=entry.get('price',i.get('price'))
  present=price!=None and (entry.get('priceStatus')=='Verified on official menu' or 'price'in i)
  days=(asdate(d)+dt.timedelta(days=31)-now).days if asdate(d) and present else None
  current=bool(present and active(d))
  activeprices+=current
  if days!=None:due.append(days)
  state='Unpriced'if days==None else 'Expired'if days<=0 else 'Within 7 days'if days<=7 else 'Within 14 days'if days<=14 else 'Current'
  fresh.append({**head,'ID item':i['id'],'Selection':i['name'],'Variant':i.get('variant'),'USD':price,'Basis':entry.get('priceBasis',i.get('basis')),'Period':entry.get('period'),'Verified':d,'Days to expiry':days,'Status':state,'Price source':entry.get('priceSource'),'Diet source':entry.get('dietSource'),'Independent link':entry.get('independentEvidence'),'Scope':entry.get('confidence')})
 exp=min(due)if due else None
 if not r.get('priced')or activeprices!=len(food):issues.append('Full prices unavailable')
 prices.append({**head,'Active price rows':activeprices,'Total items':len(food),'Price set enabled':bool(r.get('priced')),'Complete today':bool(r.get('priced')and activeprices==len(food)),'Order cost':bool(r.get('priced')and r['orders']and activeprices==len(food)),'Budget band':tests.get('budget'),'Earliest expiry':str(now+dt.timedelta(days=exp))if exp!=None else None,'Within 7 days':sum(0<d<=7 for d in due),'Within 14 days':sum(0<d<=14 for d in due),'Already expired':sum(d<=0 for d in due),'Estimate at risk within 14 days':bool(r.get('priced')and r['orders']and exp!=None and exp<=14),'Outstanding unpriced rows':len(food)-len(due)})
 s=r['schedule'];vdate=r.get('bookingVerified')
 exact=active(vdate)and s.get('hour')!=None and (s['type']in('rolling','matching_month')or s['type']=='monthly_batch'and s.get('monthOffset')!=None)
 if active(vdate) and s.get('hour')!=None and s['type']=='weekly':
  exact=s.get('weekday') in range(7) and isinstance(s.get('days'),int) and s['days']>0
 if not exact and s['type']!='walk_in':issues.append('No calculable release')
 cmp=g.get('Booking comparison') or ''
 if cmp.startswith(('Disagreement','Different')):issues.append('Resolve secondary mismatch')
 policies.append({**head,'Platform':r.get('platform'),'Booking action':r.get('book')or r.get('website'),'Rule':s['type'],'Days':s.get('days'),'Hour ET':s.get('hour'),'Batch':s.get('batch'),'Calculable':exact,'Max standard party':r.get('maxParty'),'Notes':r.get('how'),'Phone':r.get('phone'),'Verification':vdate,'Review due':not active(vdate),'NYC RSVPs':g.get('NYC RSVPs listing'),'Comparison':cmp,'Primary source':g.get('Booking policy')})
 references=[x for x in checks if any(t[0]==k for t in x['used'])]
 linkcount=sum(not x['review']for x in references)
 if not references or linkcount!=len(references):issues.append('Check external destinations')
 for i in held:
  approvals.append({**head,'Record':i['itemId'],'Proposed':i['name'],'Category':i['category'],'State':i['publicationStatus'],'Reason':joined(i['blockedBy'])or 'Profile withheld','Evidence':i['priceSource']})
 if held and not food:issues.append(str(len(held))+' held items')
 entries=[o for o in norm.get('orders',{}).values() if o['Restaurant ID']==k and not any(o['Guests']==a['size'] and o['Vegetarian guests']==a['veg']for a in r['orders'])]
 for o in entries:approvals.append({**head,'Record':o['Order ID'],'Proposed':str(o['Guests'])+' guests, '+str(o['Vegetarian guests'])+' vegetarian','Category':'Order','State':o['Approval'],'Reason':'Needs verified lines and portion review'})
 check={'Search':str(tests.get('searchVariants',0))+' names, '+str(tests.get('items',0))+' items'if tests else 'Not run','Filters':str(engines)+'/18 browser runs','Order tests':str(len(r['orders']))+' passed'if qaPass and r['orders']else 'No orders'if not r['orders']else 'Pending','Price tests':'Independent arithmetic'if tests and r.get('priced')and r['orders']else 'Menu only'if r.get('priced')else 'Estimates withheld','Layout':'360 + 1440 passed'if profilePass else 'Pending','Production':'V4 not promoted'if site.get('promoted')!=True else 'Verify against release'}
 testrows.append({**head,**check,'Filter results':joined(tests.get('filters',[])),'Days to first price expiry':exp})
 ledger.append({**head,'Format':fmt,'Operating status':g.get('Operating status','Not checked'),'Publication':status,'Editorial':'Open' if issues else 'Complete' if cov.get('Final editorial review')=='Approved' and active(cov.get('Final review date')) else 'Manual sign-off needed','Outstanding':joined(issues),**cc,'Menu experiences':category(r,'tasting_menu'),'Pairings':category(r,'beverage_pairing'),'Verdict':dtype,'Required':len(req),'Available standard':len(avail),'All orders':len(r['orders']),'Missing guests/veg':joined(missing),'Adjustment':reason,'Exception':cov.get('Category exception'),'Current prices':str(activeprices)+'/'+str(len(food)),'Policy current':active(vdate),'Release calculable':exact,'Destination identity':str(linkcount)+'/'+str(len(references)),**check,'Pages screened':cov.get('V4 pages retrieved'),**{c+' review':v for c,v in catstatus.items()}})
totals={'Raw standard slots':900,'Required after format and party limits':sum(x['Required']for x in meals),'Available applicable':sum(x['Required']and x['Available'] for x in meals),'Missing applicable':sum(x['Required']and not x['Available'] for x in meals),'Reviewed exact release rules':sum(x['Calculable']for x in policies),'Open editorial records':sum(x['Editorial']!='Complete'for x in ledger),'Held approvals':len(approvals),'Review due on bookings':sum(x['Review due']for x in policies),'Mixed suitable':sum(x['Mixed reviewed'] for x in diets),'Unassessed vegetarian':sum(x['Verdict']=='Not assessed' for x in diets),'Price rows expired':sum(x['Already expired']for x in prices),'Due in 7 days':sum(x['Within 7 days']for x in prices),'Due in 14 days':sum(x['Within 14 days']for x in prices)}
score={'date':str(now),'release':manifest,'before':before,'after':after,'applicability':totals,'internal':routes.get('summary'),'productionV3':deployed.get('summary'),'external':dict(collections.Counter(x.get('result')for x in checks)),'browserRuns':engines,'editorialGate':'HOLD' if totals['Open editorial records'] else 'Review','restaurants':ledger,'vegetarian':diets,'bookings':policies,'prices':prices,'scenarios':meals}
(P/'scorecard.json').write_text(json.dumps(score,indent=2,ensure_ascii=False))
print(after,totals,score['external'])
summary=counts+[{'Metric':k,'V4':v}for k,v in totals.items()]
summary.extend([{'Metric':k,'V4':v}for k,v in {'Release decision':score['editorialGate'],'Content date':public['refresh'],'Build':manifest.get('version'),'Raw slots':'100 × 9. Custom counts excluded.','Adjusted':'Menu experiences and bars tracked separately. Apply party limits. Unverified options remain open.','Pricing':'Current item counts include private evidence. Numerical display requires a full compatible set.','Limitations':'A matched page is not confirmation of current opening status. Source screening does not independently endorse a dish.','Review scope':'All restaurants require final editorial review. A count alone cannot grant sign-off.'}.items()])
sheets={'Scorecard':summary,'Restaurants':ledger,'Vegetarian and mixed':diets,'Orders':meals,'Reservations':policies,'Pricing':prices,'Price checks':fresh,'Format and exceptions':exception,'Search and QA':testrows,'Links':inventory,'Approval queue':approvals,'Import diagnostics':validation.get('diagnostics',[])}
w=Workbook();w.remove(w.active)
for title,rows in sheets.items():
 if not rows:continue
 ws=w.create_sheet(title);keys=list(dict.fromkeys(k for x in rows for k in x))
 ws.append(keys)
 for row in rows:
  values=[row.get(k)for k in keys]
  ws.append([("'"+v if isinstance(v,str) and v.startswith(('=','+','-','@')) else v)for v in values])
 ws.sheet_view.showGridLines=False;ws.freeze_panes='C2' if title!='Scorecard'else 'B2'
 ws.auto_filter.ref=ws.dimensions;ws.sheet_properties.pageSetUpPr.fitToPage=True
 ws.sheet_properties.tabColor='75283C' if title in ('Scorecard','Restaurants','Approval queue')else '947246'
 for j,key in enumerate(keys,1):
  width=max(len(key)+3,max(len(str(r.get(key,'')or''))+2 for r in rows))
  ws.column_dimensions[get_column_letter(j)].width=max(13,min(width,75 if key in ('Outstanding','V4')else 50))
 for i,line in enumerate(ws,1):
  ws.row_dimensions[i].height=32 if i==1 else 94 if title=='Restaurants' else 60 if title in ('Reservations','Vegetarian and mixed','Links','Approval queue','Price checks') else 40
  for c in line:
   c.font=Font(name='Calibri',size=11,bold=i==1 or c.column==1,color='FFFFFF' if i==1 else '452330')
   c.fill=PatternFill('solid',fgColor='632035' if i==1 else 'F6EFE4' if i%2==0 else 'FFFCF6')
   c.alignment=Alignment(vertical='center',wrap_text=True)
w.save(P/'V4-Audit.xlsx')
if '--gate'in sys.argv and (score['editorialGate']=='HOLD' or engines!=18 or not profilePass or not qaPass or len(scenarios)!=100 or routes.get('summary',{}).get('errors')!=0 or routes.get('version')!=manifest.get('version')):sys.exit(1)
