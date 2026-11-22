from django.db import migrations

QUESTIONS = [
    ("چطور در یک تور ثبت‌نام کنم؟", "حساب کاربری بسازید، تور و تعداد مسافران را انتخاب کنید و مشخصات را ثبت کنید. پس از کارت‌به‌کارت، رسید را بارگذاری کنید. رزرو پس از تأیید مدیر قطعی می‌شود."),
    ("شرایط سفر اقساطی چطور است؟", "برای بررسی پرداخت مرحله‌ای در سفرهای منتخب با پشتیبانی تماس بگیرید. مبلغ پیش‌پرداخت، تعداد اقساط و شرایط ضمانت پیش از عقد قرارداد با شما هماهنگ می‌شود."),
    ("می‌تونم یک تور اختصاصی پیشنهاد بدم؟", "بله. در بخش پیشنهاد سفر، مقصد، تاریخ و تعداد نفرات را ثبت کنید. با رسیدن درخواست‌های یک مقصد و تاریخ به حدنصاب ۱۵ یا ۲۰ نفر، امکان برگزاری بررسی می‌شود."),
    ("تور پیاده‌روی رایگان شامل چه چیزهایی است؟", "همراهی راهنما و هماهنگی گروه رایگان است. هزینه رفت‌وآمد، خوراک و وسایل شخصی با مسافر است. جزئیات هر برنامه را در صفحه همان سفر بخوانید."),
]

def seed(apps, schema_editor):
    faq = apps.get_model("content", "FAQ")
    for order, (question, answer) in enumerate(QUESTIONS):
        faq.objects.create(question=question, answer=answer, ordering=order)

class Migration(migrations.Migration):
    dependencies = [("content", "0001_initial")]
    operations = [migrations.RunPython(seed, migrations.RunPython.noop)]
