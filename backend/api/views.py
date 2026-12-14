from decimal import Decimal, InvalidOperation
from pathlib import Path

from django.core.exceptions import ValidationError as DjangoValidationError
from django.core.validators import validate_email
from django.db import IntegrityError, transaction
from django.http import JsonResponse
from django.utils import timezone
from rest_framework import generics, permissions
from rest_framework.exceptions import APIException, NotFound, PermissionDenied, ValidationError
from rest_framework.permissions import BasePermission
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import (
    CustomerInterest,
    Employee,
    InventoryItem,
    PurchaseRequest,
    UserProfile,
    Vendor,
    VendorQuote,
    WorkflowEvent,
)
from .serializers import RegisterSerializer, UserSerializer


def health(request):
    return JsonResponse({"status": "ok", "service": "Local procurement API"})


class LocalOriginOnly(BasePermission):
    allowed_origins = {
        "http://localhost:3001",
        "http://127.0.0.1:3001",
        "http://localhost:8000",
        "http://127.0.0.1:8000",
    }

    def has_permission(self, request, view):
        from django.conf import settings
        origin = request.headers.get("Origin")
        if not origin:
            return True
        if origin in self.allowed_origins or origin in getattr(settings, "CORS_ALLOWED_ORIGINS", []):
            return True
        return origin.startswith("https://") and origin.endswith(".vercel.app")


class WorkflowConflict(APIException):
    status_code = 409
    default_detail = "This request cannot move from its current stage."
    default_code = "workflow_conflict"


ROLE_CHOICES = {
    "requestor": "Requestor",
    "hod": "Head of department",
    "procurement": "Procurement",
    "officer": "Procurement officer",
    "accountant": "Accountant",
    "stores": "Goods receiving",
}


def require_actor(data):
    role = str(data.get("actor_role", "")).strip()
    name = str(data.get("actor_name", "")).strip()
    if role not in ROLE_CHOICES:
        raise ValidationError({"actor_role": "Choose a valid workflow role."})
    if not name or len(name) > 120:
        raise ValidationError({"actor_name": "Enter a name of up to 120 characters."})
    return role, name


def require_role(actor_role, expected):
    if actor_role != expected:
        raise PermissionDenied(f"This step requires the {ROLE_CHOICES[expected]} role.")


def require_stage(purchase_request, expected):
    if purchase_request.stage != expected:
        raise WorkflowConflict(
            f"This action requires the “{purchase_request.get_stage_display()}” stage."
        )


def positive_integer(value, field, *, allow_zero=False):
    try:
        parsed = Decimal(str(value))
    except (InvalidOperation, TypeError, ValueError):
        raise ValidationError({field: "Enter a whole number."})
    if (
        isinstance(value, bool)
        or not parsed.is_finite()
        or parsed != parsed.to_integral_value()
        or parsed < (0 if allow_zero else 1)
    ):
        qualifier = "zero or greater" if allow_zero else "greater than zero"
        raise ValidationError({field: f"Enter a number {qualifier}."})
    return int(parsed)


def positive_amount(value, field):
    try:
        amount = Decimal(str(value))
    except (InvalidOperation, TypeError, ValueError):
        raise ValidationError({field: "Enter a valid amount."})
    if (
        not amount.is_finite()
        or amount <= 0
        or amount >= Decimal("10000000000")
        or amount.as_tuple().exponent < -2
    ):
        raise ValidationError({field: "Enter a positive amount with up to two decimals."})
    return amount.quantize(Decimal("0.01"))


def add_event(purchase_request, actor_name, actor_role, action, note=""):
    WorkflowEvent.objects.create(
        purchase_request=purchase_request,
        actor_name=actor_name,
        actor_role=actor_role,
        action=action,
        note=str(note).strip()[:1000],
    )


def serialize_quote(quote):
    return {
        "id": quote.id,
        "vendor_name": quote.vendor_name,
        "quote_number": quote.quote_number,
        "amount": str(quote.amount),
        "delivery_days": quote.delivery_days,
        "document_name": Path(quote.document.name).name if quote.document else "",
        "technical_score": quote.technical_score,
        "technical_notes": quote.technical_notes,
        "commercial_notes": quote.commercial_notes,
    }


