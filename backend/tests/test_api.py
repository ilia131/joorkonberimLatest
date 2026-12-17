import pytest
from fastapi.testclient import TestClient

@pytest.fixture
def client(tmp_path, monkeypatch):
    monkeypatch.setenv('DATABASE_PATH', str(tmp_path / 'test.sqlite3'))
    from backend.main import create_app
    with TestClient(create_app()) as c:
        yield c

def test_catalog_filters(client):
    result = client.get('/api/tours').json()
    assert len(result) >= 10
    filtered = client.get('/api/tours?category=family').json()
    assert filtered and all('family' in t['categories'] for t in filtered)
    assert client.get('/api/tours/not-real').status_code == 404

def test_consultation_validation_and_persistence(client):
    assert client.post('/api/consultations', json={'name':'علی', 'phone':'bad'}).status_code == 422
    payload = {'name':'علی رضایی','phone':'۰۹۱۲۱۲۳۴۵۶۷','message':'سفر خانوادگی'}
    response = client.post('/api/consultations', json=payload)
    assert response.status_code == 201
    assert response.json()['reference'].startswith('JB-')

def test_group_interest_aggregation(client):
    p = {'name':'علی رضایی','phone':'09121234567','destination':'اردبیل','travelers':8,'date':'1406/01/05','threshold':15}
    r = client.post('/api/group-requests', json=p)
    assert r.status_code == 201
    assert r.json()['interested'] == 8
    # Duplicate phone cannot inflate a group.
    assert client.post('/api/group-requests', json=p).status_code == 409
    p['phone'] = '09351234567'
    assert client.post('/api/group-requests', json=p).json()['ready'] is True
    p['date'] = '1406/12/30'
    assert client.post('/api/group-requests', json=p).status_code == 422

def register(client, phone='09121234567'):
    return client.post('/api/auth/register', json={'first_name':'علی','last_name':'رضایی','age':28,'phone':phone,'password':'a-strong-password'})

def test_accounts_bookings_and_payments(client):
    tours = client.get('/api/tours').json()
    tour = tours[0]
    assert client.post('/api/bookings', json={'tour_id':tour['id'],'travelers':2,'date':'1406/01/05','payment_plan':'full'}).status_code == 401
    assert register(client).status_code == 201
    assert client.get('/api/auth/me').json()['first_name'] == 'علی'
    booking = client.post('/api/bookings', json={'tour_id':tour['id'],'travelers':2,'date':'1406/01/05','payment_plan':'full'})
    assert booking.status_code == 201
    assert booking.json()['amount'] == tour['price'] * 2
    assert booking.json()['status'] == 'pending_confirmation'
    assert len(client.get('/api/bookings').json()) == 1
    assert client.post('/api/payments/request', json={'booking_id':booking.json()['id']}).status_code == 503
    client.post('/api/auth/logout')
    assert client.get('/api/auth/me').status_code == 401
    assert register(client, '09351234567').status_code == 201
    assert client.get('/api/bookings').json() == []
    assert client.post('/api/payments/request', json={'booking_id':booking.json()['id']}).status_code == 404

def test_login_and_duplicates(client):
    assert register(client).status_code == 201
    assert register(client).status_code == 409
    client.post('/api/auth/logout')
    assert client.post('/api/auth/login', json={'phone':'09121234567','password':'wrong'}).status_code == 401
    assert client.post('/api/auth/login', json={'phone':'09121234567','password':'a-strong-password'}).status_code == 200

def test_capacity_and_invalid_date(client):
    register(client)
    t = client.get('/api/tours').json()[0]
    p = {'tour_id':t['id'],'travelers':99,'date':'1406/01/05','payment_plan':'full'}
    assert client.post('/api/bookings', json=p).status_code == 422
    p.update(travelers=1, date='2027-03-21')
    assert client.post('/api/bookings', json=p).status_code == 422

def test_surprise_tour_does_not_expose_destination(client):
    t = client.get('/api/tours?category=surprise').json()[0]
    assert t['destination'] == 'surprise'
    assert t['destination_name'] == 'مقصد محرمانه'

