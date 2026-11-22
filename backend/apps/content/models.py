from django.db import models

class Banner(models.Model):
    title = models.CharField(max_length=150)
    image = models.ImageField(upload_to="banners/")
    link = models.CharField(max_length=300, blank=True)
    description = models.TextField(blank=True)
    starts_at = models.DateTimeField(null=True, blank=True)
    ends_at = models.DateTimeField(null=True, blank=True)
    ordering = models.PositiveIntegerField(default=0)
    is_active = models.BooleanField(default=True)

    class Meta:
        constraints = [models.CheckConstraint(
            condition=models.Q(starts_at__isnull=True) | models.Q(ends_at__isnull=True)
            | models.Q(ends_at__gt=models.F("starts_at")), name="banner_publication_window",
        )]

class FAQ(models.Model):
    question = models.CharField(max_length=300)
    answer = models.TextField()
    ordering = models.PositiveIntegerField(default=0)
    is_active = models.BooleanField(default=True)

class Consultation(models.Model):
    reference = models.CharField(max_length=30, unique=True)
    name = models.CharField(max_length=150)
    phone = models.CharField(max_length=11)
    message = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

class GroupRequest(models.Model):
    reference = models.CharField(max_length=30, unique=True)
    name = models.CharField(max_length=150)
    phone = models.CharField(max_length=11)
    message = models.TextField(blank=True)
    destination = models.CharField(max_length=150)
    travelers = models.PositiveIntegerField()
    date = models.CharField(max_length=10)
    threshold = models.PositiveIntegerField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=("phone","destination","date","threshold"), name="unique_group_interest")]

class LegacyRecord(models.Model):
    source_table = models.CharField(max_length=40)
    source_id = models.CharField(max_length=150)
    payload = models.JSONField()

    class Meta:
        constraints = [models.UniqueConstraint(fields=("source_table","source_id"), name="unique_legacy_record")]