def serialize_request(purchase_request):
    return {
        "id": purchase_request.id,
        "request_number": purchase_request.request_number,
        "title": purchase_request.title,
        "description": purchase_request.description,
        "department": purchase_request.department,
        "category": purchase_request.category,
        "quantity": purchase_request.quantity,
        "estimated_amount": str(purchase_request.estimated_amount),
        "priority": purchase_request.priority,
        "stage": purchase_request.stage,
        "stage_label": purchase_request.get_stage_display(),
        "requested_by_name": purchase_request.requested_by_name,
        "assigned_officer_name": purchase_request.assigned_officer_name,
        "purchase_order_number": purchase_request.purchase_order_number,
        "invoice_number": purchase_request.invoice_number,
        "invoice_amount": (
            str(purchase_request.invoice_amount) if purchase_request.invoice_amount else None
        ),
        "quantity_received": purchase_request.quantity_received,
        "selected_quote_id": purchase_request.selected_quote_id,
        "selected_vendor": (
            purchase_request.selected_quote.vendor_name if purchase_request.selected_quote else ""
        ),
        "created_at": purchase_request.created_at.isoformat(),
        "updated_at": purchase_request.updated_at.isoformat(),
        "quotes": [serialize_quote(quote) for quote in purchase_request.quotes.all()],
        "events": [
            {
                "actor_name": event.actor_name,
                "actor_role": ROLE_CHOICES.get(event.actor_role, event.actor_role),
                "action": event.action,
                "note": event.note,
                "created_at": event.created_at.isoformat(),
            }
            for event in purchase_request.events.all()
        ],
    }


class LocalProcurementAPIView(APIView):
    permission_classes = [permissions.IsAuthenticated, LocalOriginOnly]


class PurchaseRequestListView(LocalProcurementAPIView):
    def get(self, request):
        requests = PurchaseRequest.objects.select_related("selected_quote").prefetch_related(
            "quotes", "events"
        )
        return Response({"results": [serialize_request(item) for item in requests]})

    def post(self, request):
        actor_role, actor_name = require_actor(request.data)
        require_role(actor_role, "requestor")
        data = request.data
        title = str(data.get("title", "")).strip()
        department = str(data.get("department", "")).strip()
        category = str(data.get("category", "")).strip()
        description = str(data.get("description", "")).strip()
        priority = str(data.get("priority", "normal"))
        for field, value, limit in (
            ("title", title, 160),
            ("department", department, 120),
            ("category", category, 80),
            ("description", description, 5000),
        ):
            if not value or len(value) > limit:
                raise ValidationError({field: f"Enter a value of up to {limit} characters."})
        if priority not in PurchaseRequest.Priority.values:
            raise ValidationError({"priority": "Choose a valid priority."})

        with transaction.atomic():
            purchase_request = PurchaseRequest.objects.create(
                title=title,
                description=description,
                department=department,
                category=category,
                quantity=positive_integer(data.get("quantity"), "quantity"),
                estimated_amount=positive_amount(data.get("estimated_amount"), "estimated_amount"),
                priority=priority,
                requested_by_name=actor_name,
            )
            add_event(purchase_request, actor_name, actor_role, "Request submitted")
        return Response(serialize_request(purchase_request), status=201)


class PurchaseRequestDetailView(LocalProcurementAPIView):
    def get(self, request, request_id):
        try:
            purchase_request = PurchaseRequest.objects.select_related(
                "selected_quote"
            ).prefetch_related("quotes", "events").get(pk=request_id)
        except PurchaseRequest.DoesNotExist:
            raise NotFound("Purchase request not found.")
        return Response(serialize_request(purchase_request))


