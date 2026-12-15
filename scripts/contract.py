"""Shared spreadsheet schema. These names are a contract with the editor."""
import hashlib,json,re,datetime as dt,unicodedata
ITEM=dict(zip('Item ID|Restaurant ID|Restaurant|Exact item name|Category|Course / style|Dietary assessment|Draft editorial rank|Editorial tier|Verified price USD|Price status|Price basis|Official price/menu URL|Price checked|Evidence confidence|Availability|Why order / research note|Flavor / texture|Pairing / sharing|Legacy source URL|Evidence URLs|Caveat|Last reviewed|Public approval|Original status|Roy notes|My edits|Signature / seasonal|Prior price — not public|Original rank|Prior rank override'.split('|'),
'itemId restaurantId restaurantName name category course dietaryAssessment editorialRank editorialTier price priceStatus priceBasis priceSource priceVerifiedAt confidence availability editorialRationale description pairing legacySource sources internalCaveat reviewedAt publicationStatus originalStatus personalNotes manualEdits availabilityType priorPrice legacyRank previousRankOverride'.split(),strict=True))
ORDER='Order ID|Restaurant ID|Restaurant|Guests|Vegetarian guests|Nonvegetarian guests|Cocktail drinkers (example)|Mocktail drinkers (example)|Ordering rationale / caveats|Approval|Mandatory service rate (input)|Service policy note'
LINE='Order ID|Item ID|Restaurant ID|Item|Cost category|Quantity / round|Intended diners / caveat|Verified unit price|Line total|Price missing flag'
SHEETS={'Item Database':list(ITEM),'Curated Orders':ORDER.split('|'),'Order Line Items':LINE.split('|')}
for key,fields in {
 'Editorial Guide':'Restaurant ID|Restaurant|Cuisine|Neighborhood|Format|Research status|Vegetarian verdict|Insider tip|Publication status|Last researched|Menu / policy URL|Roy\'s personal pick',
 'Restaurant Coverage':'Restaurant ID|Restaurant|Dining format|Research status|Next research action',
 'Source Log':'Restaurant ID|Restaurant|Item / claim|Source type|URL|Access date|Evidence note',
 'Cost Assumptions':'Assumption|Value|Explanation / source',
 'Dining Cost Calculator':'Order ID|Restaurant|Guests|Vegetarian guests|Drinks / guest|Known food subtotal|Known dessert subtotal|Known drinks subtotal|Complete pretax subtotal|Est. final bill|Est. per person',
 'Recommendations (long)':'Restaurant ID|Restaurant|Dish / Drink|Category|Rank|Verified price USD',
 'Summary (wide)':'#|Restaurant|Cuisine|Neighborhood|My edits','Change Log':'ID|Restaurant|Field|Original|Revised editorial position|Evidence URL',
 'Ordering Dashboard':'Metric|Value|Interpretation','Data Dictionary':'Table / field|Definition / instructions',
 'Research Dashboard':"ROY'S RESERVE | RESEARCH & EDITORIAL TRACKER",
 'How to use & sources':"Roy's Reserve — recommendations (Google Sheet version)"
}.items():SHEETS[key]=fields.split('|') if key!='Research Dashboard' else [fields]
CATS={'meat & seafood':'meat_seafood','meat':'meat_seafood','meat_seafood':'meat_seafood','vegetarian':'vegetarian','cocktail':'cocktail','mocktail':'mocktail','dessert':'dessert','wine':'wine','sake':'sake','champagne':'champagne','tasting menu / policy':'tasting_menu','tasting menu':'tasting_menu','beverage pairing':'beverage_pairing','other beverage — review':'other','insider / special':'other','other':'other'}
DRINKS={'cocktail','mocktail','wine','sake','champagne','beverage_pairing'}
VEG={'Vegetarian as served','Vegan as served','Vegetarian by request','Vegan by request'}
def norm(v):
 return re.sub('[^a-z0-9]','',unicodedata.normalize('NFKD',str(v or '')).lower())
def clean(v):
 if isinstance(v,dt.datetime):v=v.date()
 if isinstance(v,dt.date):return v.isoformat()
 if isinstance(v,float) and v.is_integer():return int(v)
 if isinstance(v,str):return ' '.join(v.split()) or None
 return v
def digest(x):
 return hashlib.sha256(json.dumps(x,sort_keys=True,ensure_ascii=False,default=str).encode()).hexdigest()
def signature(row):
 return digest({k:clean(v) for k,v in row.items() if k!='Approval revision' and clean(v)!=None})
def order_signature(row,lines,items):
 return digest([signature(row),[[x['Item ID'],x['Restaurant ID'],x['Cost category'],clean(x['Quantity / round']),signature(items[x['Item ID']])]for x in lines]])
