"""Persian travel API. Run from repository root: uvicorn backend.main:app."""
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Literal
import hmac
import hashlib
import json
import os
import re
import secrets
import sqlite3
import time
from urllib.parse import urlencode

import jdatetime
from fastapi import FastAPI, HTTPException, Request, Response, Depends
from fastapi.middleware.cors import CORSMiddleware
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field
try:
    from pydantic import field_validator
except ImportError:  # Ubuntu 24.04's domestic repository provides Pydantic 1.
    from pydantic import validator
    def field_validator(*fields):
        return validator(*fields, allow_reuse=True)
from backend import sms
from backend.passwords import PasswordService

ROOT = Path(__file__).parent
CATALOG = json.loads((ROOT / 'catalog.json').read_text())
PASSWORDS = PasswordService()
DUMMY_HASH = PASSWORDS.hash('not-an-account-password')


def digits(value: str) -> str:
    return value.translate(str.maketrans('۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩', '01234567890123456789'))


def phone(value: str) -> str:
    value = digits(value).replace(' ', '').replace('-', '')
    if not re.fullmatch(r'09\d{9}', value):
        raise ValueError('شماره موبایل باید ۱۱ رقم و با ۰۹ شروع شود.')
    return value


def jalali(value: str) -> str:
    value = digits(value)
    if not re.fullmatch(r'14\d{2}/\d{2}/\d{2}', value):
        raise ValueError('تاریخ شمسی را با قالب ۱۴۰۶/۰۱/۰۵ وارد کنید.')
    try:
        y, m, d = map(int, value.split('/'))
        date = jdatetime.date(y, m, d)
        if date < jdatetime.date.today():
            raise ValueError()
    except ValueError:
        raise ValueError('تاریخ سفر معتبر نیست یا گذشته است.')
    return value


class Contact(BaseModel):
    name: str = Field(min_length=2, max_length=100)
    phone: str
    message: str = Field(default='', max_length=2000)
    _phone = field_validator('phone')(phone)

    @field_validator('name')
    @classmethod
    def strip_name(cls, v):
        if len(v.strip()) < 2:
            raise ValueError('نام را کامل وارد کنید.')
        return v.strip()


class Group(Contact):
    destination: str = Field(min_length=2, max_length=80)
    travelers: int = Field(ge=1, le=20)
    date: str
    threshold: Literal[15, 20] = 15
    _date = field_validator('date')(jalali)

    @field_validator('destination')
    @classmethod
    def normalize_destination(cls, v):
        result = re.sub(r'\s+', ' ', v.strip().replace('ي', 'ی').replace('ك', 'ک'))
        if len(result) < 2:
            raise ValueError('نام مقصد را کامل وارد کنید.')
        return result


class Register(BaseModel):
    first_name: str = Field(min_length=2, max_length=60)
    last_name: str = Field(min_length=2, max_length=60)
    age: int = Field(ge=18, le=100)
    phone: str
    password: str = Field(min_length=8, max_length=128)
    _phone = field_validator('phone')(phone)

    @field_validator('first_name', 'last_name')
    @classmethod
    def clean_name(cls, v):
        if len(v.strip()) < 2:
            raise ValueError('نام را کامل وارد کنید.')
        return v.strip()


class Login(BaseModel):
    phone: str
    password: str = Field(max_length=128)
    _phone = field_validator('phone')(phone)


class ManualBooking(BaseModel):
    first_name: str = Field(min_length=2,max_length=60)
    last_name: str = Field(min_length=2,max_length=60)
    phone: str
    tour_id: str = Field(max_length=100)
    travelers: int = Field(ge=1,le=20)
    _phone = field_validator('phone')(phone)

class Booking(BaseModel):
    tour_id: str = Field(max_length=100)
    travelers: int = Field(ge=1, le=20)
    date: str
    payment_plan: Literal['full', 'installment'] = 'full'
    notes: str = Field(default='', max_length=2000)
    national_id: str = Field(default='', max_length=10)
    installment_consent: bool = False
    _date = field_validator('date')(jalali)


class PasswordConfirmation(BaseModel):
    password: str = Field(min_length=1, max_length=128)


class Recovery(BaseModel):
    phone: str
    recovery_key: str = Field(min_length=16, max_length=128)
    new_password: str = Field(min_length=8, max_length=128)
    _phone = field_validator('phone')(phone)


