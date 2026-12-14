from django.db import models
from django.utils import timezone


def new_request_number():
    year = timezone.now().year
    prefix = f"PR-{year}-"
    sequence = PurchaseRequest.objects.filter(
        request_number__startswith=prefix
    ).count() + 1
    return f"{prefix}{sequence:04d}"


class PurchaseRequest(models.Model):
    class Priority(models.TextChoices):
        LOW = "low", "Low"
        NORMAL = "normal", "Normal"
        HIGH = "high", "High"
        URGENT = "urgent", "Urgent"

    class Stage(models.TextChoices):
        HOD_APPROVAL = "hod_approval", "HOD approval"
        PROCUREMENT_REVIEW = "procurement_review", "Procurement review"
        OFFICER_ASSIGNMENT = "officer_assignment", "Officer assignment"
        RFQ = "rfq", "RFQ / quotation upload"
        TECHNICAL_EVALUATION = "technical_evaluation", "Technical evaluation"
        COMMERCIAL_EVALUATION = "commercial_evaluation", "Accounts commercial evaluation"
        QUOTE_COMPARISON = "quote_comparison", "COT comparison statement / vendor selection"
        PROCUREMENT_APPROVAL = "procurement_approval", "Procurement approval"
        HOD_VENDOR_APPROVAL = "hod_vendor_approval", "HOD vendor approval"
        PURCHASE_ORDER = "purchase_order", "Purchase order"
        GOODS_RECEIVED = "goods_received", "Goods receipt / stock update"
        SUPPLIER_INVOICE = "supplier_invoice", "Supplier invoice"
        COMPLETE = "complete", "Complete"
        REJECTED = "rejected", "Rejected"

    request_number = models.CharField(max_length=16, unique=True, default=new_request_number)
    title = models.CharField(max_length=160)
    description = models.TextField(max_length=5000)
    department = models.CharField(max_length=120)
    category = models.CharField(max_length=80)
    quantity = models.PositiveIntegerField()
    estimated_amount = models.DecimalField(max_digits=12, decimal_places=2)
    priority = models.CharField(max_length=10, choices=Priority.choices, default=Priority.NORMAL)
    stage = models.CharField(max_length=30, choices=Stage.choices, default=Stage.HOD_APPROVAL)
    requested_by_name = models.CharField(max_length=120)
    assigned_officer_name = models.CharField(max_length=120, blank=True)
    purchase_order_number = models.CharField(max_length=32, blank=True)
    invoice_number = models.CharField(max_length=80, blank=True)
    invoice_amount = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)
    quantity_received = models.PositiveIntegerField(null=True, blank=True)
    selected_quote = models.ForeignKey(
        "VendorQuote",
        related_name="selected_for_requests",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.request_number} - {self.title}"


class VendorQuote(models.Model):
    purchase_request = models.ForeignKey(
        PurchaseRequest, related_name="quotes", on_delete=models.CASCADE
    )
    vendor_name = models.CharField(max_length=160)
    quote_number = models.CharField(max_length=80)
    amount = models.DecimalField(max_digits=12, decimal_places=2)
    delivery_days = models.PositiveIntegerField()
    document = models.FileField(blank=True, upload_to="private/vendor-quotes/")
    technical_score = models.PositiveSmallIntegerField(null=True, blank=True)
    technical_notes = models.CharField(max_length=1000, blank=True)
    commercial_notes = models.CharField(max_length=1000, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["amount", "vendor_name"]
        constraints = [
            models.UniqueConstraint(
                fields=["purchase_request", "quote_number"],
                name="unique_quote_number_per_request",
            )
        ]

    def __str__(self):
        return f"{self.vendor_name} - {self.quote_number}"


class WorkflowEvent(models.Model):
    purchase_request = models.ForeignKey(
        PurchaseRequest, related_name="events", on_delete=models.CASCADE
    )
    actor_name = models.CharField(max_length=120)
    actor_role = models.CharField(max_length=20)
    action = models.CharField(max_length=40)
    note = models.CharField(max_length=1000, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]


class InventoryItem(models.Model):
    name = models.CharField(max_length=160, unique=True)
    quantity = models.PositiveIntegerField(default=0)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["name"]

    def __str__(self):
        return self.name


class CustomerInterest(models.Model):
    class Status(models.TextChoices):
        NEW = "new", "New"
        CONTACTED = "contacted", "Contacted"
        FOLLOW_UP = "follow_up", "Follow-up"
        CONVERTED = "converted", "Purchased"
        CLOSED = "closed", "Closed"

    customer_name = models.CharField(max_length=160)
    company = models.CharField(max_length=160, blank=True)
    email = models.EmailField(blank=True)
    phone = models.CharField(max_length=40, blank=True)
    product_name = models.CharField(max_length=160)
    quantity = models.PositiveIntegerField(default=1)
    message = models.TextField(max_length=2000, blank=True)
    status = models.CharField(max_length=12, choices=Status.choices, default=Status.NEW)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.customer_name} - {self.product_name}"


