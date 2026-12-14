from io import StringIO
from tempfile import TemporaryDirectory
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.core.management import call_command
from django.test import override_settings
from rest_framework.test import APITestCase
from django.core.files.uploadedfile import SimpleUploadedFile

from .models import PurchaseRequest, UserProfile, VendorQuote, WorkflowEvent

User = get_user_model()


class ProcurementWorkflowTests(APITestCase):
    base_url = "/api/procurement"

    def setUp(self):
        self.user = User.objects.create_user(username="workflow-user", password="StrongTestPassword_2026!")
        UserProfile.objects.create(user=self.user, role=UserProfile.ROLE_REQUESTER)
        self.client.force_authenticate(user=self.user)

    def create_request(self):
        response = self.client.post(
            f"{self.base_url}/requests/",
            {
                "actor_role": "requestor",
                "actor_name": "Avery Morgan",
                "title": "Network switches",
                "description": "Replace end-of-life switches in the main office.",
                "department": "Information Technology",
                "category": "Networking",
                "quantity": 2,
                "estimated_amount": "1200.00",
                "priority": "high",
            },
            format="json",
        )
        self.assertEqual(response.status_code, 201)
        return response.data

    def action(self, request_id, role, name, action, **values):
        return self.client.post(
            f"{self.base_url}/requests/{request_id}/actions/",
            {
                "actor_role": role,
                "actor_name": name,
                "action": action,
                **values,
            },
            format="json",
        )

    def test_request_requires_hod_approval_and_rejects_non_local_origins(self):
        response = self.client.get(
            f"{self.base_url}/requests/",
            HTTP_ORIGIN="https://external.example",
        )
        self.assertEqual(response.status_code, 403)

        purchase_request = self.create_request()
        response = self.action(
            purchase_request["id"], "requestor", "Avery Morgan", "approve_hod"
        )
        self.assertEqual(response.status_code, 403)

        response = self.action(
            purchase_request["id"], "hod", "Jordan Lee", "approve_hod"
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["stage"], "procurement_review")

    def test_quote_evaluations_purchase_order_receipt_and_invoice_complete_workflow(self):
        purchase_request = self.create_request()
        request_id = purchase_request["id"]

        self.assertEqual(
            self.action(request_id, "hod", "Jordan Lee", "approve_hod").status_code,
            200,
        )
        self.assertEqual(
            self.action(request_id, "procurement", "Taylor Reed", "review_procurement").status_code,
            200,
        )
        self.assertEqual(
            self.action(
                request_id,
                "procurement",
                "Taylor Reed",
                "assign_officer",
                officer_name="Casey Patel",
            ).status_code,
            200,
        )

        with TemporaryDirectory() as media_root:
            with override_settings(MEDIA_ROOT=media_root):
                quote_response = self.client.post(
                    f"{self.base_url}/requests/{request_id}/quotes/",
                    {
                        "actor_role": "officer",
                        "actor_name": "Casey Patel",
                        "vendor_name": "Northstar Supply",
                        "quote_number": "NS-2026-44",
                        "amount": "1100.00",
                        "delivery_days": 14,
                        "document": SimpleUploadedFile(
                            "northstar.pdf", b"private quotation", content_type="application/pdf"
                        ),
                    },
                    format="multipart",
                )
                self.assertEqual(quote_response.status_code, 201)
                quote_id = quote_response.data["quotes"][0]["id"]

        response = self.action(
            request_id,
            "requestor",
            "Avery Morgan",
            "evaluate_technical",
            quote_id=quote_id,
            technical_score=92,
            note="Meets the required network specifications.",
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["stage"], "commercial_evaluation")

        response = self.action(
            request_id,
            "accountant",
            "Sam Rivera",
            "evaluate_commercial",
            quote_id=quote_id,
            note="Price and delivery terms verified.",
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["stage"], "quote_comparison")
        self.assertEqual(
            response.data["stage_label"],
            "COT comparison statement / vendor selection",
        )

        transitions = [
            ("procurement", "Taylor Reed", "select_vendor", {"quote_id": quote_id}),
            ("procurement", "Taylor Reed", "approve_procurement", {}),
            ("hod", "Jordan Lee", "approve_vendor", {}),
            ("procurement", "Taylor Reed", "create_purchase_order", {}),
            ("stores", "Morgan Chen", "receive_goods", {"quantity_received": 2}),
        ]
        for role, name, action, values in transitions:
            response = self.action(request_id, role, name, action, **values)
            self.assertEqual(response.status_code, 200, response.data)

        inventory_response = self.client.get(f"{self.base_url}/inventory/")
        self.assertEqual(inventory_response.status_code, 200)
        self.assertEqual(inventory_response.data["results"][0]["quantity"], 2)

        response = self.action(
            request_id,
            "accountant",
            "Sam Rivera",
            "record_invoice",
            invoice_number="INV-1008",
            invoice_amount="1100.00",
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["stage"], "complete")
        self.assertEqual(response.data["purchase_order_number"], f"PO-{response.data['created_at'][:4]}-{request_id:05d}")

    def test_customer_interest_is_persisted_listed_and_updated(self):
        response = self.client.post(
            f"{self.base_url}/customers/",
            {
                "customer_name": "Riley Chen",
                "company": "Northwind Studio",
                "email": "riley@example.test",
                "product_name": "Wireless access point",
                "quantity": 3,
                "message": "Please send pricing and availability.",
            },
            format="json",
        )
        self.assertEqual(response.status_code, 201)
        customer_id = response.data["id"]
        self.assertEqual(response.data["status"], "new")

        listing = self.client.get(f"{self.base_url}/customers/")
        self.assertEqual(listing.status_code, 200)
        self.assertEqual(len(listing.data["results"]), 1)
        self.assertEqual(listing.data["results"][0]["product_name"], "Wireless access point")

        updated = self.client.patch(
            f"{self.base_url}/customers/{customer_id}/",
            {"status": "contacted"},
            format="json",
        )
        self.assertEqual(updated.status_code, 200)
        self.assertEqual(updated.data["status"], "contacted")

    def test_customer_interest_requires_a_contact_method(self):
        response = self.client.post(
            f"{self.base_url}/customers/",
            {
                "customer_name": "Jordan Park",
                "product_name": "Office chair",
                "quantity": 1,
            },
            format="json",
        )
        self.assertEqual(response.status_code, 400)
        self.assertIn("contact", response.data)

    def test_employee_master_creates_lists_and_deactivates_employees(self):
        response = self.client.post(
            f"{self.base_url}/employees/",
            {
                "employee_id": "EMP-1042",
                "full_name": "Casey Patel",
                "department": "Procurement",
                "designation": "Procurement Officer",
                "email": "casey@example.test",
                "phone": "555-0104",
            },
            format="json",
        )
        self.assertEqual(response.status_code, 201)
        employee_id = response.data["id"]
        self.assertTrue(response.data["is_active"])

        listing = self.client.get(f"{self.base_url}/employees/")
        self.assertEqual(listing.status_code, 200)
        self.assertEqual(listing.data["results"][0]["employee_id"], "EMP-1042")

        updated = self.client.patch(
            f"{self.base_url}/employees/{employee_id}/",
            {"is_active": False},
            format="json",
        )
        self.assertEqual(updated.status_code, 200)
        self.assertFalse(updated.data["is_active"])

    def test_employee_master_rejects_duplicate_employee_ids(self):
        payload = {
            "employee_id": "EMP-1042",
            "full_name": "Casey Patel",
            "department": "Procurement",
            "designation": "Procurement Officer",
        }
        first = self.client.post(f"{self.base_url}/employees/", payload, format="json")
        duplicate = self.client.post(f"{self.base_url}/employees/", payload, format="json")
        self.assertEqual(first.status_code, 201)
        self.assertEqual(duplicate.status_code, 409)

    def test_vendor_master_creates_lists_and_deactivates_vendors(self):
        response = self.client.post(
            f"{self.base_url}/vendors/",
            {
                "vendor_code": "VEN-204",
                "vendor_name": "Northwind Supply",
                "contact_person": "Taylor Green",
                "email": "taylor@northwind.example.test",
                "phone": "555-0204",
                "address": "44 Market Road",
                "tax_id": "TAX-DEMO-204",
            },
            format="json",
        )
        self.assertEqual(response.status_code, 201)
        vendor_id = response.data["id"]
        self.assertTrue(response.data["is_active"])
        self.assertEqual(response.data["tax_id"], "TAX-DEMO-204")

        listing = self.client.get(f"{self.base_url}/vendors/")
        self.assertEqual(listing.status_code, 200)
        self.assertEqual(listing.data["results"][0]["vendor_code"], "VEN-204")

        updated = self.client.patch(
            f"{self.base_url}/vendors/{vendor_id}/",
            {"is_active": False},
            format="json",
        )
        self.assertEqual(updated.status_code, 200)
        self.assertFalse(updated.data["is_active"])

    def test_vendor_master_rejects_duplicate_codes_and_invalid_email(self):
        payload = {
            "vendor_code": "VEN-204",
            "vendor_name": "Northwind Supply",
        }
        first = self.client.post(f"{self.base_url}/vendors/", payload, format="json")
        duplicate = self.client.post(f"{self.base_url}/vendors/", payload, format="json")
        invalid_email = self.client.post(
            f"{self.base_url}/vendors/",
            {**payload, "vendor_code": "VEN-205", "email": "not-an-email"},
            format="json",
        )
        missing_name = self.client.post(
            f"{self.base_url}/vendors/",
            {"vendor_code": "VEN-206", "vendor_name": None},
            format="json",
        )
        self.assertEqual(first.status_code, 201)
        self.assertEqual(duplicate.status_code, 409)
        self.assertEqual(invalid_email.status_code, 400)
        self.assertIn("email", invalid_email.data)
        self.assertEqual(missing_name.status_code, 400)
        self.assertIn("vendor_name", missing_name.data)

    def test_demo_seed_populates_consistent_dashboard_counts_without_duplicates(self):
        call_command("seed_demo_procurement", stdout=StringIO())
        call_command("seed_demo_procurement", stdout=StringIO())

        requests = list(PurchaseRequest.objects.all())
        self.assertEqual(len(requests), 16)
        self.assertTrue(all(request.title.startswith("DEMO - ") for request in requests))
        self.assertEqual(
            sum(request.stage not in {"complete", "rejected"} for request in requests),
            13,
        )
        self.assertEqual(
            sum(request.stage in {"rfq", "technical_evaluation"} for request in requests),
            3,
        )
        self.assertEqual(
            sum(
                request.stage
                in {
                    "rfq",
                    "technical_evaluation",
                    "commercial_evaluation",
                    "quote_comparison",
                }
                for request in requests
            ),
            5,
        )
        self.assertEqual(VendorQuote.objects.count(), 13)
        self.assertEqual(WorkflowEvent.objects.count(), 16)


