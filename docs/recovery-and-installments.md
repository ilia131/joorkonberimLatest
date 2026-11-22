# Account recovery and installment requests

The provided Vazir fonts are loaded locally by the root layout. No external font CDN is required.

Recovery has a phone/code verification stage, a five-minute single-use reset ticket, password confirmation (minimum eight characters), session revocation and a return to the login form. The secure recovery key remains an alternative. Only hashes of keys and reset tickets are stored. SMS codes expire after two minutes and allow at most five incorrect attempts; API throttles also apply.

SMS is disabled unless an operator configures SMS_GATEWAY_URL and SMS_GATEWAY_TOKEN. backend/sms.py defines an HTTPS gateway protocol: authenticated POST JSON containing phone, code and purpose. A selected SMS provider may need a provider-specific adapter; do not enter arbitrary provider credentials and assume compatibility. Never expose tokens or codes in frontend settings. No provider account or paid service was created.

Installment requests calculate 50% upfront and the remainder on the server. National ID checksum and explicit consent are required; only the final four digits are retained. This is not identity verification or underwriting. Due date and contractual guarantees are pending explicit agreement. There is no automatic debit, real payment or collection guarantee. Payment gateway remains disabled. Reminder scheduling must be enabled only after due dates, consent and provider configuration have been set.
