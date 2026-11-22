"""Local-only owner inspection. Never prints password hashes or session tokens."""
import argparse
import json
import os
from pathlib import Path
import sqlite3

ROOT = Path(__file__).resolve().parent.parent
TABLES = {'consultations':'consultations','group-requests':'group_requests','bookings':'bookings'}
p = argparse.ArgumentParser(description='Local travel request inspection')
p.add_argument('action',choices=['list'])
p.add_argument('table',choices=TABLES)
p.add_argument('--limit',type=int,default=20)
a=p.parse_args()
path=Path(os.getenv('DATABASE_PATH',str(ROOT/'backend/data.sqlite3')))
if not path.exists(): p.error('Database does not exist; start the API first.')
with sqlite3.connect(f'file:{path}?mode=ro',uri=True) as c:
 c.row_factory=sqlite3.Row
 rows=c.execute(f'SELECT * FROM {TABLES[a.table]} ORDER BY created DESC LIMIT ?', (max(1,min(a.limit,100)),)).fetchall()
 print(json.dumps([dict(r) for r in rows],ensure_ascii=False,indent=2))
