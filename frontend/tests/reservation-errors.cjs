const assert = require("node:assert/strict");
const { chromium } = require("playwright");

(async () => {
  const origin = process.env.E2E_ORIGIN || "http://127.0.0.1:3100";
  const card = process.env.E2E_CARD;
  assert.match(card || "", /^\d{16}$/);
  const browser = await chromium.launch({ executablePath: process.env.E2E_CHROMIUM });
  try {
    const context = await browser.newContext({ permissions: ["clipboard-read", "clipboard-write"] });
    const page = await context.newPage();
    const cases = [
      [400, {passengers: [{birth_date: ["Date has wrong format."]}]}, "تاریخ تولد"],
      [400, {contact_phone: ["This field is required."]}, "این فیلد را تکمیل کنید."],
      [400, {passengers: ["ظرفیت این تور تکمیل شده است."]}, "ظرفیت این تور تکمیل شده است."],
      [400, {unexpected: {trace: "RuntimeError"}}, "لطفاً اطلاعات رزرو را بررسی کنید."],
      [404, {}, "این تور برای رزرو در دسترس نیست."],
      [429, {}, "تعداد درخواست‌ها به سقف مجاز رسیده است."],
      [401, {}, "لطفاً دوباره وارد حساب کاربری شوید."],
      [403, {}, "امکان ثبت رزرو با دسترسی فعلی وجود ندارد."],
      [500, {detail: "RuntimeError"}, "ثبت درخواست در حال حاضر ممکن نیست."],
      [0, {}, "ارتباط با سرور برقرار نشد."],
    ];
    let response;
    const requests = [];
    await page.route("**/api/v1/auth/me/", (route) => route.fulfill({json: {phone_number: "09120000011"}}));
    await page.route("**/api/v1/auth/csrf/", (route) => route.fulfill({json: {csrfToken: "test"}}));
    await page.route("**/api/v1/auth/refresh/", (route) => route.fulfill({status: 401}));
    await page.route("**/api/v1/payments/bank-info/", (route) =>
      route.fulfill({json: {card_number: card, bank_name: "آزمون", account_holder: "آزمون"}}));
    await page.route("**/api/v1/reservations/", async (route) => {
      requests.push(route.request().postDataJSON());
      if (response[0] === 0) return route.abort();
      if (response[0] === 201) await new Promise((resolve) => setTimeout(resolve, 500));
      await route.fulfill({status: response[0], json: response[1]});
    });
    await page.goto(origin + "/tours/yazd-slow");
    const panel = page.locator("#booking");
    const submit = panel.getByRole("button", {name: "تأیید و ادامه به پرداخت"});
    const name = panel.locator('input[name="first_name-0"]');
    await submit.click();
    await panel.getByRole("alert").getByText(/این فیلد را تکمیل کنید/).waitFor();
    assert.equal(requests.length, 0);
    await name.fill("مینا");
    await panel.locator('input[name="last_name-0"]').fill("آزمون");
    await panel.locator('input[name="national_id-0"]').fill("0123456789");
    await panel.locator('input[name="birth_date-0"]').fill("1990-05-15");
    await panel.getByRole("checkbox").check();
    for (const scenario of cases) {
      response = scenario;
      await submit.click();
      await panel.getByRole("alert").getByText(scenario[2], {exact: false}).waitFor();
      assert.equal(await name.inputValue(), "مینا");
      assert.equal(await panel.getByText("RuntimeError").count(), 0);
    }
    response = [201, {reservation_code: "JT-TEST", tour_title: "تور آزمایشی", total_price: 120000, reservation_status: "PENDING_PAYMENT"}];
    await panel.locator("form").evaluate((form) => { form.requestSubmit(); form.requestSubmit(); });
    await panel.getByRole("button", {name: "در حال ثبت…"}).waitFor();
    assert.equal(await panel.getByRole("button", {name: "در حال ثبت…"}).isDisabled(), true);
    await panel.getByText("JT-TEST").waitFor();
    await panel.getByText("تور آزمایشی", {exact: true}).waitFor();
    await panel.getByText("کاربر گرامی، لطفاً مبلغ تور را به شماره کارت بالا واریز فرمایید. پس از انجام پرداخت و تأیید آن، رزرو تور شما نهایی خواهد شد. از اعتماد و همراهی شما سپاسگزاریم.", {exact: true}).waitFor();
    assert.equal(requests.length, cases.length + 1);
    assert.equal(new Set(requests.map((body) => body.request_id)).size, 1);
    await panel.getByRole("button", {name: "کپی شماره کارت"}).click();
    await panel.getByText("شماره کارت کپی شد.").waitFor();
    assert.equal(await page.evaluate(() => navigator.clipboard.readText()), card);
    console.log("Passed browser validation, all ten API/network scenarios, retry/double-submit, payment message, and card copy.");
  } finally {
    await browser.close();
  }
})().catch((error) => { console.error(error); process.exitCode = 1; });
