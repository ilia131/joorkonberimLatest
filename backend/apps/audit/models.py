from django.db import models

class AuditLog(models.Model):
    actor = models.ForeignKey("accounts.CustomUser", on_delete=models.SET_NULL, null=True)
    action = models.CharField(max_length=60, db_index=True)
    target_type = models.CharField(max_length=50)
    target_id = models.CharField(max_length=50)
    description = models.TextField(blank=True)
    metadata = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
