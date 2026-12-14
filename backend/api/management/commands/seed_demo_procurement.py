from decimal import Decimal

from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone

from api.models import PurchaseRequest, VendorQuote, WorkflowEvent


class Command(BaseCommand):
    help = "Create clearly labeled sample purchase requests across the workflow."

    def handle(self, *args, **options):
        stage_sequence = [
            PurchaseRequest.Stage.HOD_APPROVAL,
            PurchaseRequest.Stage.PROCUREMENT_REVIEW,
            PurchaseRequest.Stage.OFFICER_ASSIGNMENT,
            PurchaseRequest.Stage.RFQ,
            PurchaseRequest.Stage.RFQ,
            PurchaseRequest.Stage.TECHNICAL_EVALUATION,
            PurchaseRequest.Stage.COMMERCIAL_EVALUATION,
            PurchaseRequest.Stage.QUOTE_COMPARISON,
            PurchaseRequest.Stage.PROCUREMENT_APPROVAL,
            PurchaseRequest.Stage.HOD_VENDOR_APPROVAL,
            PurchaseRequest.Stage.PURCHASE_ORDER,
            PurchaseRequest.Stage.GOODS_RECEIVED,
            PurchaseRequest.Stage.SUPPLIER_INVOICE,
            PurchaseRequest.Stage.COMPLETE,
            PurchaseRequest.Stage.COMPLETE,
            PurchaseRequest.Stage.REJECTED,
        ]
        items = [
            "Network switches",
            "Office monitors",
            "Meeting room display",
            "Firewall renewal",
            "Wireless access points",
            "Server storage",
            "Accounting laptops",
            "Backup appliance",
            "Printer fleet",
            "UPS batteries",
            "Lab workstations",
            "Network cabling",
            "Endpoint security licenses",
            "Video conference system",
            "Data center memory",
            "Office chairs",
        ]
        stage_roles = {
            PurchaseRequest.Stage.HOD_APPROVAL: "hod",
            PurchaseRequest.Stage.PROCUREMENT_REVIEW: "procurement",
            PurchaseRequest.Stage.OFFICER_ASSIGNMENT: "procurement",
            PurchaseRequest.Stage.RFQ: "officer",
            PurchaseRequest.Stage.TECHNICAL_EVALUATION: "requestor",
            PurchaseRequest.Stage.COMMERCIAL_EVALUATION: "accountant",
            PurchaseRequest.Stage.QUOTE_COMPARISON: "procurement",
            PurchaseRequest.Stage.PROCUREMENT_APPROVAL: "procurement",
            PurchaseRequest.Stage.HOD_VENDOR_APPROVAL: "hod",
            PurchaseRequest.Stage.PURCHASE_ORDER: "procurement",
            PurchaseRequest.Stage.GOODS_RECEIVED: "stores",
            PurchaseRequest.Stage.SUPPLIER_INVOICE: "accountant",
            PurchaseRequest.Stage.COMPLETE: "accountant",
            PurchaseRequest.Stage.REJECTED: "hod",
        }
        quotation_stages = {
            PurchaseRequest.Stage.RFQ,
            PurchaseRequest.Stage.TECHNICAL_EVALUATION,
            PurchaseRequest.Stage.COMMERCIAL_EVALUATION,
            PurchaseRequest.Stage.QUOTE_COMPARISON,
            PurchaseRequest.Stage.PROCUREMENT_APPROVAL,
            PurchaseRequest.Stage.HOD_VENDOR_APPROVAL,
            PurchaseRequest.Stage.PURCHASE_ORDER,
            PurchaseRequest.Stage.GOODS_RECEIVED,
            PurchaseRequest.Stage.SUPPLIER_INVOICE,
            PurchaseRequest.Stage.COMPLETE,
        }
        evaluated_stages = {
            PurchaseRequest.Stage.QUOTE_COMPARISON,
            PurchaseRequest.Stage.PROCUREMENT_APPROVAL,
            PurchaseRequest.Stage.HOD_VENDOR_APPROVAL,
            PurchaseRequest.Stage.PURCHASE_ORDER,
            PurchaseRequest.Stage.GOODS_RECEIVED,
            PurchaseRequest.Stage.SUPPLIER_INVOICE,
            PurchaseRequest.Stage.COMPLETE,
        }
        selected_vendor_stages = evaluated_stages - {PurchaseRequest.Stage.QUOTE_COMPARISON}
        po_stages = {
            PurchaseRequest.Stage.GOODS_RECEIVED,
            PurchaseRequest.Stage.SUPPLIER_INVOICE,
            PurchaseRequest.Stage.COMPLETE,
        }
        year = timezone.now().year
        created_count = 0

        with transaction.atomic():
            for index, (stage, item) in enumerate(zip(stage_sequence, items), start=1):
                request_number = f"DEMO-{year}-{index:04d}"
                quantity = index % 5 + 1
                estimate = Decimal(1000 + index * 250).quantize(Decimal("0.01"))
                is_complete = stage == PurchaseRequest.Stage.COMPLETE
                received = stage in {
                    PurchaseRequest.Stage.SUPPLIER_INVOICE,
                    PurchaseRequest.Stage.COMPLETE,
                }
                purchase_request, created = PurchaseRequest.objects.get_or_create(
                    request_number=request_number,
                    defaults={
                        "title": f"DEMO - {item}",
                        "description": (
                            "DEMO DATA ONLY. Illustrative procurement record; "
                            "not a real purchase."
                        ),
                        "department": "DEMO - Administration",
                        "category": "DEMO - Equipment",
                        "quantity": quantity,
                        "estimated_amount": estimate,
                        "priority": PurchaseRequest.Priority.NORMAL,
                        "stage": stage,
                        "requested_by_name": "DEMO - Requestor",
                        "assigned_officer_name": "DEMO - Procurement Officer"
                        if index >= 4
                        else "",
                        "purchase_order_number": f"DEMO-PO-{year}-{index:04d}"
                        if stage in po_stages
                        else "",
                        "invoice_number": f"DEMO-INV-{index:04d}" if is_complete else "",
                        "invoice_amount": estimate if is_complete else None,
                        "quantity_received": quantity if received else None,
                    },
                )
                created_count += int(created)

                quote_count = (
                    2
                    if stage == PurchaseRequest.Stage.QUOTE_COMPARISON
                    else int(stage in quotation_stages)
                )
                selected_quote = None
                for quote_index in range(quote_count):
                    fully_evaluated = stage in evaluated_stages
                    has_technical_score = (
                        fully_evaluated
                        or stage == PurchaseRequest.Stage.COMMERCIAL_EVALUATION
                    )
                    quote, _ = VendorQuote.objects.get_or_create(
                        purchase_request=purchase_request,
                        quote_number=f"DEMO-Q-{year}-{index:04d}-{quote_index + 1}",
                        defaults={
                            "vendor_name": f"DEMO Vendor {chr(65 + quote_index)}",
                            "amount": (
                                estimate * Decimal("0.95") + Decimal(quote_index * 100)
                            ).quantize(Decimal("0.01")),
                            "delivery_days": 7 + index % 14,
                            "technical_score": 88 - quote_index * 4
                            if has_technical_score
                            else None,
                            "technical_notes": "DEMO DATA ONLY - illustrative technical review."
                            if has_technical_score
                            else "",
                            "commercial_notes": "DEMO DATA ONLY - price and delivery reviewed."
                            if fully_evaluated
                            else "",
                        },
                    )
                    if selected_quote is None:
                        selected_quote = quote

                if (
                    selected_quote
                    and stage in selected_vendor_stages
                    and purchase_request.selected_quote_id is None
                ):
                    purchase_request.selected_quote = selected_quote
                    purchase_request.save(update_fields=["selected_quote"])

                WorkflowEvent.objects.get_or_create(
                    purchase_request=purchase_request,
                    actor_name="DEMO Workspace",
                    action="Demo record created",
                    defaults={
                        "actor_role": stage_roles[stage],
                        "note": (
                            "DEMO DATA ONLY - illustrative state: "
                            f"{purchase_request.get_stage_display()}."
                        ),
                    },
                )

        requests = list(PurchaseRequest.objects.all())
        open_requests = [
            request
            for request in requests
            if request.stage
            not in {PurchaseRequest.Stage.COMPLETE, PurchaseRequest.Stage.REJECTED}
        ]
        requestor_queue = [
            request
            for request in requests
            if request.stage
            in {
                PurchaseRequest.Stage.RFQ,
                PurchaseRequest.Stage.TECHNICAL_EVALUATION,
            }
        ]
        in_sourcing = [
            request
            for request in requests
            if request.stage
            in {
                PurchaseRequest.Stage.RFQ,
                PurchaseRequest.Stage.TECHNICAL_EVALUATION,
                PurchaseRequest.Stage.COMMERCIAL_EVALUATION,
                PurchaseRequest.Stage.QUOTE_COMPARISON,
            }
        ]

        self.stdout.write(self.style.SUCCESS(f"Created {created_count} demo requests."))
        self.stdout.write(
            "Calculated overview: "
            f"all={len(requests)}, open={len(open_requests)}, "
            f"requestor queue={len(requestor_queue)}, in sourcing={len(in_sourcing)}."
        )
        self.stdout.write("Demo titles and activity notes are marked DEMO DATA ONLY.")
