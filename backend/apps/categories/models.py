from django.db import models

class TourCategory(models.Model):
    title = models.CharField(max_length=150)
    slug = models.SlugField(unique=True, allow_unicode=True)
    description = models.TextField(blank=True)
    image = models.ImageField(upload_to="categories/", blank=True)
    is_active = models.BooleanField(default=True)

    def __str__(self):
        return self.title
