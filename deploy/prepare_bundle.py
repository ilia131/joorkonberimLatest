"""Prepare local-built Next standalone plus source; never downloads packages."""
from pathlib import Path
import shutil, tarfile
root=Path(__file__).resolve().parent.parent
bundle=root/'artifacts/deploy-20261106'
if bundle.exists(): shutil.rmtree(bundle)
bundle.mkdir(parents=True,exist_ok=True)
shutil.copytree(root/'frontend/.next-deploy/standalone',bundle,dirs_exist_ok=True,symlinks=True)
shutil.copytree(root/'frontend/.next-deploy/static',bundle/'frontend/.next-deploy/static',dirs_exist_ok=True)
shutil.copytree(root/'frontend/public',bundle/'frontend/public',dirs_exist_ok=True)
shutil.copytree(root/'backend',bundle/'backend',dirs_exist_ok=True,ignore=shutil.ignore_patterns('__pycache__','*.sqlite3*','.pytest_cache'))
site=root/'.venv/lib/python3.12/site-packages'
for name in ['jdatetime','jalali_core','jdatetime-5.3.0.dist-info','jalali_core-1.0.0.dist-info']:
 if (site/name).exists():shutil.copytree(site/name,bundle/'vendor'/name,dirs_exist_ok=True,ignore=shutil.ignore_patterns('__pycache__'))
shutil.copytree(root/'scripts',bundle/'scripts',dirs_exist_ok=True,ignore=shutil.ignore_patterns('__pycache__'))
for name in ['README.md']:
 shutil.copy2(root/name,bundle/name)
# Python tarfile avoids macOS resource forks and extended attributes.
archive=root/'artifacts/joorkonberim-release-20261106.tar.gz'
with tarfile.open(archive,'w:gz') as t:
 for child in bundle.iterdir():t.add(child,arcname=child.name,filter=lambda info: None if Path(info.name).name.startswith('._') else info)
print(archive,round(archive.stat().st_size/1024/1024,1),'MiB')
