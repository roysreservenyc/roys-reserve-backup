set -e
for page in home profile directory order;do
  route=/
  if [ "$page" = profile ];then route=/restaurants/atomix; fi
  if [ "$page" = directory ];then route=/restaurants; fi
  if [ "$page" = order ];then route=/restaurants/semma; fi
  for mode in mobile desktop;do
    flags=''
    if [ "$mode" = desktop ];then flags=--preset=desktop; fi
    name=/tmp/rr-v4-$page-$mode.json
    CHROME_PATH=/usr/bin/chromium lighthouse "${TEST_URL:-https://roys-reservevercelapp.vercel.app}$route" --quiet --only-categories=performance,accessibility --chrome-flags="--headless --no-sandbox" $flags --output=json --output-path="$name"
    node -e "let x=require('$name');console.log('$page $mode',x.finalDisplayedUrl,x.categories.performance.score,x.categories.accessibility.score,x.categories.accessibility.auditRefs.filter(r=>x.audits[r.id].score===0).map(r=>r.id))"
  done
done
