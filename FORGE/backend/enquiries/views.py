import logging

from django.conf import settings
from django.core.exceptions import ImproperlyConfigured
from django.core.mail import EmailMessage
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from .serializers import EnquirySerializer


logger = logging.getLogger(__name__)


class EnquiryCreateView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "enquiry"

    def post(self, request):
        serializer = EnquirySerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        enquiry = serializer.save()
        notification_sent = False

        try:
            if not settings.EMAIL_HOST or not settings.ENQUIRY_TO_EMAIL:
                raise ImproperlyConfigured(
                    "EMAIL_HOST and ENQUIRY_TO_EMAIL must be configured."
                )

            notification = EmailMessage(
                subject=f"New Forge enquiry: {enquiry.get_project_type_display()}",
                body=(
                    f"Name: {enquiry.name}\n"
                    f"Email: {enquiry.email}\n"
                    f"Project type: {enquiry.get_project_type_display()}\n\n"
                    f"{enquiry.message}"
                ),
                from_email=settings.DEFAULT_FROM_EMAIL,
                to=[settings.ENQUIRY_TO_EMAIL],
                reply_to=[enquiry.email],
            )
            sent_count = notification.send(fail_silently=False)
            if sent_count != 1:
                raise RuntimeError("The email backend did not send the notification.")
            notification_sent = True
        except Exception:
            logger.exception("Could not send notification for enquiry id=%s", enquiry.pk)

        return Response(
            {"id": enquiry.pk, "notification_sent": notification_sent},
            status=201,
        )
