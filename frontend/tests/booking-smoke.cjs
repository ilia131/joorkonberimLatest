const { chromium } = require('playwright');
const assert = require('node:assert/strict');

(async () => {
  const adminPhone = process.env.E2E_STAFF_PHONE;
  const adminPassword = process.env.E2E_STAFF_PASSWORD;
  if (!adminPhone || !adminPassword) throw new Error('Set E2E_STAFF_PHONE and E2E_STAFF_PASSWORD for a test-only superuser.');
  const browser = await chromium.launch({
    executablePath: process.env.E2E_CHROMIUM || undefined, headless: true,
  });
  try {
    const site = process.env.E2E_ORIGIN || 'http://localhost:3000';
    const tour = process.env.E2E_TOUR_SLUG || 'yazd-slow';
    const customer = await browser.newPage();
    customer.on('response', async response => {
      if (response.url().includes('/api/v1/') && response.status() >= 400) {
        console.log(response.status(), new URL(response.url()).pathname);
      }
    });
    if (process.env.E2E_ACTIVE_BANNER) {
      await customer.goto(site + '/');
      const banner = customer.getByRole('img', { name: process.env.E2E_ACTIVE_BANNER, exact: true });
      await banner.waitFor();
      await customer.waitForFunction((name) => [...document.images].some((image) => image.alt === name && image.complete && image.naturalWidth > 0), process.env.E2E_ACTIVE_BANNER);
      const published = await (await customer.request.get(site + '/api/v1/content/banners/')).json();
      assert.ok(!published.some((item) => item.title === process.env.E2E_INACTIVE_BANNER));
    }
    await customer.goto(site + `/account?next=/tours/${tour}%23booking`);
    await customer.locator('input[name=first_name]').fill('مینا');
    await customer.locator('input[name=last_name]').fill('آزمون');
    const phone = '0912' + String(Date.now()).slice(-7);
    await customer.locator('input[name=phone_number]').fill(phone);
    await customer.locator('input[name=password]').fill('Browser-Smoke_45!');
    await customer.locator('input[name=password_confirmation]').fill('Browser-Smoke_45!');
    await customer.locator('input[type=checkbox]').check();
    await customer.getByRole('button', {name:'ساختن حساب کاربری'}).click();
    const acknowledge = customer.getByRole('button', {name:'کلید را ذخیره کردم'});
    await Promise.race([acknowledge.waitFor(), customer.waitForURL(`**/tours/${tour}#booking`)]);
    if (await acknowledge.isVisible()) await acknowledge.click();
    await customer.waitForURL(`**/tours/${tour}#booking`);
    await customer.locator('input[name=first_name-0]').fill('مینا');
    await customer.locator('input[name=last_name-0]').fill('آزمون');
    await customer.locator('input[name=national_id-0]').fill('0123456789');
    await customer.locator('input[name=birth_date-0]').fill('1990-05-15');
    if (process.env.E2E_DISCOUNT_CODE) {
      await customer.locator('input[name=discount_code]').fill(process.env.E2E_DISCOUNT_CODE);
    }
    await customer.locator('#booking input[type=checkbox]').check();
    await customer.getByRole('button', {name:'تأیید و ادامه به پرداخت'}).click();
    const hold = customer.locator('#booking bdi').first();
    await hold.waitFor();
    const code = (await hold.innerText()).trim();
    assert.match(code, /^JT-/);
    if (process.env.E2E_DISCOUNT_CODE) {
      await customer.getByText('مبلغ اصلی', {exact: false}).waitFor();
    }
    await customer.locator('input[name=receipt_image]').setInputFiles({ name:'test-receipt.png', mimeType:'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAADAAAAAwCAIAAADYYG7QAAAASElEQVR4nO3OoQHAIBAAsdL9d3485iSIZIKsmfle8t8OnISKUBEqQkWoCBWhIlSEilARKkJFqAgVoSJUhIpQESpCRagIFaGyAXGwA118GEzeAAAAAElFTkSuQmCC', 'base64') });
    await customer.locator('input[name=tracking_code]').fill('BROWSER-TEST');
    await customer.getByRole('button', {name:'ارسال رسید', exact:true}).click();
    await customer.getByText('رسید شما برای بررسی ارسال شد.', {exact:false}).first().waitFor();

    const operator = await browser.newPage({viewport:{width:1280,height:900}});
    await operator.goto(site + '/account?next=/admin');
    await operator.getByRole('button', {name:'ورود به حساب',exact:true}).click();
    await operator.locator('input[name=phone_number]').fill(adminPhone);
    await operator.locator('input[name=password]').fill(adminPassword);
    await operator.locator('form button[type=submit], form button.button').last().click();
    await operator.waitForURL('**/admin');
    await operator.getByRole('button',{name:'مدیریت پرداخت‌ها',exact:true}).click();
    const row = operator.getByRole('row').filter({hasText:code});
    await row.getByRole('button', {name:'جزئیات'}).click();
    const dialog = operator.getByRole('dialog');
    const response = await operator.request.get(site + await dialog.getByText('باز کردن رسید در اندازه کامل').getAttribute('href'));
    assert.equal(response.status(), 200);
    assert.equal(response.headers()['content-type'], 'image/png');
    await dialog.getByRole('button', {name:'تأیید',exact:true}).click();
    await dialog.getByText('تأییدشده',{exact:true}).waitFor();

    await customer.goto(site + '/account');
    await customer.locator('.booking-record').filter({hasText:code}).getByText('قطعی',{exact:true}).waitFor();
    console.log('Browser passed registration, booking, receipt upload, protected receipt, staff approval, and confirmed customer status.');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exit(1); });
