from unittest.mock import patch

from django.core import mail
from django.core.cache import cache
from django.test import override_settings
from rest_framework import status
from rest_framework.test import APITestCase

from .models import Enquiry


class EnquiryCreateTests(APITestCase):
    url = "/api/enquiries/"
    payload = {
        "name": "Casey Example",
        "email": "casey@example.com",
        "project_type": "website",
        "message": "We would like to build a thoughtful product website.",
    }

    def setUp(self):
        cache.clear()

    @override_settings(
        EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend",
        EMAIL_HOST="smtp.example.com",
        ENQUIRY_TO_EMAIL="studio@example.com",
    )
    def test_saves_enquiry_and_emails_with_visitor_reply_to(self):
        response = self.client.post(self.url, self.payload, format="json")

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertTrue(response.data["notification_sent"])
        self.assertEqual(Enquiry.objects.count(), 1)
        self.assertEqual(mail.outbox[0].to, ["studio@example.com"])
        self.assertEqual(mail.outbox[0].reply_to, ["casey@example.com"])

    @override_settings(
        EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend",
        EMAIL_HOST="smtp.example.com",
        ENQUIRY_TO_EMAIL="studio@example.com",
    )
    @patch("enquiries.views.EmailMessage.send", side_effect=OSError("SMTP unavailable"))
    def test_email_failure_keeps_enquiry_and_logs_error(self, _send):
        with self.assertLogs("enquiries.views", level="ERROR"):
            response = self.client.post(self.url, self.payload, format="json")

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertFalse(response.data["notification_sent"])
        self.assertEqual(Enquiry.objects.count(), 1)

    def test_invalid_enquiry_is_rejected_without_saving(self):
        payload = {**self.payload, "email": "not-an-email"}

        response = self.client.post(self.url, payload, format="json")

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(Enquiry.objects.count(), 0)

    @override_settings(EMAIL_HOST="smtp.example.com", ENQUIRY_TO_EMAIL="studio@example.com")
    @patch("enquiries.views.EmailMessage.send", return_value=1)
    def test_rate_limits_public_submissions(self, _send):
        responses = [
            self.client.post(self.url, self.payload, format="json")
            for _ in range(6)
        ]

        self.assertTrue(all(
            response.status_code == status.HTTP_201_CREATED
            for response in responses[:5]
        ))
        self.assertEqual(responses[5].status_code, status.HTTP_429_TOO_MANY_REQUESTS)

    @override_settings(CORS_ALLOWED_ORIGINS=["http://localhost:3000"])
    def test_next_dev_origin_can_preflight_enquiry_post(self):
        response = self.client.options(
            self.url,
            HTTP_ORIGIN="http://localhost:3000",
            HTTP_ACCESS_CONTROL_REQUEST_METHOD="POST",
        )

        self.assertEqual(response["Access-Control-Allow-Origin"], "http://localhost:3000")
