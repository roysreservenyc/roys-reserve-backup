"""Internal coverage ledger. Counts public records, including distinct portion sizes."""
from collections import Counter,defaultdict
from datetime import date
from pathlib import Path
import csv, json
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment
from openpyxl.utils import get_column_letter

def report(edition,root):
    load=lambda name:json.loads((root/name).read_text())
    inputs=load("normalized-v3.json")
    validation=load("validation.json")
    checks=load("links.json") if (root/"links.json").exists() else []
    data={r['key']:r for r in edition['restaurants']}
    as_of=date.today()
    passed={x['url'] for x in checks if not x['review']}
    results=[]
    booking=[]
    pricing=[]
    catrows=[]
    issues=validation['diagnostics']
    counts=Counter()
    missing_price={x['record'] for x in issues if x['reason'].startswith('Unpriced')}
    duplicates={x['record'] for x in issues if 'duplicate name' in x['reason']}
    for key,r in data.items():
        guide=inputs['editorial'][key]
        cov=inputs['coverage'][key]
        ids={i['id'] for i in r['items']}
        held=[i for i in inputs['items'] if i['restaurantId']==key and i['itemId'] not in ids]
        head={'ID':key,'Restaurant':r['name']}
        cat=Counter(i['category'] for i in r['items'])
        menu=r.get('format','Unclassified')=='Tasting menu' or r['cuisine']=='Omakase'
        bar=r.get('format','Unclassified')=='Bar'
        problems=[]
        def flag(text):
            problems.append(text)
        def coverage(c):
            if c=='dessert' and cov.get('Category exception') and cov.get('Exception URL'):
                return cov['Category exception']
            if menu or bar:
                return 'See format' if not cat[c] else 'Selected items'
            if c=='vegetarian' and r.get('dietType')=='Not accommodated':
                return 'Policy excludes'
            if key=='RR-004' and c=='mocktail':
                return 'One adaptation on official drinks list'
            if cat[c]>=dict(meat_seafood=7,vegetarian=7,cocktail=3,mocktail=3,dessert=2)[c]:
                return 'Selection target met'
            return 'Partial selection' if cat[c] else 'Research incomplete'
        cats={c:coverage(c) for c in ('meat_seafood','vegetarian','cocktail','mocktail','dessert')}
        catrows.append({**head,'Format':r.get('format','Unclassified'),**cats,'Exception source':cov.get('Exception URL') or (r.get('menu') if key=='RR-004' else '')})
        for c,status in cats.items():
            if status=='Research incomplete':flag('Missing '+c)
        if menu and not cat['tasting_menu']:flag('Check tasting format and price')
        if menu and not cat['beverage_pairing']:flag('Check pairings')
        if bar and not ids:flag('Bar list outstanding')
        if not r.get('ordered') and not(menu or bar):flag('Incomplete orders' if r['orders'] else 'No orders')
        if any(i['record']==key and 'Drinks-only' in i['reason'] for i in issues):flag('Drinks only withheld')
        if any(i['itemId'] in duplicates for i in held) or ids & duplicates:flag('Potential duplicate')
        invalid=sum(any('vegetarian classification' in x for x in i['blockedBy'])for i in held)
        if invalid:flag('Withheld dietary candidates')
        if held:flag('Held items')
        if not r.get('menu'):flag('No official menu link')
        if not r.get('book'):flag('Website fallback')
        booked=r.get('bookingVerified')
        timing=r['schedule']
        verified=bool(booked and 0<=(as_of-date.fromisoformat(booked)).days<=30 and timing['type']!='unknown')
        if verified:counts['policies']+=1
        else:flag('Booking policy due')
        if timing.get('hour') is None:flag('No exact release hour')
        compare=guide.get('Booking comparison')or''
        if compare.startswith('Disagreement'):flag('NYC RSVPs differs')
        urls={r[k]for k in ['book','policy','menu','site','website','phone'] if str(r.get(k,'')).startswith('https://')}
        if urls-passed:flag('Link check due')
        n=len(ids)-len(ids&missing_price)
        if not r.get('priced'):flag('Full pricing withheld')
        if not ids:status='Directory'
        elif menu:status='Tasting selection'
        elif bar:status='Bar selection'
        elif r.get('ordered'):status='Nine orders'
        elif r['orders']:status='Selected orders'
        else:status='Menu highlights'
        counts[status]+=1
        research='Additional research' if any('Missing' in i or 'No ' in i or 'Incomplete orders' in i or 'pricing' in i or 'Check' in i or 'due' in i for i in problems) else 'Review exceptions'
        results.append({**head,'Publication':status,'Items':len(ids),**{c:cat[c] for c in cats},'Tastings':cat['tasting_menu'],'Pairings':cat['beverage_pairing'],'Orders':len(r['orders']),'Verified prices':n,'Prices shown':bool(r.get('priced')),'Booking':timing['type'] if verified else 'Review','HTTP passed':str(len(urls&passed))+' of '+str(len(urls)),'Dietary status':r.get('dietType')or 'Not established','Held items':len(held),'Diet holds':invalid,'Research':research,'Outstanding':' · '.join(problems)})
        booking.append({**head,'Platform':r.get('platform')or 'Website','Action':r.get('book')or r.get('website'),'Method':timing['type'],'Rolling days':timing.get('days'),'Batch':timing.get('batch'),'Hour ET':timing.get('hour'),'Policy checked':booked,'Review due':not verified,'NYC RSVPs':guide.get('NYC RSVPs listing'),'Resolution':compare,'Guidance':r.get('how'),'Primary source':r.get('policy')})
        pricing.append({**head,'Published items':len(ids),'Price evidence':n,'Missing prices':len(ids)-n,'Pricing display':'Order total' if r.get('ordered') and r.get('priced') else 'Per person' if r.get('priced') else 'Withheld','Reason':('Incomplete menu pricing' if n<len(ids) else 'No complete priced order set') if not r.get('priced') else 'All published units verified','Official menu':r.get('menu')})
    totals=dict(restaurants=len(results),items=sum(i['Items']for i in results),orders=sum(i['Orders']for i in results),priced=sum(i['Prices shown']for i in results),**dict(counts))
    payload=dict(asOf=str(as_of),content=edition['refresh'],totals=totals,coverage=results,categoryReview=catrows,reservations=booking,pricing=pricing)
    (root/'quality.json').write_text(json.dumps(payload,ensure_ascii=False,indent=2)+'\n')
    wb=Workbook()
    wb.remove(wb.active)
    pages={'Coverage':results,'Categories':catrows,'Reservations':booking,'Pricing':pricing,'Costs':inputs['calculator'],'Links':[{'URL':x['url'],'Checked':x['checked'],'Result':x.get('status') or 'Telephone only','Review':x['review'],'Final':x.get('final')}for x in checks],'Diagnostics':issues,'Legacy conflicts':inputs['legacy']}
    for name,rows in pages.items():
        if not rows:continue
        s=wb.create_sheet(name)
        keys=list(rows[0])
        s.append(keys)
        s.freeze_panes='C2'
        for row in rows:
            s.append([row.get(k) for k in keys])
            for cell in s[s.max_row]:
                if cell.data_type=='f':cell.data_type='s'
        s.auto_filter.ref=s.dimensions
        s.sheet_view.showGridLines=False
        for j,key in enumerate(keys,1):
            s.column_dimensions[get_column_letter(j)].width=min(77,max(len(key)+4,12,max(len(str(r.get(key)))+2 for r in rows)))
        for i,row in enumerate(s.rows,1):
            s.row_dimensions[i].height=31 if i==1 else 55 if name in ['Coverage','Categories','Reservations','Diagnostics'] else 28
            for cell in row:
                cell.font=Font(name='Calibri',size=11,color='FFFFFF' if i==1 else '332B26',bold=i==1)
                cell.fill=PatternFill('solid',fgColor='5B2026' if i==1 else 'FAF4EC' if i%2==0 else 'FFFFFF')
                cell.alignment=Alignment(vertical='center',wrap_text=True)
    wb.save(root/'Audit.xlsx')
    (root/'summary.md').write_text(f"""# Roy’s Reserve V3 · {as_of}

The previous Rubirosa record contained two drinks. The legacy importer used seven sheets and the profile displayed the limited published selection. The replacement reads all 15 sheets. No cache fault was needed to explain the gap.

{len(results)} matched restaurants, {totals['items']} public items, {totals['orders']} orders and {totals['priced']} venues with price display. {counts['Nine orders']} venues cover every party and diet. See Coverage for the distinction between menus, orders and directory listings. Counts include separately sized pizzas. Missing categories require research unless an exception is recorded. Selections reflect editorial judgment, with no claim that every menu listing has independent critical support.

{counts['policies']} current booking policies, including irregular schedules. {sum(i['Hour ET']!=None for i in booking)} have a release hour. {sum(bool(i['NYC RSVPs'])for i in booking)} listings matched NYC RSVPs and {sum(i['Resolution'].startswith('Disagreement') for i in booking)} differed. Official policies prevail. The Polo Bar takes calls one calendar month ahead at 10 am Eastern. Unmatched month ends remain unresolved.

{len(passed)} HTTP checks passed. Telephone links require manual follow-up. An HTTP success does not guarantee availability. Prices in USD. Cost scenarios are recomputed before tax. An empty computed amount denotes incomplete evidence. Don Angie’s alcohol-free adaptation lacks a separate price. Rubirosa’s official menu omits dine-in prices. Semma has no separately listed dessert on the menu consulted. No separate service fee is assumed where unverified.

{len(validation['errors'])} structural errors and {len(issues)} diagnostics. See validation.json for every exclusion, Audit.xlsx for category coverage, reservations, pricing and links, and normalized-v3.json for internal item evidence. Retain these files privately.
""")
    print(totals)

if __name__=='__main__':
    report(json.loads(Path('data/edition.json').read_text()),Path('private'))