class AuthenticationAccessTests(APITestCase):
    def setUp(self):
        self.requester = User.objects.create_user(
            username="regular-user", password="StrongTestPassword_2026!"
        )
        UserProfile.objects.create(user=self.requester, role=UserProfile.ROLE_REQUESTER)
        self.admin_password = "StrongTestPassword_2026!"
        self.admin = User.objects.create_user(
            username="admin-user", password=self.admin_password
        )
        UserProfile.objects.create(user=self.admin, role=UserProfile.ROLE_ADMIN)

    def test_login_returns_access_and_refresh_tokens(self):
        response = self.client.post(
            "/api/auth/token/",
            {"username": self.admin.username, "password": self.admin_password},
            format="json",
        )
        self.assertEqual(response.status_code, 200)
        self.assertIn("access", response.data)
        self.assertIn("refresh", response.data)
        self.assertEqual(response.data["user"]["role"], UserProfile.ROLE_ADMIN)

    def test_login_rejects_invalid_password(self):
        response = self.client.post(
            "/api/auth/token/",
            {"username": self.admin.username, "password": "wrong-password"},
            format="json",
        )
        self.assertEqual(response.status_code, 401)

    def test_procurement_requires_authentication(self):
        response = self.client.get("/api/procurement/requests/")
        self.assertEqual(response.status_code, 401)

    def test_registration_is_restricted_to_admin_roles(self):
        payload = {
            "username": "new-user",
            "email": "new-user@example.test",
            "password": "AnotherStrongPassword_2026!",
        }
        response = self.client.post("/api/auth/register/", payload, format="json")
        self.assertEqual(response.status_code, 401)

        self.client.force_authenticate(user=self.requester)
        response = self.client.post("/api/auth/register/", payload, format="json")
        self.assertEqual(response.status_code, 403)

        self.client.force_authenticate(user=self.admin)
        response = self.client.post("/api/auth/register/", payload, format="json")
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.data["username"], "new-user")