class VendorQuoteListCreateView(LocalProcurementAPIView):
    def post(self, request, request_id):
        actor_role, actor_name = require_actor(request.data)
        if actor_role not in {"procurement", "officer"}:
            raise PermissionDenied("Only the assigned procurement team can upload vendor quotes.")
        try:
            with transaction.atomic():
                purchase_request = PurchaseRequest.objects.select_for_update().get(pk=request_id)
                require_stage(purchase_request, PurchaseRequest.Stage.RFQ)
                if (
                    actor_role == "officer"
                    and purchase_request.assigned_officer_name.casefold() != actor_name.casefold()
                ):
                    raise PermissionDenied("Only the assigned officer can upload this quote.")

                uploaded_file = request.FILES.get("document")
                if uploaded_file is None:
                    raise ValidationError({"document": "Upload the vendor quotation file."})
                allowed_extensions = {".pdf", ".doc", ".docx", ".xls", ".xlsx", ".csv"}
                extension = Path(uploaded_file.name).suffix.lower()
                if extension not in allowed_extensions:
                    raise ValidationError(
                        {"document": "Upload a PDF, Word, Excel, or CSV quotation."}
                    )
                if uploaded_file.size > 10 * 1024 * 1024:
                    raise ValidationError({"document": "The quotation file must be 10 MB or less."})

                vendor_name = str(request.data.get("vendor_name", "")).strip()
                quote_number = str(request.data.get("quote_number", "")).strip()
                if not vendor_name or len(vendor_name) > 160:
                    raise ValidationError({"vendor_name": "Enter a vendor name."})
                if not quote_number or len(quote_number) > 80:
                    raise ValidationError({"quote_number": "Enter a quote reference."})
                amount = positive_amount(request.data.get("amount"), "amount")
                delivery_days = positive_integer(
                    request.data.get("delivery_days"), "delivery_days", allow_zero=True
                )
                quote = VendorQuote.objects.create(
                    purchase_request=purchase_request,
                    vendor_name=vendor_name,
                    quote_number=quote_number,
                    amount=amount,
                    delivery_days=delivery_days,
                    document=uploaded_file,
                )
                add_event(
                    purchase_request,
                    actor_name,
                    actor_role,
                    "Vendor quotation uploaded",
                    f"{quote.vendor_name} · {quote.quote_number}",
                )
        except IntegrityError:
            return Response(
                {"detail": "That quote reference already exists for this request."}, status=409
            )
        return Response(serialize_request(purchase_request), status=201)