class RecoveryCheck(BaseModel):
    phone: str
    recovery_key: str = Field(min_length=16,max_length=128)
    _phone = field_validator('phone')(phone)

class SmsPhone(BaseModel):
    phone: str
    _phone = field_validator('phone')(phone)

class SmsVerify(SmsPhone):
    code: str = Field(min_length=6,max_length=6)

class RecoveryReset(BaseModel):
    reset_token: str = Field(min_length=32,max_length=128)
    new_password: str = Field(min_length=8,max_length=128)

class Payment(BaseModel):
    booking_id: str = Field(max_length=80)


def create_app():
    database = Path(os.getenv('DATABASE_PATH', str(ROOT / 'data.sqlite3')))
    database.parent.mkdir(parents=True, exist_ok=True)

    def db():
        connection = sqlite3.connect(database, timeout=10, check_same_thread=False)
        connection.row_factory = sqlite3.Row
        connection.execute('PRAGMA foreign_keys = ON')
        try:
            yield connection
            connection.commit()
        finally:
            connection.close()

    @asynccontextmanager
    async def lifespan(app):
        with sqlite3.connect(database) as c:
            c.executescript('''
            PRAGMA journal_mode=WAL;
            CREATE TABLE IF NOT EXISTS manual_bookings(id TEXT PRIMARY KEY, first_name TEXT,last_name TEXT,phone TEXT,tour_id TEXT,travelers INTEGER,amount INTEGER,created INTEGER,status TEXT);
            CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY, first_name TEXT, last_name TEXT, age INTEGER, phone TEXT UNIQUE, password_hash TEXT);
            CREATE TABLE IF NOT EXISTS sessions(token_hash TEXT PRIMARY KEY, user_id TEXT REFERENCES users(id), expires INTEGER);
            CREATE TABLE IF NOT EXISTS consultations(reference TEXT PRIMARY KEY, name TEXT, phone TEXT, message TEXT, created INTEGER);
            CREATE TABLE IF NOT EXISTS group_requests(reference TEXT PRIMARY KEY, name TEXT, phone TEXT, message TEXT, destination TEXT, travelers INTEGER, date TEXT, threshold INTEGER, created INTEGER, UNIQUE(phone,destination,date,threshold));
            CREATE TABLE IF NOT EXISTS bookings(id TEXT PRIMARY KEY, user_id TEXT REFERENCES users(id), tour_id TEXT, travelers INTEGER, date TEXT, payment_plan TEXT, amount INTEGER, status TEXT, notes TEXT, created INTEGER);
            CREATE TABLE IF NOT EXISTS rate_limits(key TEXT PRIMARY KEY, count INTEGER, expires INTEGER);
            CREATE TABLE IF NOT EXISTS sms_challenges(phone TEXT PRIMARY KEY,user_id TEXT NOT NULL,digest TEXT NOT NULL,salt TEXT NOT NULL,expires INTEGER NOT NULL,attempts INTEGER NOT NULL);
            CREATE TABLE IF NOT EXISTS recovery_tickets(digest TEXT PRIMARY KEY,user_id TEXT NOT NULL,recovery_digest TEXT NOT NULL,expires INTEGER NOT NULL);
            CREATE TABLE IF NOT EXISTS installment_requests(booking_id TEXT PRIMARY KEY REFERENCES bookings(id), national_id_last4 TEXT NOT NULL, upfront INTEGER NOT NULL, remaining INTEGER NOT NULL, consent_at INTEGER NOT NULL);
            CREATE TABLE IF NOT EXISTS account_recovery(user_id TEXT PRIMARY KEY REFERENCES users(id), digest TEXT NOT NULL);
            ''')
        yield

    app = FastAPI(title='جور کن بریم', version='1.0.0', lifespan=lifespan)
    @app.exception_handler(RequestValidationError)
    async def validation_error(request, exc):
        names = {'first_name':'نام','last_name':'نام خانوادگی','age':'سن','phone':'شماره موبایل','password':'رمز عبور','name':'نام کامل','destination':'مقصد','travelers':'تعداد مسافران','date':'تاریخ شمسی','threshold':'حدنصاب','payment_plan':'روش پرداخت','message':'متن پیام','tour_id':'سفر','booking_id':'کد درخواست'}
        messages=[]
        for error in exc.errors():
            field=names.get(str(error['loc'][-1]), 'اطلاعات')
            msg=error['msg']
            if error['type']=='value_error':
                messages.append(msg.replace('Value error, ',''))
            elif error['type']=='missing':
                messages.append(f'{field} را وارد کنید.')
            elif error['type']=='string_too_short':
                messages.append(f'{field} باید حداقل {error.get("ctx",{}).get("min_length",2)} کاراکتر باشد.')
            elif error['type']=='greater_than_equal':
                messages.append(f'{field} باید حداقل {error.get("ctx",{}).get("ge",1)} باشد.')
            elif error['type']=='less_than_equal':
                messages.append(f'{field} بیش از حد مجاز است.')
            else:
                messages.append(f'{field} معتبر نیست. مقدار را بررسی کنید.')
        return JSONResponse(status_code=422, content={'detail':'؛ '.join(messages)})

    app.add_middleware(CORSMiddleware, allow_origins=['http://localhost:3000','http://127.0.0.1:3000'], allow_credentials=True, allow_methods=['GET','POST'], allow_headers=['Content-Type'])

    @app.middleware('http')
    async def protect(request: Request, call_next):
        if request.method == 'POST':
            origin = request.headers.get('origin')
            allowed = os.getenv('PUBLIC_ORIGIN', 'http://localhost:3000').rstrip('/')
            allowed_origins = {o.strip().rstrip('/') for o in os.getenv('PUBLIC_ORIGINS', allowed).split(',')}
            if origin and origin not in allowed_origins | {'http://127.0.0.1:3000'}:
                return JSONResponse({'detail':'درخواست مجاز نیست.'}, status_code=403)
            if int(request.headers.get('content-length', 0)) > 16000:
                return JSONResponse({'detail':'درخواست بیش از حد بزرگ است.'}, status_code=413)
            # Identify the traveler by submitted phone (public forms/auth) or
            # session (authenticated actions), never by a shared proxy address.
            # The full phone/token is not retained in the rate-limit table.
            raw = await request.body()
            if len(raw) > 16000:
                return JSONResponse({'detail':'درخواست بیش از حد بزرگ است.'}, status_code=413)
            try:
                payload = json.loads(raw) if raw else {}
            except (ValueError, UnicodeDecodeError):
                return JSONResponse({'detail':'قالب اطلاعات ارسالی معتبر نیست.'}, status_code=422)
            phone_routes = {'/api/consultations', '/api/group-requests', '/api/auth/register', '/api/auth/login', '/api/auth/recover', '/api/auth/recovery/verify', '/api/auth/recovery/sms/request', '/api/auth/recovery/sms/verify'}
            submitted_phone = payload.get('phone') if isinstance(payload, dict) and request.url.path in phone_routes else None
            if isinstance(submitted_phone, str) and submitted_phone:
                identity = 'phone:' + digits(submitted_phone).replace(' ', '').replace('-', '')
            elif request.cookies.get('jb_session'):
                identity = 'session:' + request.cookies['jb_session']
            else:
                identity = 'anonymous:' + (request.client.host if request.client else 'unknown')
            key = hashlib.sha256(identity.encode()).hexdigest() + ':' + request.url.path
            now = int(time.time())
            with sqlite3.connect(database, timeout=10) as c:
                c.execute('BEGIN IMMEDIATE')
                c.execute('DELETE FROM rate_limits WHERE expires < ?', (now,))
                row = c.execute('SELECT count FROM rate_limits WHERE key=?', (key,)).fetchone()
                limit = 5 if request.url.path in {'/api/auth/recover', '/api/auth/recovery-key', '/api/auth/recovery/verify', '/api/auth/recovery/reset', '/api/auth/recovery/sms/request', '/api/auth/recovery/sms/verify'} else 30
                if row and row[0] >= limit:
                    return JSONResponse({'detail':'تعداد درخواست‌های این شماره یا حساب زیاد شده است؛ چند دقیقه بعد دوباره تلاش کنید.'}, status_code=429)
                c.execute('INSERT INTO rate_limits VALUES(?,1,?) ON CONFLICT(key) DO UPDATE SET count=count+1', (key, now + 600))
        response = await call_next(request)
        response.headers['X-Content-Type-Options'] = 'nosniff'
        if '/auth/' in request.url.path or request.url.path == '/api/bookings':
            response.headers['Cache-Control'] = 'no-store'
        return response

    def current_user(request: Request, c=Depends(db)):
        token = request.cookies.get('jb_session', '')
        hashed = hashlib.sha256(token.encode()).hexdigest()
        user = c.execute('SELECT u.* FROM users u JOIN sessions s ON s.user_id=u.id WHERE s.token_hash=? AND s.expires>?', (hashed,int(time.time()))).fetchone()
        if not user:
            raise HTTPException(401, 'برای ادامه وارد حساب کاربری شوید.')
        return dict(user)

    def public_user(user):
        return {k:v for k,v in dict(user).items() if k != 'password_hash'}

    def session(response, user_id, c):
        token = secrets.token_urlsafe(32)
        c.execute('INSERT INTO sessions VALUES(?,?,?)', (hashlib.sha256(token.encode()).hexdigest(),user_id,int(time.time())+604800))
        response.set_cookie('jb_session',token,httponly=True,samesite='lax',secure=os.getenv('COOKIE_SECURE','false').lower()=='true',max_age=604800,path='/')

    def recovery_digest(key):
        return hashlib.sha256(re.sub(r'[\s-]', '', key).lower().encode()).hexdigest()

    def issue_recovery_key(user_id, c):
        raw = secrets.token_hex(24)
        key = '-'.join(raw[i:i+8] for i in range(0, len(raw), 8))
        c.execute('INSERT INTO account_recovery VALUES(?,?) ON CONFLICT(user_id) DO UPDATE SET digest=excluded.digest', (user_id,recovery_digest(key)))
        return key

    @app.get('/api/health')
    def health(): return {'status':'ok'}

    @app.get('/api/settings')
    def settings(): return json.loads((ROOT/'settings.json').read_text())

    @app.post('/api/manual-bookings',status_code=201)
    def manual_booking(p: ManualBooking,c=Depends(db)):
        from datetime import datetime
        from zoneinfo import ZoneInfo
        tour=next((t for t in CATALOG['tours'] if t['id']==p.tour_id),None)
        if not tour or p.travelers>tour['capacity']: raise HTTPException(422,'سفر یا ظرفیت انتخابی معتبر نیست.')
        bid='MC-'+secrets.token_hex(8).upper()
        amount=tour['price']*p.travelers
        now=int(time.time())
        c.execute('INSERT INTO manual_bookings VALUES(?,?,?,?,?,?,?,?,?)',(bid,p.first_name,p.last_name,p.phone,p.tour_id,p.travelers,amount,now,'awaiting_manual_review'))
        stamp=datetime.fromtimestamp(now,ZoneInfo('Asia/Tehran'))
        return {'id':bid,'amount':amount,'status':'awaiting_manual_review','tehran_time':jdatetime.datetime.fromgregorian(datetime=stamp).strftime('%Y/%m/%d %H:%M')}

    @app.get('/api/tours')
    def tours(q: str = '', category: str = '', destination: str = '', date: str = '', travelers: int = 1):
        return [t for t in CATALOG['tours'] if (not q or q in t['title'] or q in t['destination_name']) and (not category or category in t['categories']) and (not destination or destination == t['destination']) and (not date or digits(date) == t['date']) and t['capacity'] >= travelers]

    @app.get('/api/tours/{slug}')
    def tour(slug: str):
        result=next((t for t in CATALOG['tours'] if t['id']==slug),None)
        if not result: raise HTTPException(404,'سفر پیدا نشد.')
        return result

    @app.get('/api/destinations')
    def destinations(): return CATALOG['destinations']

    @app.get('/api/destinations/{slug}')
    def destination(slug: str):
        result=next((d for d in CATALOG['destinations'] if d['id']==slug),None)
        if not result: raise HTTPException(404,'مقصد پیدا نشد.')
        return result

    @app.get('/api/articles')
    def articles(): return CATALOG['articles']

    @app.get('/api/articles/{slug}')
    def article(slug: str):
        result=next((a for a in CATALOG['articles'] if a['id']==slug),None)
        if not result: raise HTTPException(404,'مطلب پیدا نشد.')
        return result

    @app.post('/api/consultations',status_code=201)
    def consultation(p: Contact,c=Depends(db)):
        ref='JB-'+secrets.token_hex(4).upper()
        c.execute('INSERT INTO consultations VALUES(?,?,?,?,?)',(ref,p.name,p.phone,p.message,int(time.time())))
        settings = json.loads((ROOT/'settings.json').read_text())
        recipient = re.sub(r'\D', '', settings.get('whatsapp', ''))
        whatsapp_url = ''
        if re.fullmatch(r'98\d{10}', recipient):
            text = f'درخواست مشاورهٔ سفر — جور کن بریم\nنام: {p.name}\nشماره موبایل: {p.phone}\nتوضیحات: {p.message or "برای انتخاب سفر راهنمایی می‌خواهم."}\nکد پیگیری: {ref}'
            whatsapp_url = 'https://wa.me/' + recipient + '?' + urlencode({'text':text})
        return {'reference':ref,'message':'درخواست مشاوره ثبت شد.','whatsapp_url':whatsapp_url}

    @app.post('/api/group-requests',status_code=201)
    def group(p: Group,c=Depends(db)):
        ref='JG-'+secrets.token_hex(4).upper()
        try:
            c.execute('INSERT INTO group_requests VALUES(?,?,?,?,?,?,?,?,?)',(ref,p.name,p.phone,p.message,p.destination,p.travelers,p.date,p.threshold,int(time.time())))
        except sqlite3.IntegrityError:
            raise HTTPException(409,'درخواست شما برای این مقصد و تاریخ قبلاً ثبت شده است.')
        count=c.execute('SELECT SUM(travelers) FROM group_requests WHERE destination=? AND date=? AND threshold=?',(p.destination,p.date,p.threshold)).fetchone()[0]
        return {'reference':ref,'interested':count,'threshold':p.threshold,'ready':count>=p.threshold}

    @app.get('/api/group-requests/summary')
    def summary(c=Depends(db)):
        return [dict(r) for r in c.execute('SELECT destination,date,threshold,SUM(travelers) AS interested FROM group_requests GROUP BY destination,date,threshold ORDER BY date LIMIT 20')]

    @app.post('/api/auth/register',status_code=201)
    def register(p: Register,response: Response,c=Depends(db)):
        uid=secrets.token_hex(12)
        try:
            c.execute('INSERT INTO users VALUES(?,?,?,?,?,?)',(uid,p.first_name,p.last_name,p.age,p.phone,PASSWORDS.hash(p.password)))
        except sqlite3.IntegrityError:
            raise HTTPException(409,'این شماره قبلاً ثبت شده است؛ وارد حساب شوید.')
        session(response,uid,c)
        return {'id':uid,'first_name':p.first_name,'last_name':p.last_name,'age':p.age,'phone':p.phone,'recovery_key':issue_recovery_key(uid,c)}

    @app.post('/api/auth/login')
    def login(p: Login,response: Response,c=Depends(db)):
        user=c.execute('SELECT * FROM users WHERE phone=?',(p.phone,)).fetchone()
        valid=PASSWORDS.verify(p.password,user['password_hash'] if user else DUMMY_HASH)
        if not user or not valid:
            raise HTTPException(401,'شماره موبایل یا رمز عبور درست نیست.')
        session(response,user['id'],c)
        return public_user(user)

    @app.post('/api/auth/logout')
    def logout(request: Request,response: Response,c=Depends(db)):
        token=request.cookies.get('jb_session','')
        c.execute('DELETE FROM sessions WHERE token_hash=?',(hashlib.sha256(token.encode()).hexdigest(),))
        response.delete_cookie('jb_session',path='/')
        return {'ok':True}

    @app.get('/api/auth/me')
    def me(user=Depends(current_user)): return public_user(user)

    @app.post('/api/auth/recovery-key')
    def new_recovery_key(p: PasswordConfirmation,user=Depends(current_user),c=Depends(db)):
        if not PASSWORDS.verify(p.password,user['password_hash']):
            raise HTTPException(401,'رمز فعلی درست نیست.')
        return {'recovery_key':issue_recovery_key(user['id'],c)}

    @app.post('/api/auth/recovery/sms/request')
    def request_sms_recovery(p: SmsPhone,c=Depends(db)):
        if not sms.configured(): raise HTTPException(503,'سامانه پیامک هنوز متصل نشده است. فعلاً از کلید امن بازیابی استفاده کن.')
        row=c.execute('SELECT id FROM users WHERE phone=?',(p.phone,)).fetchone()
        if row:
            code=f'{secrets.randbelow(1000000):06d}'
            salt=secrets.token_hex(32)
            digest=hmac.new(salt.encode(),code.encode(),hashlib.sha256).hexdigest()
            try: sms.send_reset_code(p.phone,code)
            except Exception: raise HTTPException(503,'ارسال پیامک انجام نشد؛ بعداً تلاش کن.')
            c.execute('INSERT INTO sms_challenges VALUES(?,?,?,?,?,0) ON CONFLICT(phone) DO UPDATE SET digest=excluded.digest,salt=excluded.salt,expires=excluded.expires,attempts=0',(p.phone,row['id'],digest,salt,int(time.time())+120))
        return {'ok':True,'expires_in':120,'message':'اگر حسابی با این شماره وجود داشته باشد، کد ارسال می‌شود.'}

    @app.post('/api/auth/recovery/sms/verify')
    def verify_sms_recovery(p: SmsVerify,c=Depends(db)):
        # Commit the attempt before validation so rejected attempts cannot roll back.
        c.execute('BEGIN IMMEDIATE')
        row=c.execute('SELECT * FROM sms_challenges WHERE phone=?',(p.phone,)).fetchone()
        if row:
            c.execute('UPDATE sms_challenges SET attempts=attempts+1 WHERE phone=?',(p.phone,))
        c.commit()
        if not row or row['expires']<=int(time.time()) or row['attempts']>=5:
            raise HTTPException(401,'کد نامعتبر یا منقضی است.')
        normalized=digits(p.code)
        digest=hmac.new(row['salt'].encode(),normalized.encode(),hashlib.sha256).hexdigest()
        if not secrets.compare_digest(digest,row['digest']): raise HTTPException(401,'کد نامعتبر یا منقضی است.')
        c.execute('BEGIN IMMEDIATE')
        consumed=c.execute('DELETE FROM sms_challenges WHERE phone=? AND digest=?',(p.phone,row['digest'])).rowcount
        if not consumed: raise HTTPException(401,'کد قبلاً استفاده شده است.')
        recovery=c.execute('SELECT digest FROM account_recovery WHERE user_id=?',(row['user_id'],)).fetchone()
        if not recovery:
            issue_recovery_key(row['user_id'],c)
            recovery=c.execute('SELECT digest FROM account_recovery WHERE user_id=?',(row['user_id'],)).fetchone()
        token=secrets.token_urlsafe(32)
        c.execute('DELETE FROM recovery_tickets WHERE user_id=? OR expires<?',(row['user_id'],int(time.time())))
        c.execute('INSERT INTO recovery_tickets VALUES(?,?,?,?)',(hashlib.sha256(token.encode()).hexdigest(),row['user_id'],recovery['digest'],int(time.time())+300))
        return {'reset_token':token,'expires_in':300}

    @app.post('/api/auth/recovery/verify')
    def verify_recovery(p: RecoveryCheck,c=Depends(db)):
        c.execute('BEGIN IMMEDIATE')
        row=c.execute('SELECT u.id,r.digest FROM users u JOIN account_recovery r ON r.user_id=u.id WHERE u.phone=?',(p.phone,)).fetchone()
        valid=secrets.compare_digest(recovery_digest(p.recovery_key),row['digest'] if row else '0'*64)
        if not row or not valid: raise HTTPException(401,'شماره موبایل یا کلید بازیابی معتبر نیست.')
        token=secrets.token_urlsafe(32)
        c.execute('DELETE FROM recovery_tickets WHERE user_id=? OR expires<?',(row['id'],int(time.time())))
        c.execute('INSERT INTO recovery_tickets VALUES(?,?,?,?)',(hashlib.sha256(token.encode()).hexdigest(),row['id'],row['digest'],int(time.time())+300))
        return {'reset_token':token,'expires_in':300}

    @app.post('/api/auth/recovery/reset')
    def reset_recovery(p: RecoveryReset,response: Response,c=Depends(db)):
        c.execute('BEGIN IMMEDIATE')
        row=c.execute('SELECT t.user_id FROM recovery_tickets t JOIN account_recovery r ON r.user_id=t.user_id AND r.digest=t.recovery_digest WHERE t.digest=? AND t.expires>?',(hashlib.sha256(p.reset_token.encode()).hexdigest(),int(time.time()))).fetchone()
        if not row: raise HTTPException(401,'تأیید بازیابی منقضی یا نامعتبر است؛ دوباره کلید را تأیید کن.')
        c.execute('UPDATE users SET password_hash=? WHERE id=?',(PASSWORDS.hash(p.new_password),row['user_id']))
        c.execute('DELETE FROM sessions WHERE user_id=?',(row['user_id'],))
        c.execute('DELETE FROM recovery_tickets WHERE user_id=?',(row['user_id'],))
        key=issue_recovery_key(row['user_id'],c)
        response.delete_cookie('jb_session',path='/')
        return {'ok':True,'recovery_key':key}

    @app.post('/api/auth/recover')
    def recover(p: Recovery,response: Response,c=Depends(db)):
        # Lock before reading: concurrent requests cannot consume one key twice.
        c.execute('BEGIN IMMEDIATE')
        row=c.execute('SELECT u.id,r.digest FROM users u JOIN account_recovery r ON r.user_id=u.id WHERE u.phone=?',(p.phone,)).fetchone()
        valid=secrets.compare_digest(recovery_digest(p.recovery_key),row['digest'] if row else '0'*64)
        if not row or not valid:
            raise HTTPException(401,'شماره موبایل یا کلید بازیابی معتبر نیست.')
        c.execute('UPDATE users SET password_hash=? WHERE id=?',(PASSWORDS.hash(p.new_password),row['id']))
        c.execute('DELETE FROM sessions WHERE user_id=?',(row['id'],))
        key=issue_recovery_key(row['id'],c)
        response.delete_cookie('jb_session',path='/')
        return {'ok':True,'recovery_key':key}

    @app.post('/api/bookings',status_code=201)
    def book(p: Booking,user=Depends(current_user),c=Depends(db)):
        t=next((t for t in CATALOG['tours'] if t['id']==p.tour_id),None)
        if not t: raise HTTPException(404,'سفر پیدا نشد.')
        if p.travelers>t['capacity']: raise HTTPException(422,'تعداد مسافران بیش از ظرفیت گروه است.')
        if p.payment_plan=='installment' and not t['installment']: raise HTTPException(422,'این سفر طرح اقساطی ندارد.')
        identity=''
        if p.payment_plan=='installment':
            identity=p.national_id.translate(str.maketrans('۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩','01234567890123456789'))
            if not re.fullmatch(r'[0-9]{10}',identity) or len(set(identity))==1:
                raise HTTPException(422,'کد ملی ده‌رقمی معتبر وارد کن.')
            rem=sum(int(n)*(10-i) for i,n in enumerate(identity[:9]))%11
            if int(identity[-1])!=(rem if rem<2 else 11-rem): raise HTTPException(422,'کد ملی معتبر نیست.')
            if not p.installment_consent: raise HTTPException(422,'پذیرش شرایط درخواست اقساط لازم است.')
        bid='JT-'+secrets.token_hex(5).upper()
        amount=t['price']*p.travelers
        c.execute('INSERT INTO bookings VALUES(?,?,?,?,?,?,?,?,?,?)',(bid,user['id'],p.tour_id,p.travelers,p.date,p.payment_plan,amount,'pending_confirmation',p.notes,int(time.time())))
        proposal=None
        if identity:
            upfront=(amount+1)//2
            c.execute('INSERT INTO installment_requests VALUES(?,?,?,?,?)',(bid,identity[-4:],upfront,amount-upfront,int(time.time())))
            proposal={'upfront':upfront,'remaining':amount-upfront,'due_date':None,'status':'pending_agreement'}
        return {'id':bid,'amount':amount,'status':'pending_confirmation','installment':proposal}

    @app.get('/api/bookings')
    def bookings(user=Depends(current_user),c=Depends(db)):
        rows=c.execute('SELECT * FROM bookings WHERE user_id=? ORDER BY created DESC',(user['id'],)).fetchall()
        def proposal(bid):
            row=c.execute('SELECT upfront,remaining FROM installment_requests WHERE booking_id=?',(bid,)).fetchone()
            return {**dict(row),'due_date':None,'status':'pending_agreement'} if row else None
        return [{**dict(r),'installment':proposal(r['id']),'tour_title':next((t['title'] for t in CATALOG['tours'] if t['id']==r['tour_id']),'سفر')} for r in rows]

    @app.post('/api/payments/request')
    def payment(p: Payment,user=Depends(current_user),c=Depends(db)):
        booking=c.execute('SELECT id FROM bookings WHERE id=? AND user_id=?',(p.booking_id,user['id'])).fetchone()
        if not booking: raise HTTPException(404,'درخواست سفر پیدا نشد.')
        raise HTTPException(503,'درگاه زرین‌پال هنوز فعال نشده است. درخواست سفر شما ثبت شده؛ هیچ مبلغی دریافت نمی‌شود.')

    return app

app=create_app()