class AdminBootstrapTests(APITestCase):
    setup_url = "/api/auth/bootstrap-admin/"
    setup_token = "test-only-bootstrap-token"
    payload = {
        "username": "first-admin",
        "email": "first-admin@example.test",
        "password": "StrongBootstrapPassword_2026!",
    }

    @patch.dict("os.environ", {"INITIAL_ADMIN_SETUP_TOKEN": ""})
    def test_bootstrap_is_disabled_without_server_secret(self):
        response = self.client.get(self.setup_url)
        self.assertEqual(response.status_code, 200)
        self.assertFalse(response.data["enabled"])

        response = self.client.post(self.setup_url, self.payload, format="json")
        self.assertEqual(response.status_code, 404)

    @patch.dict("os.environ", {"INITIAL_ADMIN_SETUP_TOKEN": setup_token})
    def test_bootstrap_requires_secret_and_creates_only_the_first_admin(self):
        response = self.client.post(self.setup_url, self.payload, format="json")
        self.assertEqual(response.status_code, 403)

        response = self.client.post(
            self.setup_url,
            self.payload,
            format="json",
            HTTP_X_ADMIN_SETUP_TOKEN=self.setup_token,
        )
        self.assertEqual(response.status_code, 201)
        user = User.objects.get(username=self.payload["username"])
        self.assertEqual(user.profile.role, UserProfile.ROLE_ADMIN)
        self.assertTrue(user.check_password(self.payload["password"]))

        status_response = self.client.get(self.setup_url)
        self.assertFalse(status_response.data["enabled"])

        response = self.client.post(
            self.setup_url,
            {**self.payload, "username": "second-admin"},
            format="json",
            HTTP_X_ADMIN_SETUP_TOKEN=self.setup_token,
        )
        self.assertEqual(response.status_code, 409)
