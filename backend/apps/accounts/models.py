from django.db import models

import re
from django.contrib.auth.models import AbstractUser, BaseUserManager
from django.core.exceptions import ValidationError

def normalize_phone(value):
    value = re.sub(r'[\s()-]', '', value.translate(str.maketrans("۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩", "01234567890123456789")))
    if value.startswith(("+98", "0098")):
        value = "0" + value.removeprefix("+98").removeprefix("0098")
    if not re.fullmatch(r"09[0-9]{9}", value):
        raise ValidationError("شماره موبایل معتبر نیست.")
    return value

class UserManager(BaseUserManager):
    def create_user(self, phone_number, password=None, **fields):
        user = self.model(phone_number=normalize_phone(phone_number), **fields)
        user.set_password(password)
        user.save(using=self._db)
        return user

    def create_superuser(self, phone_number, password=None, **fields):
        fields.update(is_staff=True, is_superuser=True)
        return self.create_user(phone_number, password, **fields)

class CustomUser(AbstractUser):
    username = None
    phone_number = models.CharField(max_length=11, unique=True)
    avatar = models.ImageField(upload_to="avatars/", blank=True)
    updated_at = models.DateTimeField(auto_now=True)
    USERNAME_FIELD = "phone_number"
    REQUIRED_FIELDS = []
    objects = UserManager()

    def save(self, *args, **kwargs):
        self.phone_number = normalize_phone(self.phone_number)
        super().save(*args, **kwargs)

class RecoveryKey(models.Model):
    user = models.OneToOneField(CustomUser, on_delete=models.CASCADE)
    digest = models.CharField(max_length=64, editable=False)