def test_validation_messages_are_persian(client):
    r = client.post('/api/auth/register', json={'first_name':'علی','last_name':'رضایی','age':5,'phone':'09121234567','password':'long-password'})
    assert r.status_code == 422
    assert 'سن' in r.json()['detail']

def test_empty_group_destination_is_rejected(client):
    p = {'name':'علی رضایی','phone':'09121234567','destination':'   ','travelers':2,'date':'1406/01/05','threshold':15}
    assert client.post('/api/group-requests', json=p).status_code == 422

def test_parallel_profile_requests_do_not_cross_sqlite_threads(client):
    from concurrent.futures import ThreadPoolExecutor
    assert register(client).status_code == 201
    with ThreadPoolExecutor(max_workers=8) as pool:
        responses = list(pool.map(lambda _: client.get('/api/bookings'), range(24)))
    assert all(r.status_code == 200 for r in responses)

def test_proxy_rate_limits_do_not_block_other_travelers(client):
    p = {'name':'علی رضایی','phone':'09121234567','message':'سؤال سفر'}
    for _ in range(30):
        assert client.post('/api/consultations', json=p).status_code == 201
    assert client.post('/api/consultations', json=p).status_code == 429
    p['phone'] = '09351234567'
    assert client.post('/api/consultations', json=p).status_code == 201

def test_consultation_builds_prefilled_whatsapp_request(client, monkeypatch, tmp_path):
    from backend import main
    (tmp_path / "settings.json").write_text('{"whatsapp":"980000000000"}')
    monkeypatch.setattr(main, "ROOT", tmp_path)
    from urllib.parse import urlparse, parse_qs
    r = client.post('/api/consultations', json={'name':'علی رضایی','phone':'۰۹۱۲۱۲۳۴۵۶۷','message':'مشاوره سفر یزد'})
    assert r.status_code == 201
    result = r.json()
    link = urlparse(result.get('whatsapp_url', ''))
    assert link.netloc == 'wa.me'
    assert link.path == '/980000000000'
    text = parse_qs(link.query)['text'][0]
    assert 'علی رضایی' in text and '09121234567' in text
    assert 'مشاوره سفر یزد' in text and result['reference'] in text

def test_recovery_key_resets_password_once_and_revokes_sessions(client, monkeypatch):
    import sqlite3, os
    r = register(client)
    assert r.status_code == 201
    key = r.json()['recovery_key']
    assert len(key.replace('-', '')) >= 48
    assert 'recovery_key' not in client.get('/api/auth/me').json()
    with sqlite3.connect(os.environ['DATABASE_PATH']) as db:
        digest = db.execute('SELECT digest FROM account_recovery').fetchone()[0]
        assert digest != key and key not in digest
    old_cookie = client.cookies.get('jb_session')
    client.post('/api/auth/logout')
    payload = {'phone':'09121234567','recovery_key':'wrong-key-not-valid','new_password':'new-safe-password'}
    assert client.post('/api/auth/recover', json=payload).status_code == 401
    payload['recovery_key'] = key
    reset = client.post('/api/auth/recover', json=payload)
    assert reset.status_code == 200
    assert reset.json()['recovery_key'] != key
    assert client.post('/api/auth/recover', json=payload).status_code == 401
    client.cookies.set('jb_session', old_cookie)
    assert client.get('/api/auth/me').status_code == 401
    client.cookies.clear()
    assert client.post('/api/auth/login', json={'phone':'09121234567','password':'a-strong-password'}).status_code == 401
    assert client.post('/api/auth/login', json={'phone':'09121234567','password':'new-safe-password'}).status_code == 200

def test_recovery_rotation_requires_password_and_cannot_reset_another_account(client):
    first = register(client).json()
    assert client.post('/api/auth/recovery-key', json={'password':'wrong'}).status_code == 401
    rotate = client.post('/api/auth/recovery-key', json={'password':'a-strong-password'})
    assert rotate.status_code == 200
    assert rotate.json()['recovery_key'] != first['recovery_key']
    client.post('/api/auth/logout')
    assert register(client,'09351234567').status_code == 201
    client.post('/api/auth/logout')
    assert client.post('/api/auth/recovery-key', json={'password':'a-strong-password'}).status_code == 401
    p = {'phone':'09351234567','recovery_key':rotate.json()['recovery_key'],'new_password':'new-safe-password'}
    assert client.post('/api/auth/recover', json=p).status_code == 401
    p['phone']='09121234567'
    p['recovery_key']=first['recovery_key']
    assert client.post('/api/auth/recover', json=p).status_code == 401
    p['recovery_key']=rotate.json()['recovery_key']
    assert client.post('/api/auth/recover', json=p).status_code == 200

