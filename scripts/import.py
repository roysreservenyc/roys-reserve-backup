"""The local V4 workbook compiler. Nothing in private/ is needed by Vercel."""
from pathlib import Path
from collections import Counter,defaultdict
from contract import *
from urllib.parse import urlparse
import shutil,sys,math,os,argparse
import openpyxl
from reports import report
P=Path('private')
def load(f):return json.loads(Path(f).read_text())
def save(path,data):
 p=Path(path);p.parent.mkdir(exist_ok=True,parents=True)
 temp=p.with_suffix('.tmp')
 temp.write_text(json.dumps(data,ensure_ascii=False,sort_keys=True,indent=2,allow_nan=False,default=str)+'\n')
 temp.replace(p)
def numeric(x):
 if x==None:return None
 if isinstance(x,bool):raise ValueError('unexpected boolean')
 n=float(str(x).replace('$','').replace(',',''))
 if not math.isfinite(n) or n<0:raise ValueError('invalid number')
 return clean(n)
def date(x):
 return dt.date.fromisoformat(str(x)[:10]) if x else None
def https(x):
 try:
  u=urlparse(x)
  return u.scheme=='https' and u.hostname and not u.username and not re.search(r'\s',x)
 except (ValueError,TypeError):return False
def parse(file):
 w=openpyxl.load_workbook(file,read_only=True,data_only=True)
 tables={};missing=set(SHEETS)-set(w.sheetnames)
 if missing:raise ValueError('Missing worksheets '+str(missing))
 for name,required in SHEETS.items():
  rows=iter(w[name].values);headers=list(map(clean,next(rows)))
  if set(required)-set(headers):raise ValueError(f"{name} missing columns {set(required)-set(headers)}")
  if name not in ['Research Dashboard','How to use & sources'] and any(c>1 for key,c in Counter(headers).items()if key):raise ValueError('Duplicate column in '+name)
  tables[name]=[{k:clean(v)for k,v in zip(headers,r)if k} for r in rows if any(v!=None for v in r)]
 w.close()
 return tables
