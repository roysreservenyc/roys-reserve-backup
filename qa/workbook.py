"""Exercise the actual workbook, with mutations only in memory."""
import copy,importlib,sys,tempfile,json,contextlib,warnings
from pathlib import Path
from unittest.mock import patch
sys.path.insert(0,'scripts')
ingest=importlib.import_module('import')
read=lambda path:json.loads(Path(path).read_text())
with tempfile.TemporaryDirectory() as tmp:
    ingest.P=Path(tmp)
    if Path('private/ordering-original.xlsx').exists():
        with warnings.catch_warnings():
            warnings.simplefilter('ignore',UserWarning)
            original=ingest.run('private/ordering-original.xlsx',False)
        data=read(ingest.P/'normalized-v3.json')
        assert len(data['items'])==1232 and len(data['orders'])==30 and len(data['calculator'])==90
        assert len(original['restaurants'])==100 and not any(r['items'] for r in original['restaurants'])
        assert all(c['cached']==c['recomputed'] for c in data['calculator'])
        print('Input workbook verified,',sum(c['cached'] is not None for c in data['calculator']),'cached amounts agree. Incomplete rows stay unpriced.')
    current=ingest.parse('private/ordering.xlsx')
    def compile_data(t,invalid=None):
        with patch.object(ingest,'parse',return_value=copy.deepcopy(t)):
            try:
                out=ingest.run('private/ordering.xlsx',False)
            except ValueError as e:
                if not invalid:raise
                assert invalid in str(e),str(e)
            else:
                assert not invalid
                return out
    published=read('data/edition.json')
    assert compile_data(current)==published
    norm=read(ingest.P/'normalized-v3.json')
    assert len(norm['items'])==len(current['Item Database'])
    assert len(norm['calculator'])==3*len(norm['orders'])
    approved={i['id']for r in published['restaurants']for i in r['items']}
    assert all(i['itemId']not in approved for i in norm['items']if i['blockedBy'])
    assert all(i['dietaryAssessment']in ingest.VEG for i in norm['items']if i['category']=='vegetarian'and i['itemId']in approved)
    signed={i['Item ID']:i for i in current['Item Database']}
    assert ingest.numeric(0)==0 and ingest.numeric(None)==None
    assert ingest.numeric('$12.50')==12.5
    for order in current['Curated Orders']:
        if order['Approval']!='Approved':continue
        key=order['Order ID']
        r=next(r for r in published['restaurants']if r['key']==order['Restaurant ID'])
        o=next(o for o in r['orders']if (o['size'],o['veg'])==(order['Guests'],order['Vegetarian guests']))
        assert {x['Item ID']:x['Quantity / round']for x in norm['lines'][key]}==o['lines']
        for ref in (c for c in norm['calculator']if c['id']==key):
            if not r['priced']:continue
            total=sum(q*signed[k]['Verified price USD']*(order['Guests'] if signed[k]['Price basis']=='Per person' else 1)*(ref['rounds'] if signed[k]['Category']in ('Cocktail','Mocktail','Nonalcoholic beer')else 1)for k,q in o['lines'].items())
            assert round(ref['recomputed']*100)==round(total*100)
    r=next(r for r in published['restaurants'] if r['key']=='RR-009')
    first=r['orders'][0]
    key=next(iter(first['lines']))
    bad=copy.deepcopy(current)
    next(i for i in bad['Item Database']if i['Item ID']==key)['Verified price USD']=1
    result=next(x for x in compile_data(bad)['restaurants'] if x['key']=='RR-009')
    assert key not in {i['id']for i in result['items']}and all(key not in o['lines']for o in result['orders'])
    bad=copy.deepcopy(current)
    next(l for l in bad['Order Line Items'] if l['Order ID']=='RR-009-O-2-0')['Quantity / round']=8
    assert not any(o['size']==2 and o['veg']==0 for r in compile_data(bad)['restaurants'] if r['key']=='RR-009'for o in r['orders'])
    bad=copy.deepcopy(current)
    bad['Item Database'].append(copy.deepcopy(bad['Item Database'][0]))
    compile_data(bad,'duplicate ID')
    bad=copy.deepcopy(current)
    bad['Order Line Items'][0]['Item ID']='removed'
    compile_data(bad,'Orphan')
    bad=copy.deepcopy(current)
    bad['Item Database'][0]['Restaurant ID']='RR-999'
    compile_data(bad,'Unmatched restaurant')
    print('Workbook counts, prices, exports, joins, changed approvals, dependencies, orphans, duplicates and conflicts passed.')
