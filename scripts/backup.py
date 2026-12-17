"""Package only the public website and maintenance tools. Never publish the editorial archive."""
import subprocess,os,sys,re,json,hashlib
from pathlib import Path
root=Path(__file__).resolve().parent.parent
repo=root/'private/public-v3.git'
out=root/'shared/downloads'
out.mkdir(parents=True,exist_ok=True)
repo.parent.mkdir(exist_ok=True)
os.chdir(root)
allow=""".gitignore .vercelignore README.md package-lock.json package.json server.mjs build.mjs vercel.json
api/notes.js lib/guides.js lib/integrity.mjs lib/notes.js lib/pages.js lib/profile.js
public/app.js public/discovery.js public/index.html public/logic.js public/logo.png public/logo.webp
public/style.css public/sw.js public/table.js public/views.js
data/edit.json data/edition.json data/guides.json data/slugs.json
scripts/backup.py scripts/health.mjs scripts/maintenance.sh scripts/check-links.py scripts/contract.py scripts/import.py scripts/lint.mjs
scripts/reports.py scripts/requirements.txt scripts/smoke.py scripts/venues.json
qa/upgrade.cjs qa/v4.test.mjs qa/sharing.cjs qa/browsers.cjs scripts/scorecard.py scripts/routes.py qa/all-links.cjs qa/edition.test.mjs qa/editorial.test.mjs qa/lighthouse.sh
qa/reliability.cjs qa/test.cjs qa/v3.cjs qa/workbook.py""".split()
for path in map(Path,allow):
    if not path.is_file() or path.is_symlink() or path.resolve()!=root/path:
        raise SystemExit('Unsafe or missing file '+str(path))
    if path.suffix in ('.png','.webp'):continue
    if re.search(r'(?:vercel_blob_rw_[a-zA-Z0-9]{8}|gh[pousr]_[a-zA-Z0-9]{22}|github_pat_[a-zA-Z0-9]{10}|-----BEGIN \w+ PRIVATE KEY|BLOB_READ_WRITE_TOKEN=[a-zA-Z0-9]{8})',path.read_text()):
        raise SystemExit('Review credentials in '+str(path))
public=json.loads(Path('data/edition.json').read_text())
if {'internalCaveat','personalNotes','manualEdits','priceSource','approvalRevision','blockedBy','sources'} & {k for r in public['restaurants']for x in [r,*r['items'],*r['orders']]for k in x}:
    raise SystemExit('Unexpected internal data')
def run(*args):
    return subprocess.check_output(args,text=True).strip()
def git(*args):
    return run('git','--git-dir='+str(repo),'--work-tree='+str(root),*args)
# A checkpoint must never advance main, locally or on GitHub.
if '--github' in sys.argv and '--preview' not in sys.argv:
    raise SystemExit('Use --github --preview for the candidate. Production backup requires a separate reviewed promotion.')
branch='v4-preview'
if not repo.exists():run('git','init','--bare','--initial-branch='+branch,str(repo))
if git('symbolic-ref','--short','HEAD')!=branch:
    if not git('branch','--list',branch) and git('branch','--list'):
        git('branch',branch,'HEAD')
    git('symbolic-ref','HEAD','refs/heads/'+branch)
git('read-tree','--empty')
git('add','--',*allow)
assert set(git('ls-files').splitlines())==set(allow)
if not git('branch','--list') or git('diff','--cached','--name-only'):
    git('-c','user.name=Roy’s Reserve','-c','user.email=roysreservenyc@users.noreply.github.com','commit','-m','Roy’s Reserve V4 · validated preview checkpoint')
commit=git('rev-parse','HEAD')
assert set(git('ls-tree','--name-only','-r',commit).splitlines())==set(allow)
git('archive','--format=zip','--prefix=roys-reserve/','--output='+str(out/'Roys-Reserve-V4-Source.zip'),commit)
git('bundle','create',str(out/'Roys-Reserve-V4.bundle'),branch,'HEAD')
print(len(allow),'public files',commit)
if '--github' in sys.argv:
    remote='roysreservenyc/roys-reserve-backup'
    git('-c','credential.helper=!gh auth git-credential','push','https://github.com/'+remote+'.git',branch+':refs/heads/'+branch)
    remote_head=run('gh','api','repos/'+remote+'/commits/'+branch,'--jq','.sha')
    assert remote_head==commit
    print('GitHub verified',branch,commit)