class Employee(models.Model):
    employee_id = models.CharField(max_length=32, unique=True)
    full_name = models.CharField(max_length=160)
    department = models.CharField(max_length=120)
    designation = models.CharField(max_length=120)
    email = models.EmailField(blank=True)
    phone = models.CharField(max_length=40, blank=True)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["full_name", "employee_id"]

    def __str__(self):
        return f"{self.employee_id} - {self.full_name}"


class Vendor(models.Model):
    vendor_code = models.CharField(max_length=32, unique=True)
    vendor_name = models.CharField(max_length=160)
    contact_person = models.CharField(max_length=120, blank=True)
    email = models.EmailField(blank=True)
    phone = models.CharField(max_length=40, blank=True)
    address = models.TextField(max_length=1000, blank=True)
    tax_id = models.CharField(max_length=64, blank=True)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["vendor_name", "vendor_code"]

    def __str__(self):
        return f"{self.vendor_code} - {self.vendor_name}"


class UserProfile(models.Model):
    ROLE_ADMIN = "admin"
    ROLE_ADMIN_LITE = "admin_lite"
    ROLE_REQUESTER = "requester"
    ROLE_HOD = "hod"
    ROLE_PROCHEAD = "prochead"
    ROLE_PROCOFFICER = "procofficer"
    ROLE_ACCOUNTANT = "accountant"
    ROLE_STORE = "store"

    ROLE_CHOICES = [
        (ROLE_ADMIN, "Admin"),
        (ROLE_ADMIN_LITE, "Admin Lite"),
        (ROLE_REQUESTER, "Requester"),
        (ROLE_HOD, "Head of Department"),
        (ROLE_PROCHEAD, "Procurement Head"),
        (ROLE_PROCOFFICER, "Procurement Officer"),
        (ROLE_ACCOUNTANT, "Accountant"),
        (ROLE_STORE, "Store"),
    ]

    user = models.OneToOneField("auth.User", on_delete=models.CASCADE, related_name="profile")
    role = models.CharField(max_length=32, choices=ROLE_CHOICES, default=ROLE_REQUESTER)
    department = models.CharField(max_length=120, blank=True, default="General")

    def __str__(self):
        return f"{self.user.username} ({self.role})"


class Department(models.Model):
    code = models.CharField(max_length=32, unique=True)
    name = models.CharField(max_length=120)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["name"]

    def __str__(self):
        return f"{self.code} - {self.name}"


class PurchaseOrder(models.Model):
    po_number = models.CharField(max_length=32, unique=True)
    purchase_request = models.OneToOneField(
        PurchaseRequest, on_delete=models.CASCADE, related_name="purchase_order"
    )
    vendor = models.ForeignKey(Vendor, on_delete=models.PROTECT, related_name="purchase_orders")
    total_amount = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    issued_by = models.CharField(max_length=120, blank=True)
    issued_at = models.DateTimeField(auto_now_add=True)
    status = models.CharField(max_length=32, default="PO Issued")

    class Meta:
        ordering = ["-issued_at"]


class GoodsReceipt(models.Model):
    grn_number = models.CharField(max_length=32, unique=True)
    purchase_order = models.ForeignKey(
        PurchaseOrder, on_delete=models.CASCADE, related_name="goods_receipts"
    )
    received_quantity = models.PositiveIntegerField(default=0)
    is_partial = models.BooleanField(default=False)
    remarks = models.TextField(blank=True)
    received_by = models.CharField(max_length=120, blank=True)
    received_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-received_at"]


class InvoicePayment(models.Model):
    purchase_order = models.OneToOneField(
        PurchaseOrder, on_delete=models.CASCADE, related_name="invoice_payment"
    )
    invoice_number = models.CharField(max_length=64, unique=True)
    amount = models.DecimalField(max_digits=12, decimal_places=2)
    three_way_matched = models.BooleanField(default=True)
    paid_by = models.CharField(max_length=120, blank=True)
    paid_at = models.DateTimeField(auto_now_add=True)
    remarks = models.TextField(blank=True)

    class Meta:
        ordering = ["-paid_at"]
