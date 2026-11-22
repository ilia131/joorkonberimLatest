import json
import sqlite3
from contextlib import closing
from datetime import UTC, datetime
from pathlib import Path

from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from apps.accounts.models import CustomUser, RecoveryKey, normalize_phone
from apps.content.models import Consultation, GroupRequest, LegacyRecord

def private_opener(path, flags):
    import os

    return os.open(path, flags, 0o600)


class Command(BaseCommand):
    help = "Take an SQLite backup, validate it, and import accounts, leads, and historical booking records."

    def add_arguments(self, parser):
        parser.add_argument("source", type=Path)
        parser.add_argument("--backup", type=Path, required=True)
        parser.add_argument("--commit", action="store_true")
        parser.add_argument("--report", type=Path, help="Write reconciliation to an exclusive private file.")

    def handle(self, *args, **options):
        source = options["source"].resolve(strict=True)
        backup = options["backup"].resolve()
        try:
            with backup.open("xb") as file:
                backup.chmod(0o600)
        except FileExistsError as exc:
            raise CommandError("Choose a new backup path. Existing backups are preserved.") from exc
        with closing(sqlite3.connect(source.as_uri() + "?mode=ro", uri=True)) as db:
            with closing(sqlite3.connect(backup)) as copy:
                db.backup(copy)
                if copy.execute("PRAGMA integrity_check").fetchone() != ("ok",):
                    raise CommandError("The snapshot did not pass integrity_check.")
        with closing(sqlite3.connect(backup.as_uri() + "?mode=ro", uri=True)) as db:
            db.row_factory = sqlite3.Row
            with transaction.atomic():
                report = self.import_rows(db)
                report["mode"] = "commit" if options["commit"] else "dry-run"
                if options.get("report"):
                    with open(options["report"], "x", opener=private_opener) as file:
                        json.dump(report, file, ensure_ascii=False, indent=2)
                self.stdout.write(json.dumps(report, ensure_ascii=False))
                if not options["commit"]:
                    transaction.set_rollback(True)
        self.stdout.write("Import committed." if options["commit"] else "Dry run complete. PostgreSQL changes rolled back.")

    def import_rows(self, db):
        tables = {row[0] for row in db.execute("SELECT name FROM sqlite_master WHERE type='table'")}
        if "users" not in tables:
            raise CommandError("Legacy users table missing.")
        migrated = {
            "users", "account_recovery", "bookings", "manual_bookings",
            "installment_requests", "consultations", "group_requests",
        }
        ephemeral = {"sessions", "rate_limits", "sms_challenges", "recovery_tickets"}
        unexpected = tables - migrated - ephemeral - {"sqlite_sequence"}
        if unexpected:
            raise CommandError("Unmapped legacy tables require explicit reconciliation: " + ", ".join(sorted(unexpected)))
        if db.execute("PRAGMA foreign_key_check").fetchone() is not None:
            raise CommandError("The SQLite snapshot contains invalid foreign keys.")
        report = {"source_counts": {}, "verified_counts": {}, "financial_totals": {},
                  "ephemeral_tables": sorted(tables & ephemeral)}
        users = {}
        for row in db.execute("SELECT * FROM users"):
            phone = normalize_phone(row["phone"])
            if not row["password_hash"].startswith("$argon2"):
                raise CommandError(f"Unsupported password format for legacy user {row['id']}.")
            marker = LegacyRecord.objects.filter(source_table="user_map", source_id=row["id"]).first()
            if marker:
                user = CustomUser.objects.get(pk=marker.payload["user_id"])
            else:
                if CustomUser.objects.filter(phone_number=phone).exists():
                    raise CommandError(f"Existing phone conflicts with legacy user {row['id']}.")
                user = CustomUser.objects.create(
                    phone_number=phone, first_name=row["first_name"], last_name=row["last_name"],
                    password=f"argon2{row['password_hash']}",
                )
                LegacyRecord.objects.create(source_table="user_map", source_id=row["id"],
                                            payload={"user_id": user.pk, "age": row["age"]})
            users[row["id"]] = user.pk
        if "account_recovery" in tables:
            for row in db.execute("SELECT * FROM account_recovery"):
                if row["user_id"] in users:
                    RecoveryKey.objects.get_or_create(user_id=users[row["user_id"]], defaults={"digest": row["digest"]})
        for table, key in (("bookings", "id"), ("manual_bookings", "id"), ("installment_requests", "booking_id")):
            if table in tables:
                for row in db.execute(f"SELECT * FROM {table}"):
                    payload = dict(row)
                    if table == "bookings":
                        payload["django_user_id"] = users.get(row["user_id"])
                    LegacyRecord.objects.get_or_create(source_table=table, source_id=row[key], defaults={"payload": payload})
        for table, model in (("consultations", Consultation), ("group_requests", GroupRequest)):
            if table in tables:
                for row in db.execute(f"SELECT * FROM {table}"):
                    payload = dict(row)
                    stamp = datetime.fromtimestamp(payload.pop("created"), UTC)
                    reference = payload.pop("reference")
                    record, created = model.objects.get_or_create(reference=reference, defaults=payload)
                    if created:
                        model.objects.filter(pk=record.pk).update(created_at=stamp)
        for table in sorted(tables & migrated):
            key = {
                "account_recovery": "user_id", "installment_requests": "booking_id",
                "consultations": "reference", "group_requests": "reference",
            }.get(table, "id")
            rows = list(db.execute(f'SELECT * FROM "{table}"'))
            report["source_counts"][table] = len(rows)
            source_total = target_total = 0
            for row in rows:
                if table == "users":
                    stored = CustomUser.objects.filter(pk=users[row[key]]).exists()
                elif table == "account_recovery":
                    stored = RecoveryKey.objects.filter(user_id=users.get(row[key])).exists()
                elif table in ("consultations", "group_requests"):
                    model = Consultation if table == "consultations" else GroupRequest
                    stored = model.objects.filter(reference=row[key]).exists()
                else:
                    archived = LegacyRecord.objects.get(source_table=table, source_id=row[key]).payload
                    stored = all(archived.get(field) == row[field] for field in row.keys())
                    if table == "bookings":
                        stored = stored and archived["django_user_id"] == users.get(row["user_id"]) and archived["django_user_id"] is not None
                    if table == "installment_requests":
                        stored = stored and LegacyRecord.objects.filter(source_table="bookings", source_id=row[key]).exists()
                    if "amount" in row.keys():
                        source_total += row["amount"]
                        target_total += archived["amount"]
                if not stored:
                    raise CommandError(f"Reconciliation failed for table {table}. The import was rolled back.")
            report["verified_counts"][table] = len(rows)
            if table in ("bookings", "manual_bookings"):
                report["financial_totals"][table] = {"source": source_total, "archive": target_total}
        return report