class PurchaseRequestActionView(LocalProcurementAPIView):
    def post(self, request, request_id):
        actor_role, actor_name = require_actor(request.data)
        action = str(request.data.get("action", "")).strip()
        note = str(request.data.get("note", "")).strip()
        if len(note) > 1000:
            raise ValidationError({"note": "Notes must be 1,000 characters or fewer."})

        with transaction.atomic():
            try:
                purchase_request = PurchaseRequest.objects.select_for_update().select_related(
                    "selected_quote"
                ).get(pk=request_id)
            except PurchaseRequest.DoesNotExist:
                raise NotFound("Purchase request not found.")

            if action == "approve_hod":
                require_role(actor_role, "hod")
                require_stage(purchase_request, PurchaseRequest.Stage.HOD_APPROVAL)
                purchase_request.stage = PurchaseRequest.Stage.PROCUREMENT_REVIEW
            elif action == "reject_hod":
                require_role(actor_role, "hod")
                require_stage(purchase_request, PurchaseRequest.Stage.HOD_APPROVAL)
                purchase_request.stage = PurchaseRequest.Stage.REJECTED
            elif action == "review_procurement":
                require_role(actor_role, "procurement")
                require_stage(purchase_request, PurchaseRequest.Stage.PROCUREMENT_REVIEW)
                purchase_request.stage = PurchaseRequest.Stage.OFFICER_ASSIGNMENT
            elif action == "assign_officer":
                require_role(actor_role, "procurement")
                require_stage(purchase_request, PurchaseRequest.Stage.OFFICER_ASSIGNMENT)
                officer_name = str(request.data.get("officer_name", "")).strip()
                if not officer_name or len(officer_name) > 120:
                    raise ValidationError({"officer_name": "Enter the assigned officer's name."})
                purchase_request.assigned_officer_name = officer_name
                purchase_request.stage = PurchaseRequest.Stage.RFQ
            elif action == "evaluate_technical":
                require_role(actor_role, "requestor")
                if actor_name.casefold() != purchase_request.requested_by_name.casefold():
                    raise PermissionDenied("Only the original requestor can evaluate quotations.")
                if purchase_request.stage not in {
                    PurchaseRequest.Stage.RFQ,
                    PurchaseRequest.Stage.TECHNICAL_EVALUATION,
                }:
                    raise WorkflowConflict("Technical evaluation is not the current stage.")
                try:
                    quote = purchase_request.quotes.get(pk=request.data.get("quote_id"))
                except (VendorQuote.DoesNotExist, ValueError, TypeError):
                    raise NotFound("Quotation not found for this request.")
                score = positive_integer(request.data.get("technical_score"), "technical_score", allow_zero=True)
                if score > 100:
                    raise ValidationError({"technical_score": "Score must be between 0 and 100."})
                quote.technical_score = score
                quote.technical_notes = note
                quote.save(update_fields=["technical_score", "technical_notes"])
                purchase_request.stage = (
                    PurchaseRequest.Stage.COMMERCIAL_EVALUATION
                    if purchase_request.quotes.filter(technical_score__isnull=True).count() == 0
                    else PurchaseRequest.Stage.TECHNICAL_EVALUATION
                )
            elif action == "evaluate_commercial":
                require_role(actor_role, "accountant")
                require_stage(purchase_request, PurchaseRequest.Stage.COMMERCIAL_EVALUATION)
                try:
                    quote = purchase_request.quotes.get(pk=request.data.get("quote_id"))
                except (VendorQuote.DoesNotExist, ValueError, TypeError):
                    raise NotFound("Quotation not found for this request.")
                if quote.technical_score is None:
                    raise WorkflowConflict("Every quotation must pass technical evaluation first.")
                if not note:
                    raise ValidationError({"note": "Enter the commercial evaluation."})
                quote.commercial_notes = note
                quote.save(update_fields=["commercial_notes"])
                purchase_request.stage = (
                    PurchaseRequest.Stage.QUOTE_COMPARISON
                    if purchase_request.quotes.filter(commercial_notes="").count() == 0
                    else PurchaseRequest.Stage.COMMERCIAL_EVALUATION
                )
            elif action == "select_vendor":
                require_role(actor_role, "procurement")
                require_stage(purchase_request, PurchaseRequest.Stage.QUOTE_COMPARISON)
                try:
                    quote = purchase_request.quotes.get(pk=request.data.get("quote_id"))
                except (VendorQuote.DoesNotExist, ValueError, TypeError):
                    raise NotFound("Quotation not found for this request.")
                if quote.technical_score is None or not quote.commercial_notes:
                    raise WorkflowConflict("The selected quotation must be fully evaluated.")
                purchase_request.selected_quote = quote
                purchase_request.stage = PurchaseRequest.Stage.PROCUREMENT_APPROVAL
            elif action == "approve_procurement":
                require_role(actor_role, "procurement")
                require_stage(purchase_request, PurchaseRequest.Stage.PROCUREMENT_APPROVAL)
                if purchase_request.selected_quote_id is None:
                    raise WorkflowConflict("Select a vendor before approving the comparison.")
                purchase_request.stage = PurchaseRequest.Stage.HOD_VENDOR_APPROVAL
            elif action == "approve_vendor":
                require_role(actor_role, "hod")
                require_stage(purchase_request, PurchaseRequest.Stage.HOD_VENDOR_APPROVAL)
                purchase_request.stage = PurchaseRequest.Stage.PURCHASE_ORDER
            elif action == "reject_vendor":
                require_role(actor_role, "hod")
                require_stage(purchase_request, PurchaseRequest.Stage.HOD_VENDOR_APPROVAL)
                purchase_request.stage = PurchaseRequest.Stage.REJECTED
            elif action == "create_purchase_order":
                require_role(actor_role, "procurement")
                require_stage(purchase_request, PurchaseRequest.Stage.PURCHASE_ORDER)
                if purchase_request.selected_quote_id is None:
                    raise WorkflowConflict("A vendor must be approved before creating the order.")
                purchase_request.purchase_order_number = (
                    f"PO-{timezone.now().year}-{purchase_request.pk:05d}"
                )
                purchase_request.stage = PurchaseRequest.Stage.GOODS_RECEIVED
            elif action == "receive_goods":
                require_role(actor_role, "stores")
                require_stage(purchase_request, PurchaseRequest.Stage.GOODS_RECEIVED)
                received = positive_integer(request.data.get("quantity_received"), "quantity_received")
                if received > purchase_request.quantity:
                    raise ValidationError(
                        {"quantity_received": "Received quantity cannot exceed the requested quantity."}
                    )
                inventory, _ = InventoryItem.objects.select_for_update().get_or_create(
                    name=purchase_request.title
                )
                inventory.quantity += received
                inventory.save(update_fields=["quantity", "updated_at"])
                purchase_request.quantity_received = received
                purchase_request.stage = PurchaseRequest.Stage.SUPPLIER_INVOICE
            elif action == "record_invoice":
                require_role(actor_role, "accountant")
                require_stage(purchase_request, PurchaseRequest.Stage.SUPPLIER_INVOICE)
                invoice_number = str(request.data.get("invoice_number", "")).strip()
                if not invoice_number or len(invoice_number) > 80:
                    raise ValidationError({"invoice_number": "Enter a supplier invoice number."})
                purchase_request.invoice_number = invoice_number
                purchase_request.invoice_amount = positive_amount(
                    request.data.get("invoice_amount"), "invoice_amount"
                )
                purchase_request.stage = PurchaseRequest.Stage.COMPLETE
            else:
                raise ValidationError({"action": "Choose a valid workflow action."})

            purchase_request.save()
            add_event(
                purchase_request,
                actor_name,
                actor_role,
                action.replace("_", " ").capitalize(),
                note,
            )
            purchase_request = PurchaseRequest.objects.select_related(
                "selected_quote"
            ).prefetch_related("quotes", "events").get(pk=purchase_request.pk)
        return Response(serialize_request(purchase_request))


