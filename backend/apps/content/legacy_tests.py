from tempfile import TemporaryDirectory

from django.core.management import call_command
from rest_framework.test import APITestCase

from apps.accounts.models import CustomUser

PASSWORD = "Changing-River_42!"

class LegacyImportTests(APITestCase):
    def test_snapshot_dry_run_then_idempotent_import_with_password(self):
        import sqlite3
        from contextlib import closing
        from pathlib import Path

        from argon2 import PasswordHasher
        from apps.content.models import LegacyRecord

        with TemporaryDirectory() as directory:
            path = Path(directory)
            source = path / "legacy.sqlite3"
            with closing(sqlite3.connect(source)) as db, db:
                db.execute("CREATE TABLE users (id TEXT PRIMARY KEY, first_name TEXT, last_name TEXT, age INTEGER, phone TEXT, password_hash TEXT)")
                db.execute("INSERT INTO users VALUES (?, ?, ?, ?, ?, ?)", (
                    "old-id", "Test", "Traveler", 22, "09120000001", PasswordHasher().hash(PASSWORD),
                ))
                db.execute("CREATE TABLE bookings (id TEXT PRIMARY KEY, user_id TEXT, amount INTEGER)")
                db.execute("INSERT INTO bookings VALUES (?, ?, ?)", ("old-booking", "old-id", 1200))
            report = path / "report.json"
            call_command("import_legacy", source, backup=path / "dry.sqlite3", report=report, commit=False)
            import json

            reconciliation = json.loads(report.read_text())
            self.assertEqual(reconciliation["financial_totals"]["bookings"], {"source": 1200, "archive": 1200})
            self.assertEqual(report.stat().st_mode & 0o777, 0o600)
            self.assertFalse(CustomUser.objects.exists())
            self.assertTrue((path / "dry.sqlite3").is_file())
            for filename in ("first.sqlite3", "second.sqlite3"):
                call_command("import_legacy", source, backup=path / filename, commit=True)
            self.assertEqual(CustomUser.objects.count(), 1)
            self.assertTrue(CustomUser.objects.get().check_password(PASSWORD))
            self.assertEqual(LegacyRecord.objects.get(source_table="bookings").payload["amount"], 1200)

