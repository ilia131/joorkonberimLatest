from django.db import models

class Tour(models.Model):
    title = models.CharField(max_length=200)
    slug = models.SlugField(unique=True, allow_unicode=True)
    description = models.TextField(blank=True)
    short_description = models.TextField(blank=True)
    main_image = models.ImageField(upload_to="tours/", blank=True)
    category = models.ForeignKey("categories.TourCategory", on_delete=models.PROTECT)
    extra_categories = models.ManyToManyField("categories.TourCategory", blank=True, related_name="additional_tours")
    destination = models.ForeignKey("destinations.Destination", on_delete=models.PROTECT)
    origin = models.CharField(max_length=150, blank=True)
    start_date = models.DateField(db_index=True)
    end_date = models.DateField()
    departure_time = models.TimeField(null=True, blank=True)
    return_time = models.TimeField(null=True, blank=True)
    original_price = models.PositiveBigIntegerField()
    discounted_price = models.PositiveBigIntegerField(null=True, blank=True)
    capacity = models.PositiveIntegerField()
    available_capacity = models.PositiveIntegerField(editable=False)
    tour_type = models.CharField(max_length=100, blank=True)
    included_services = models.JSONField(default=list, blank=True)
    excluded_services = models.JSONField(default=list, blank=True)
    facilities = models.JSONField(default=list, blank=True)
    rules = models.TextField(blank=True)
    cancellation_policy = models.TextField(blank=True)
    is_featured = models.BooleanField(default=False)
    is_published = models.BooleanField(default=False, db_index=True)
    catalog_fields = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = [
            models.CheckConstraint(condition=models.Q(available_capacity__lte=models.F("capacity")), name="tour_available_within_capacity"),
            models.CheckConstraint(condition=models.Q(end_date__gte=models.F("start_date")), name="tour_date_order"),
            models.CheckConstraint(condition=models.Q(discounted_price__lte=models.F("original_price")) | models.Q(discounted_price__isnull=True), name="tour_discount_within_price"),
        ]

    @property
    def price(self):
        return self.discounted_price if self.discounted_price is not None else self.original_price

    def __str__(self):
        return self.title

class TourImage(models.Model):
    tour = models.ForeignKey(Tour, on_delete=models.CASCADE, related_name="images")
    image = models.ImageField(upload_to="tours/")
    alt_text = models.CharField(max_length=200, blank=True)
    ordering = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ("ordering", "pk")
