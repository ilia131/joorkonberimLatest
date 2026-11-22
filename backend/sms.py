"""Configured SMS gateway adapter. The gateway accepts {phone, code, purpose}.
No delivery is attempted until URL and token are provided by the operator.
"""
import os
import json
from urllib.request import Request, urlopen

def configured():
    return bool(os.getenv('SMS_GATEWAY_URL') and os.getenv('SMS_GATEWAY_TOKEN'))

def send_reset_code(phone, code):
    url=os.environ['SMS_GATEWAY_URL']
    if not url.startswith('https://'): raise ValueError('HTTPS SMS gateway required')
    req=Request(url,data=json.dumps({'phone':phone,'code':code,'purpose':'password_reset'}).encode(),headers={'Content-Type':'application/json','Authorization':'Bearer '+os.environ['SMS_GATEWAY_TOKEN']},method='POST')
    with urlopen(req,timeout=10) as response:
        if response.status not in (200,201,202,204): raise RuntimeError('SMS delivery rejected')