def run(file,save_public=True):
 t=parse(file)
 if save_public or 'Website approval' in t['Editorial Guide'][0]:
  for table,fields in V4.items():
   missing=set(fields)-set(t[table][0] if t[table] else {})
   if missing:raise ValueError(f'{table} missing columns {missing}')
 problems=[];errors=[]
 def issue(kind,identity,why,fatal=False):
  row={'table':kind,'record':identity,'reason':why}
  problems.append(row)
  if fatal:errors.append(row)
 profiles={r['key']:r for r in load('scripts/venues.json')}
 lookup={}
 for table,field in [('Editorial Guide','Restaurant ID'),('Restaurant Coverage','Restaurant ID'),('Item Database','Item ID'),('Curated Orders','Order ID')]:
  index=lookup[table]={}
  for j,row in enumerate(t[table],2):
   uid=row[field];k=row['Restaurant ID']
   if not uid or uid in index:issue(table,uid or j,'Missing or duplicate ID',True)
   if k not in profiles or norm(row['Restaurant'])!=norm(profiles[k]['name']):issue(table,uid,'Unmatched restaurant ID/name '+str(k),True)
   index[uid]=row
  if field=='Restaurant ID':
   for k in set(profiles)-set(index):issue(table,k,'Missing restaurant',True)
 for name in ('Source Log','Recommendations (long)','Summary (wide)','Change Log'):
  for j,row in enumerate(t[name],2):
   key=row.get('Restaurant ID')or 'RR-'+str(row.get('#',row.get('ID'))).zfill(3)
   if key not in profiles or norm(row['Restaurant'])!=norm(profiles[key]['name']):issue(name,j,'Unmatched legacy/source restaurant '+str(key))
   if name=='Source Log' and not https(row.get('URL')):issue(name,j,'Invalid or insecure source URL')
 if errors:
  save(P/'validation.json',problems);raise ValueError(errors[:4])
 db=lookup['Item Database'];orders=lookup['Curated Orders'];editorial=lookup['Editorial Guide']
 approved={};normalized=[];snapshots={};seen=set();app=[]
 for k,venue in profiles.items():
  g=editorial[k]
  pin=signature(g);snapshots[k]=pin
  if g.get('Website approval')=='Approved' and g.get('Approval revision')!=pin:
   issue('Editorial Guide',k,'Changed profile needs review',True)
  r=dict(venue,items=[],orders=[])
  if g.get('Website approval')=='Approved':
   for field,name in {'Public introduction':'description','Booking URL':'book','Booking platform':'platform','Booking verified':'bookingVerified','Booking policy':'policy','Booking note':'how','Telephone':'phone','Official menu':'menu','Menu verified':'menuChecked','Diet type':'dietType','Public dietary note':'diet','Public tip':'tip','Approved personal note':'personal'}.items():
    if g.get(field):r[name]=g[field]
   if g.get('Diet type') not in DIET or g.get('Dining format V4')not in FORMATS:issue('Editorial Guide',k,'Invalid diet or format',True)
   if r.get('dietType')=='Not assessed':r.pop('dietType')
   r.update(format=g['Dining format V4'],mixed=g.get('Mixed suitable')=='Yes')
   if g.get('Maximum party'):
    if not isinstance(g['Maximum party'],int) or g['Maximum party']<1:issue('Editorial Guide',k,'Invalid party limit',True)
    r['maxParty']=g['Maximum party']
   if g.get('Booking verified') and not https(g.get('Booking policy')):issue('Editorial Guide',k,'Check dated policy link')
   r['schedule']={'monthOffset':g.get('Batch month offset'),'weekday':g.get('Release weekday'),'type':g.get('Booking type')or'unknown','days':g.get('Booking window'),'hour':g.get('Release hour ET'),'batch':g.get('Batch days'),'timezone':'America/New_York'}
  else:
   issue('Editorial Guide',k,'No separately approved website profile. Only directory fields retained.')
   r['schedule']={'type':'unknown'}
  if not r.get('book') and not r.get('website') and not r.get('site'):issue('Editorial Guide',k,'Missing booking and fallback',save_public)
  if 'book' not in r and 'website' not in r:r['website']=r.get('site')
  if r.get('dietType')=='Confirm preparation':r.pop('dietType')
  s=r['schedule']
  if s['type'] not in ('unknown','irregular','monthly_batch','weekly','phone','walk_in','matching_month','rolling'):issue('Editorial Guide',k,'Unrecognized booking type',True)
  if s.get('hour') is not None and s['hour'] not in range(24):issue('Editorial Guide',k,'Invalid hour',True)
  if s['type']=='rolling' and (not isinstance(s.get('days'),int) or s['days']<=0):issue('Editorial Guide',k,'Invalid rolling period',True)
  for field in ('bookingVerified','menuChecked'):
   if r.get(field):
    try:
     if date(r[field])>dt.date.today():issue('Editorial Guide',k,'Future '+field,True)
    except (ValueError,TypeError):issue('Editorial Guide',k,'Invalid '+field,True)
  profiles[k]=r
 dates=[d for r in profiles.values() for d in (r.get('menuChecked'),r.get('bookingVerified')) if d]
 category_counts=Counter()
 for uid,row in db.items():
  raw={v:row.get(k)for k,v in ITEM.items()};k=row['Restaurant ID']
  raw['category']=cat=CATS.get((row['Category']or'').lower(),'other')
  raw['rawCategory']=row['Category'];category_counts[cat]+=1
  raw['sources']=re.findall(r'https?://[^\s|]+',str(raw.get('sources') or ''))
  raw['variant']=row.get('Menu variant');raw['currency']=row.get('Currency')
  raw['revision']=snapshots[uid]=signature(row)
  reason=[]
  raw.update({v:row.get(f) for f,v in DETAIL.items()})
  v=raw['vegetarian']
  if raw['publicationStatus'] not in ('Approved','Hold','Archived','Draft'):reason.append('Unknown approval status')
  if v not in SUITABILITY or raw['vegan'] not in SUITABILITY:reason.append('Invalid suitability')
  if v in AFFIRMATIVE and (raw['dietaryAssessment'] not in VEG or not https(raw['dietSource']) or cat=='meat_seafood' or profiles[k].get('dietType')=='Not accommodated'):reason.append('Unsupported diet claim')
  if (v=='modified' or raw['vegan']=='modified') and not raw['modification']:reason.append('Missing modification')
  if v in AFFIRMATIVE and (v=='modified')!=('by request' in str(raw['dietaryAssessment'])):reason.append('Preparation mismatch')
  if raw['vegan']in AFFIRMATIVE and (v not in AFFIRMATIVE or not str(raw['dietaryAssessment']).startswith('Vegan')):reason.append('Unsupported vegan claim')
  if raw['essential']=='Yes' and not https(raw['independentEvidence']):reason.append('Missing independent evidence')
  if cat=='vegetarian' and v not in AFFIRMATIVE:reason.append('Unconfirmed preparation')
  if raw['priceBasis'] not in BASES|{'Market price','Variable price'}:reason.append('Unsupported price basis')
  if raw['price'] is not None and raw['priceStatus']=='Verified on official menu' and not raw['priceVerifiedAt']:reason.append('Missing price date')
  if (row['Category']or'').lower() not in CATS:reason.append('Unknown category')
  if row['Category'] in ('Insider / special','Other beverage — review'):reason.append('Research-only record')
  for f in ('price','editorialRank','legacyRank','previousRankOverride'):
   try:raw[f]=numeric(raw[f])
   except Exception:reason.append('Invalid '+f)
  for f in ('reviewedAt','priceVerifiedAt'):
   try:
    if raw[f]:raw[f]=date(raw[f]).isoformat()
   except Exception:reason.append('Invalid '+f)
  key=(k,norm(raw['name']),raw['variant'])
  if key in seen:issue('Item Database',uid,'Possible duplicate name and menu variant')
  seen.add(key)
  if editorial[k].get('Website approval')!='Approved':reason.append('Profile not approved')
  if raw['reviewedAt'] and str(raw['reviewedAt'])>dt.date.today().isoformat():reason.append('Future review')
  if not raw['name']:reason.append('Missing item name')
  if row['Public approval']!='Approved':reason.append('Not approved')
  if row['Public approval']=='Approved' and (not isinstance(raw['editorialRank'],int) or raw['editorialRank']<1):reason.append('Invalid public rank')
  if not reason and row.get('Approval revision')!=raw['revision']:reason.append('Changed selection requires approval')
  if cat=='meat_seafood' and raw['dietaryAssessment']!='Nonvegetarian':reason.append('Unconfirmed meat or fish')
  if cat=='vegetarian' and (raw['dietaryAssessment']not in VEG or profiles[k].get('dietType')=='Not accommodated'):reason.append('No verified vegetarian classification')
  if cat=='other' and row['Course / style'] not in ('Pizza','Pasta & sides','Sides','Bar snacks'):reason.append('No public food category')
  if not raw['reviewedAt'] or not https(raw['priceSource']):reason.append('Missing dated official evidence')
  if raw['availability']!='Listed by restaurant':reason.append('Listing not verified')
  if cat in ('mocktail','na_beer') and 'nonalcoholic' not in str(raw['dietaryAssessment']).lower():reason.append('No alcohol-free listing')
  if row.get('Public description') and re.search('confirm preparation|research pending|candidate —|price needs|verify current|original source only|ask about the pasta|confirm animal',row['Public description'],re.I):reason.append('Internal wording')
  raw['blockedBy']=reason;normalized.append(raw)
  if reason:
   issue('Item Database',uid,', '.join(reason));continue
  if any(i['name']==raw['name'] and i.get('variant')==raw['variant'] for i in profiles[k]['items']):issue('Item Database',uid,'Duplicate publication',True);continue
  when=raw['reviewedAt'];dates.append(when)
  priceok=raw['price']is not None and raw['currency']=='USD' and raw['priceStatus']=='Verified on official menu' and raw['priceVerifiedAt']==when and raw['priceBasis']in BASES and bool(raw['period']) and (raw['priceBasis']!='Per pizza' or raw['variant'])
  if raw['priceVerifiedAt'] and date(raw['priceVerifiedAt'])>dt.date.today():priceok=False
  if not priceok:issue('Item Database',uid,'Unpriced or incompatible price evidence')
  display={'id':uid,'name':raw['name'],'category':cat,'rank':raw['editorialRank'] or raw['previousRankOverride'] or raw['legacyRank'] or 1000}
  display.update(vegetarian=raw['vegetarian'],vegan=raw['vegan'],main=raw['main']=='Yes')
  if raw['essential']=='Yes':display['essential']=True
  if raw['editorialTier']=='Menu option':display['listing']=True
  for field,v in [('variant',raw['variant']),('description',row.get('Public description')),('serves',row.get('Serves')),('byRequest',raw['dietaryAssessment'] in ('Vegan by request','Vegetarian by request')),('course',raw['course'] if cat=='other' else None)]:
   if v:display[field]=v
  if priceok:display.update(price=raw['price'],basis=raw['priceBasis'],verifiedAt=when)
  approved[uid]=display;profiles[k]['items'].append(display)
 legacy=[]
 legacy_lookup={(x['Restaurant ID'],norm(x['Dish / Drink'])):x for x in t['Recommendations (long)']}
 for uid,row in db.items():
  old=legacy_lookup.get((row['Restaurant ID'],norm(row['Exact item name'])))
  if old and (old['Rank']!=row['Draft editorial rank'] or old['Verified price USD']!=row['Verified price USD']):legacy.append({'item':uid,'legacyRank':old['Rank'],'currentRank':row['Draft editorial rank'],'legacyPrice':old['Verified price USD'],'currentPrice':row['Verified price USD'],'decision':'Item Database governs'})
 byorder=defaultdict(list);pairs=set()
 for j,x in enumerate(t['Order Line Items'],2):
  oid=x['Order ID'];uid=x['Item ID'];k=x['Restaurant ID']
  try:x['Quantity / round']=q=numeric(x['Quantity / round'])
  except ValueError:q=None
  invalid=oid not in orders or uid not in db or orders[oid]['Restaurant ID']!=k or db[uid]['Restaurant ID']!=k
  if invalid or not isinstance(q,int) or not q or (oid,uid)in pairs:
   issue('Order Line Items',j,'Orphan, wrong venue, duplicate or invalid quantity '+str(uid),True);continue
  pairs.add((oid,uid));byorder[oid].append(x)
  if not norm(x['Item']).startswith(norm(db[uid]['Exact item name'])):issue('Order Line Items',j,'Stale line label, canonical item name wins')
 for oid,o in orders.items():
  k=o['Restaurant ID'];ls=byorder[oid];guests=o['Guests'];v=o['Vegetarian guests']
  pin=snapshots[oid]=order_signature(o,ls,db)
  if not all(isinstance(o[a],int) for a in ('Guests','Vegetarian guests','Nonvegetarian guests')):issue('Curated Orders',oid,'Invalid guest count',True);continue
  if not ls or o['Nonvegetarian guests']+v!=guests or v<0 or v>guests or guests not in (2,4,6):issue('Curated Orders',oid,'Empty or invalid composition',True);continue
  if o['Approval'] not in ('Approved','Hold','Draft','Archived','Draft — editorial and portion review'):issue('Curated Orders',oid,'Unknown publication status')
  if o['Approval']!='Approved' or o.get('Approval revision')!=pin:
   issue('Curated Orders',oid,'Draft or changed order')
   for line in ls:issue('Order Line Items',oid+'/'+line['Item ID'],'Parent order not approved')
   continue
  if not all(l['Item ID']in approved for l in ls):issue('Curated Orders',oid,'An item was withheld');continue
  names={l['Item ID']:l['Quantity / round'] for l in ls};cats=Counter()
  for l in ls:
   c=approved[l['Item ID']]['category']
   # The calculator uses one cost bucket for nonalcoholic drinks.
   if c=='na_beer':c='mocktail'
   cats[c]+=l['Quantity / round']
   cost={'dessert':'Dessert','mocktail':'Mocktail','cocktail':'Cocktail'}.get(c,'Food')
   if l['Cost category']!=cost:issue('Order Line Items',oid,'Cost category mismatch',True)
  if (v and not cats['vegetarian']) or (v==guests and (cats['meat_seafood'] or cats['other'])) or (v<guests and not cats['meat_seafood']):issue('Curated Orders',oid,'Unsafe diet composition',True);continue
  if any(cats[c]!=o[c.title()+' drinkers (example)'] for c in ['cocktail','mocktail']):issue('Curated Orders',oid,'Drink count mismatch',True)
  if v==guests and any(approved[uid]['vegetarian'] not in AFFIRMATIVE for uid in names):issue('Curated Orders',oid,'Unconfirmed course in vegetarian meal',True)
  if v and not any(approved[uid]['main'] and approved[uid]['vegetarian'] in AFFIRMATIVE for uid in names):issue('Curated Orders',oid,'Missing vegetarian main',True)
  if guests>profiles[k].get('maxParty',6) or any(q>99 or approved[uid].get('basis')=='Per person' and q!=1 for uid,q in names.items()):issue('Curated Orders',oid,'Party or portion limit',True)
  try:fees=fee_policy(o,numeric)
  except (ValueError,TypeError) as err:issue('Curated Orders',oid,str(err),True);continue
  service=numeric(o['Mandatory service rate (input)'])
  if service!=None and service>1:issue('Curated Orders',oid,'Service rate invalid',True)
  if any(a['size']==guests and a['veg']==v for a in profiles[k]['orders']):issue('Curated Orders',oid,'Duplicate scenario',True)
  profiles[k]['orders'].append(dict(size=guests,veg=v,lines=names,note=o.get('Public order note'),**fees))
 costs={r['Assumption']:numeric(r['Value'])for r in t['Cost Assumptions']}
 if costs.get('NYC sales tax')!=0.08875 or not 0<=costs['Default gratuity']<=1:issue('Cost Assumptions','rates','Review tax or gratuity',True)
 refs=set();compared=[]
 for ref in t['Dining Cost Calculator']:
  key=ref['Order ID'];rounds=ref['Drinks / guest']
  if key not in orders or rounds not in [0,1,2] or (key,rounds)in refs:issue('Dining Cost Calculator',key,'Duplicate or unknown order/round',True);continue
  refs.add((key,rounds));cost=0
  for l in byorder[key]:
   count=l['Quantity / round']*(rounds if l['Cost category']in ('Cocktail','Mocktail')else 1)
   if not count:continue
   i=db[l['Item ID']]
   if i['Verified price USD']is None or i['Price status']!='Verified on official menu':cost=None;break
   try:cost+=numeric(i['Verified price USD'])*count*(orders[key]['Guests'] if i['Price basis']=='Per person' else 1)
   except (ValueError,TypeError):cost=None;issue('Dining Cost Calculator',key,'Invalid unit price',True);break
  compared.append({'id':key,'rounds':rounds,'recomputed':cost,'cached':ref['Complete pretax subtotal']})
  if ref['Complete pretax subtotal']!=None and ref['Complete pretax subtotal']!=cost:issue('Dining Cost Calculator',key,'Stale cached subtotal')
 for oid in orders:
  if not all((oid,n)in refs for n in (0,1,2)):issue('Dining Cost Calculator',oid,'Missing round',True)
 for k,r in profiles.items():
  r['items'].sort(key=lambda i:i['rank'])
  if not r['items']:continue
  tasting=r.get('format')in ('Tasting menu','Omakase') or r['cuisine']=='Omakase'
  cats={i['category'] for i in r['items']}
  if cats<=DRINKS and r.get('format')!='Cocktail bar':
   issue('Website',k,'Drinks-only restaurant withheld')
   r['items']=[];continue
  allpriced=all('price'in i for i in r['items'])
  nine=all(any(o['size']==s and o['veg']==v for o in r['orders'])for s in (2,4,6)for v in (0,s//2,s))
  # Cocktail bars can price a complete selection without implying a dinner or cover total.
  priced=allpriced and (r.get('format')=='Cocktail bar' or bool(r['orders']) or 'tasting_menu'in cats and (tasting or cats<=DRINKS|{'tasting_menu'}))
  r['priced']=priced
  if not priced:
   for i in r['items']:
    for attr in ('price','basis','verifiedAt'):i.pop(attr,None)
  if priced and tasting and 'tasting_menu' in cats:
   r['price']=min(i['price']for i in r['items']if i['category']=='tasting_menu')
   r['priceLabel']='Starting menu per person'
  r['ordered']=nine
 app=list(profiles.values())
 result={'restaurants':app,'refresh':max(dates,default=None),'rates':{'tax':costs['NYC sales tax'],'tip':costs['Default gratuity']}}
 save(P/'normalized-v3.json',dict(items=normalized,orders=orders,lines=byorder,editorial=editorial,coverage=lookup['Restaurant Coverage'],sources=t['Source Log'],changes=t['Change Log'],legacy=legacy,calculator=compared))
 save(P/'revisions.json',snapshots)
 save(P/'validation.json',dict(input={s:len(rs)for s,rs in t.items()},categories=category_counts,diagnostics=problems,errors=errors))
 if errors:raise ValueError(errors[:5])
 if save_public and not any(x.get('Website approval')=='Approved' for x in editorial.values()):
  raise ValueError('No approved profiles. Refusing to replace the website.')
 if save_public:
  report(result,P)
  path=Path('data/edition.json')
  if path.exists() and load(path)!=result:
   (P/'previous').mkdir(exist_ok=True)
   shutil.copyfile(path,P/'previous'/('v3-'+digest(load(path))[:16]+'.json'))
  save(path,result)
 print(len(db),'items,',len(orders),'orders,',len(refs),'calculator rows,',sum(len(r['items'])for r in app),'published items,',sum(len(r['orders'])for r in app),'published orders,',len(problems),'diagnostics')
 return result
if __name__=='__main__':
 P.mkdir(exist_ok=True)
 parser=argparse.ArgumentParser(description=__doc__)
 parser.add_argument('workbook',nargs='?',default=P/'ordering.xlsx')
 parser.add_argument('--audit',action='store_true',help='Keep all outputs in private/audit')
 args=parser.parse_args()
 if args.audit:
  P=P/'audit'
  P.mkdir(exist_ok=True)
 try:run(args.workbook,not args.audit)
 except (ValueError,KeyError,TypeError,FileNotFoundError) as e:
  save(P/'failure.json',{'workbook':str(args.workbook),'error':str(e)})
  raise
 (P/'failure.json').unlink(missing_ok=True)
