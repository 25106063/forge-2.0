import os
import sys
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BASE_DIR))
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")

import django

django.setup()

from django.contrib.auth import get_user_model
from api.models import Department, InventoryItem, PurchaseRequest, UserProfile, Vendor

User = get_user_model()

SEED_USERS = [
    ("admin", "admin@forge.local", UserProfile.ROLE_ADMIN, "SEED_ADMIN_PASSWORD", "Operations"),
    ("vikraman", "vikraman@forge.local", UserProfile.ROLE_ADMIN, "SEED_ADMIN_PASSWORD", "Operations"),
    ("admin_lite", "admin_lite@forge.local", UserProfile.ROLE_ADMIN_LITE, "SEED_ADMIN_LITE_PASSWORD", "Operations"),
    ("requester", "requester@forge.local", UserProfile.ROLE_REQUESTER, "SEED_REQUESTER_PASSWORD", "Engineering"),
    ("hod", "hod@forge.local", UserProfile.ROLE_HOD, "SEED_HOD_PASSWORD", "Engineering"),
    ("prochead", "prochead@forge.local", UserProfile.ROLE_PROCHEAD, "SEED_PROCHEAD_PASSWORD", "Procurement"),
    ("procofficer", "procofficer@forge.local", UserProfile.ROLE_PROCOFFICER, "SEED_PROCOFFICER_PASSWORD", "Procurement"),
    ("accountant", "accountant@forge.local", UserProfile.ROLE_ACCOUNTANT, "SEED_ACCOUNTANT_PASSWORD", "Finance"),
    ("store", "store@forge.local", UserProfile.ROLE_STORE, "SEED_STORE_PASSWORD", "Warehouse"),
]


def run():
    default_pw = os.environ.get("SEED_DEFAULT_PASSWORD", "ForgeSeed123!")
    for username, email, role, env_key, dept in SEED_USERS:
        password = os.environ.get(env_key, default_pw)
        user, created = User.objects.get_or_create(username=username, defaults={"email": email})
        if created:
            user.set_password(password)
            user.save()
        UserProfile.objects.update_or_create(
            user=user, defaults={"role": role, "department": dept}
        )
        print(f"{'Created' if created else 'Updated'} user: {username} ({role})")

    for code, name in [("ENG", "Engineering"), ("OPS", "Operations"), ("FIN", "Finance"), ("PROC", "Procurement")]:
        Department.objects.get_or_create(code=code, defaults={"name": name})

    for vcode, vname in [("VND-001", "Apex Industrial Supplies"), ("VND-002", "Vertex Tech Hardware")]:
        Vendor.objects.get_or_create(vendor_code=vcode, defaults={"vendor_name": vname})

    for name, qty in [("Safety Helmet", 10), ("Developer Laptop", 5)]:
        InventoryItem.objects.get_or_create(name=name, defaults={"quantity": qty})

    sample_prs = [
        ("REQ-1001", "Safety Helmet", "PPE for site team", "Engineering", "Safety", 15, 4500, "hod_approval"),
        ("REQ-1002", "Developer Laptop", "Workstation upgrade", "Engineering", "IT", 3, 180000, "procurement_review"),
        ("REQ-1003", "Industrial Printer", "Warehouse label printer", "Operations", "Equipment", 1, 25000, "purchase_order"),
    ]
    for req_no, title, desc, dept, cat, qty, amount, stage in sample_prs:
        PurchaseRequest.objects.get_or_create(
            request_number=req_no,
            defaults={
                "title": title,
                "description": desc,
                "department": dept,
                "category": cat,
                "quantity": qty,
                "estimated_amount": amount,
                "stage": stage,
            },
        )
    print("Seed completed successfully.")


if __name__ == "__main__":
    run()