def test_recovery_attempts_are_limited_without_disclosing_account(client):
    p = {'phone':'09121234567','recovery_key':'a-nonexistent-recovery-key','new_password':'new-safe-password'}
    for _ in range(5):
        assert client.post('/api/auth/recover',json=p).status_code == 401
    assert client.post('/api/auth/recover',json=p).status_code == 429

def test_installment_requires_identity_and_consent_and_uses_server_amount(client):
    register(client)
    tour=next(t for t in client.get('/api/tours').json() if t['installment'])
    p={'tour_id':tour['id'],'travelers':1,'date':'1406/01/05','payment_plan':'installment'}
    assert client.post('/api/bookings',json=p).status_code==422
    p.update(national_id='0084575948',installment_consent=True)
    # Find a checksum-valid example without using a real person's identity.
    base='123456789'
    total=sum(int(n)*(10-i) for i,n in enumerate(base)); rem=total%11
    p['national_id']=base+str(rem if rem<2 else 11-rem)
    r=client.post('/api/bookings',json=p)
    assert r.status_code==201
    plan=r.json()['installment']
    assert plan['upfront']+plan['remaining']==tour['price']
    assert plan['upfront']==(tour['price']+1)//2
    assert plan['due_date'] is None
    row=client.get('/api/bookings').json()[0]
    assert 'national_id' not in row and row['installment']['remaining']==plan['remaining']

def test_two_stage_recovery_ticket_is_single_use(client):
    key=register(client).json()['recovery_key']
    p={'phone':'09121234567','recovery_key':key}
    assert client.post('/api/auth/recovery/verify',json={**p,'recovery_key':'wrong-key-123456789'}).status_code==401
    verified=client.post('/api/auth/recovery/verify',json=p)
    assert verified.status_code==200
    token=verified.json()['reset_token']
    reset={'reset_token':token,'new_password':'new-secure-password'}
    assert client.post('/api/auth/recovery/reset',json=reset).status_code==200
    assert client.post('/api/auth/recovery/reset',json=reset).status_code==401
    assert client.post('/api/auth/recovery/verify',json=p).status_code==401

def test_sms_recovery_delivery_verify_reset(client, monkeypatch):
    from backend import sms
    register(client)
    assert client.post('/api/auth/recovery/sms/request',json={'phone':'09121234567'}).status_code==503
    sent=[]
    monkeypatch.setattr(sms,'configured',lambda:True)
    monkeypatch.setattr(sms,'send_reset_code',lambda phone,code:sent.append((phone,code)))
    assert client.post('/api/auth/recovery/sms/request',json={'phone':'09121234567'}).status_code==200
    assert len(sent[0][1])==6
    assert client.post('/api/auth/recovery/sms/verify',json={'phone':'09121234567','code':'xxxxxx'}).status_code==401
    verified=client.post('/api/auth/recovery/sms/verify',json={'phone':'09121234567','code':sent[0][1]})
    assert verified.status_code==200
    assert client.post('/api/auth/recovery/sms/verify',json={'phone':'09121234567','code':sent[0][1]}).status_code==401
    assert client.post('/api/auth/recovery/reset',json={'reset_token':verified.json()['reset_token'],'new_password':'new-password-123'}).status_code==200
    assert client.post('/api/auth/login',json={'phone':'09121234567','password':'new-password-123'}).status_code==200


def test_manual_booking_without_password(client):
    tour=client.get('/api/tours').json()[0]
    r=client.post('/api/manual-bookings',json={'first_name':'علی','last_name':'رضایی','phone':'09121234567','tour_id':tour['id'],'travelers':2})
    assert r.status_code==201
    assert r.json()['amount']==2*tour['price']
    assert r.json()['status']=='awaiting_manual_review'
    assert len(r.json()['tehran_time'])==16
