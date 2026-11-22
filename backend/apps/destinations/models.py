from django.db import models

class Destination(models.Model):
    name = models.CharField(max_length=150)
    slug = models.SlugField(unique=True, allow_unicode=True)
    description = models.TextField(blank=True)
    image = models.ImageField(upload_to="destinations/", blank=True)
    is_active = models.BooleanField(default=True)
    catalog_fields = models.JSONField(default=dict, blank=True)

    def __str__(self):
        return self.name