class InventoryListView(LocalProcurementAPIView):
    def get(self, request):
        return Response(
            {
                "results": [
                    {
                        "id": item.id,
                        "name": item.name,
                        "quantity": item.quantity,
                        "updated_at": item.updated_at.isoformat(),
                    }
                    for item in InventoryItem.objects.all()
                ]
            }
        )


def serialize_employee(employee):
    return {
        "id": employee.id,
        "employee_id": employee.employee_id,
        "full_name": employee.full_name,
        "department": employee.department,
        "designation": employee.designation,
        "email": employee.email,
        "phone": employee.phone,
        "is_active": employee.is_active,
        "created_at": employee.created_at.isoformat(),
        "updated_at": employee.updated_at.isoformat(),
    }


class EmployeeListView(LocalProcurementAPIView):
    def get(self, request):
        return Response({"results": [serialize_employee(item) for item in Employee.objects.all()]})

    def post(self, request):
        data = request.data
        employee_id = str(data.get("employee_id", "")).strip()
        full_name = str(data.get("full_name", "")).strip()
        department = str(data.get("department", "")).strip()
        designation = str(data.get("designation", "")).strip()
        email = str(data.get("email", "")).strip()
        phone = str(data.get("phone", "")).strip()

        for field, value, limit in (
            ("employee_id", employee_id, 32),
            ("full_name", full_name, 160),
            ("department", department, 120),
            ("designation", designation, 120),
            ("email", email, 254),
            ("phone", phone, 40),
        ):
            if not value and field != "email" and field != "phone":
                raise ValidationError({field: "This field is required."})
            if len(value) > limit:
                raise ValidationError({field: f"Enter a value of up to {limit} characters."})
        if email:
            try:
                validate_email(email)
            except DjangoValidationError:
                raise ValidationError({"email": "Enter a valid email address."})

        try:
            with transaction.atomic():
                employee = Employee.objects.create(
                    employee_id=employee_id,
                    full_name=full_name,
                    department=department,
                    designation=designation,
                    email=email,
                    phone=phone,
                )
        except IntegrityError:
            return Response({"detail": "That employee ID already exists."}, status=409)
        return Response(serialize_employee(employee), status=201)


class EmployeeDetailView(LocalProcurementAPIView):
    def patch(self, request, employee_id):
        is_active = request.data.get("is_active")
        if not isinstance(is_active, bool):
            raise ValidationError({"is_active": "Choose an active status."})
        try:
            employee = Employee.objects.get(pk=employee_id)
        except Employee.DoesNotExist:
            raise NotFound("Employee record not found.")
        employee.is_active = is_active
        employee.save(update_fields=["is_active", "updated_at"])
        return Response(serialize_employee(employee))


def serialize_vendor(vendor):
    return {
        "id": vendor.id,
        "vendor_code": vendor.vendor_code,
        "vendor_name": vendor.vendor_name,
        "contact_person": vendor.contact_person,
        "email": vendor.email,
        "phone": vendor.phone,
        "address": vendor.address,
        "tax_id": vendor.tax_id,
        "is_active": vendor.is_active,
        "created_at": vendor.created_at.isoformat(),
        "updated_at": vendor.updated_at.isoformat(),
    }


class VendorListView(LocalProcurementAPIView):
    def get(self, request):
        return Response({"results": [serialize_vendor(item) for item in Vendor.objects.all()]})

    def post(self, request):
        data = request.data

        def text_field(name):
            value = data.get(name, "")
            if value is None:
                return ""
            if not isinstance(value, str):
                raise ValidationError({name: "Enter a text value."})
            return value.strip()

        vendor_code = text_field("vendor_code")
        vendor_name = text_field("vendor_name")
        contact_person = text_field("contact_person")
        email = text_field("email")
        phone = text_field("phone")
        address = text_field("address")
        tax_id = text_field("tax_id")

        for field, value, limit in (
            ("vendor_code", vendor_code, 32),
            ("vendor_name", vendor_name, 160),
            ("contact_person", contact_person, 120),
            ("email", email, 254),
            ("phone", phone, 40),
            ("address", address, 1000),
            ("tax_id", tax_id, 64),
        ):
            if not value and field in {"vendor_code", "vendor_name"}:
                raise ValidationError({field: "This field is required."})
            if len(value) > limit:
                raise ValidationError({field: f"Enter a value of up to {limit} characters."})
        if email:
            try:
                validate_email(email)
            except DjangoValidationError:
                raise ValidationError({"email": "Enter a valid email address."})

        try:
            with transaction.atomic():
                vendor = Vendor.objects.create(
                    vendor_code=vendor_code,
                    vendor_name=vendor_name,
                    contact_person=contact_person,
                    email=email,
                    phone=phone,
                    address=address,
                    tax_id=tax_id,
                )
        except IntegrityError:
            return Response({"detail": "That vendor code already exists."}, status=409)
        return Response(serialize_vendor(vendor), status=201)


class VendorDetailView(LocalProcurementAPIView):
    def patch(self, request, vendor_id):
        is_active = request.data.get("is_active")
        if not isinstance(is_active, bool):
            raise ValidationError({"is_active": "Choose an active status."})
        try:
            vendor = Vendor.objects.get(pk=vendor_id)
        except Vendor.DoesNotExist:
            raise NotFound("Vendor record not found.")
        vendor.is_active = is_active
        vendor.save(update_fields=["is_active", "updated_at"])
        return Response(serialize_vendor(vendor))


def serialize_customer(customer):
    return {
        "id": customer.id,
        "customer_name": customer.customer_name,
        "company": customer.company,
        "email": customer.email,
        "phone": customer.phone,
        "product_name": customer.product_name,
        "quantity": customer.quantity,
        "message": customer.message,
        "status": customer.status,
        "status_label": customer.get_status_display(),
        "created_at": customer.created_at.isoformat(),
        "updated_at": customer.updated_at.isoformat(),
    }


class CustomerInterestListView(LocalProcurementAPIView):
    def get(self, request):
        return Response(
            {"results": [serialize_customer(customer) for customer in CustomerInterest.objects.all()]}
        )

    def post(self, request):
        data = request.data
        customer_name = str(data.get("customer_name", "")).strip()
        company = str(data.get("company", "")).strip()
        email = str(data.get("email", "")).strip()
        phone = str(data.get("phone", "")).strip()
        product_name = str(data.get("product_name", "")).strip()
        message = str(data.get("message", "")).strip()

        for field, value, limit in (
            ("customer_name", customer_name, 160),
            ("company", company, 160),
            ("email", email, 254),
            ("phone", phone, 40),
            ("product_name", product_name, 160),
            ("message", message, 2000),
        ):
            if len(value) > limit or (field in {"customer_name", "product_name"} and not value):
                raise ValidationError(
                    {field: f"Enter a value of up to {limit} characters."}
                )
        if not email and not phone:
            raise ValidationError({"contact": "Enter an email address or phone number."})
        if email:
            try:
                validate_email(email)
            except DjangoValidationError:
                raise ValidationError({"email": "Enter a valid email address."})

        customer = CustomerInterest.objects.create(
            customer_name=customer_name,
            company=company,
            email=email,
            phone=phone,
            product_name=product_name,
            quantity=positive_integer(data.get("quantity", 1), "quantity"),
            message=message,
        )
        return Response(serialize_customer(customer), status=201)


class CustomerInterestDetailView(LocalProcurementAPIView):
    def patch(self, request, customer_id):
        status_value = str(request.data.get("status", "")).strip()
        if status_value not in CustomerInterest.Status.values:
            raise ValidationError({"status": "Choose a valid customer status."})
        try:
            customer = CustomerInterest.objects.get(pk=customer_id)
        except CustomerInterest.DoesNotExist:
            raise NotFound("Customer record not found.")
        customer.status = status_value
        customer.save(update_fields=["status", "updated_at"])
        return Response(serialize_customer(customer))


class RegisterView(generics.CreateAPIView):
    serializer_class = RegisterSerializer
    permission_classes = [permissions.IsAuthenticated]

    def perform_create(self, serializer):
        profile = getattr(self.request.user, "profile", None)
        role = profile.role if profile else UserProfile.ROLE_REQUESTER
        if role not in {UserProfile.ROLE_ADMIN, UserProfile.ROLE_ADMIN_LITE}:
            raise PermissionDenied("Only Admin or Admin Lite can create accounts.")
        serializer.save()

class MeView(APIView):
    permission_classes = [permissions.IsAuthenticated]
    def get(self, request):
        return Response(UserSerializer(request.user).data)
