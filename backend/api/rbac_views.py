import hmac
import os

from django.contrib.auth import get_user_model
from django.db import transaction
from django.db.models import Count, Sum
from rest_framework import permissions, status
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.views import TokenObtainPairView

from .models import Department, PurchaseOrder, PurchaseRequest, UserProfile
from .serializers import ForgeTokenObtainPairSerializer, RegisterSerializer, UserSerializer

User = get_user_model()

VALID_ROLES = {choice[0] for choice in UserProfile.ROLE_CHOICES}


def get_user_role(user):
    if not user or not user.is_authenticated:
        return None
    profile, _ = UserProfile.objects.get_or_create(
        user=user, defaults={"role": UserProfile.ROLE_REQUESTER}
    )
    return profile.role


def require_roles(*allowed_roles):
    class RolePermission(permissions.BasePermission):
        def has_permission(self, request, view):
            if not request.user or not request.user.is_authenticated:
                return False
            role = get_user_role(request.user)
            if role not in allowed_roles:
                raise PermissionDenied(f"Role '{role}' is not permitted to access this resource.")
            return True

    return RolePermission


class ForgeTokenObtainPairView(TokenObtainPairView):
    serializer_class = ForgeTokenObtainPairSerializer


class AdminBootstrapView(APIView):
    authentication_classes = []
    permission_classes = [permissions.AllowAny]

    def get(self, request):
        setup_token = os.environ.get("INITIAL_ADMIN_SETUP_TOKEN", "")
        has_admin = UserProfile.objects.filter(
            role__in=(UserProfile.ROLE_ADMIN, UserProfile.ROLE_ADMIN_LITE)
        ).exists()
        return Response({"enabled": bool(setup_token) and not has_admin})

    def post(self, request):
        setup_token = os.environ.get("INITIAL_ADMIN_SETUP_TOKEN", "")
        if not setup_token:
            return Response(
                {"detail": "Initial administrator setup is disabled."},
                status=status.HTTP_404_NOT_FOUND,
            )

        if UserProfile.objects.filter(
            role__in=(UserProfile.ROLE_ADMIN, UserProfile.ROLE_ADMIN_LITE)
        ).exists():
            return Response(
                {"detail": "An administrator account already exists."},
                status=status.HTTP_409_CONFLICT,
            )

        provided_token = request.headers.get("X-Admin-Setup-Token", "")
        if not provided_token or not hmac.compare_digest(provided_token, setup_token):
            raise PermissionDenied("Invalid initial setup token.")

        serializer = RegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        with transaction.atomic():
            if UserProfile.objects.filter(
                role__in=(UserProfile.ROLE_ADMIN, UserProfile.ROLE_ADMIN_LITE)
            ).exists():
                return Response(
                    {"detail": "An administrator account already exists."},
                    status=status.HTTP_409_CONFLICT,
                )
            user = User.objects.create_user(**serializer.validated_data)
            UserProfile.objects.create(user=user, role=UserProfile.ROLE_ADMIN)

        return Response(UserSerializer(user).data, status=status.HTTP_201_CREATED)


class UserManagementListView(APIView):
    permission_classes = [require_roles(UserProfile.ROLE_ADMIN, UserProfile.ROLE_ADMIN_LITE)]

    def get(self, request):
        users = User.objects.select_related("profile").order_by("id")
        return Response({"results": UserSerializer(users, many=True).data})

    def post(self, request):
        actor_role = get_user_role(request.user)
        username = str(request.data.get("username", "")).strip()
        email = str(request.data.get("email", "")).strip()
        password = str(request.data.get("password", ""))
        role = str(request.data.get("role", UserProfile.ROLE_REQUESTER)).strip()
        department = str(request.data.get("department", "General")).strip() or "General"

        if not username or not password:
            raise ValidationError({"detail": "Username and password are required."})
        if role not in VALID_ROLES:
            raise ValidationError({"role": f"Invalid role. Choose from: {', '.join(sorted(VALID_ROLES))}."})
        if actor_role == UserProfile.ROLE_ADMIN_LITE and role == UserProfile.ROLE_ADMIN:
            raise PermissionDenied("Admin Lite cannot create Admin users.")
        if User.objects.filter(username=username).exists():
            return Response({"detail": "Username already taken."}, status=status.HTTP_409_CONFLICT)

        user = User.objects.create_user(username=username, email=email, password=password)
        UserProfile.objects.create(user=user, role=role, department=department)
        return Response(UserSerializer(user).data, status=status.HTTP_201_CREATED)


class UserManagementDetailView(APIView):
    permission_classes = [require_roles(UserProfile.ROLE_ADMIN, UserProfile.ROLE_ADMIN_LITE)]

    def patch(self, request, user_id):
        actor_role = get_user_role(request.user)
        try:
            target = User.objects.select_related("profile").get(pk=user_id)
        except User.DoesNotExist:
            return Response({"detail": "User not found."}, status=status.HTTP_404_NOT_FOUND)

        target_profile, _ = UserProfile.objects.get_or_create(
            user=target, defaults={"role": UserProfile.ROLE_REQUESTER}
        )

        if actor_role == UserProfile.ROLE_ADMIN_LITE and target_profile.role == UserProfile.ROLE_ADMIN:
            raise PermissionDenied("Admin Lite cannot modify Admin users.")

        new_role = request.data.get("role")
        if new_role is not None:
            if new_role not in VALID_ROLES:
                raise ValidationError({"role": "Invalid role."})
            if actor_role == UserProfile.ROLE_ADMIN_LITE and new_role == UserProfile.ROLE_ADMIN:
                raise PermissionDenied("Admin Lite cannot assign the Admin role.")
            target_profile.role = new_role

        if "department" in request.data:
            target_profile.department = str(request.data["department"]).strip() or "General"

        target_profile.save()
        return Response(UserSerializer(target).data)

    def delete(self, request, user_id):
        actor_role = get_user_role(request.user)
        if actor_role != UserProfile.ROLE_ADMIN:
            raise PermissionDenied("Only Admin can delete users.")
        try:
            target = User.objects.get(pk=user_id)
        except User.DoesNotExist:
            return Response({"detail": "User not found."}, status=status.HTTP_404_NOT_FOUND)
        if target.id == request.user.id:
            raise ValidationError({"detail": "You cannot delete your own account."})
        target.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class DepartmentListCreateView(APIView):
    def get_permissions(self):
        if self.request.method == "GET":
            return [permissions.IsAuthenticated()]
        return [require_roles(UserProfile.ROLE_ADMIN, UserProfile.ROLE_ADMIN_LITE)()]

    def get(self, request):
        depts = Department.objects.filter(is_active=True).values("id", "code", "name")
        return Response({"results": list(depts)})

    def post(self, request):
        code = str(request.data.get("code", "")).strip().upper()
        name = str(request.data.get("name", "")).strip()
        if not code or not name:
            raise ValidationError({"detail": "Department code and name are required."})
        if Department.objects.filter(code=code).exists():
            return Response({"detail": "Department code already exists."}, status=status.HTTP_409_CONFLICT)
        dept = Department.objects.create(code=code, name=name)
        return Response({"id": dept.id, "code": dept.code, "name": dept.name}, status=status.HTTP_201_CREATED)


class ReportsSummaryView(APIView):
    permission_classes = [require_roles(UserProfile.ROLE_ADMIN, UserProfile.ROLE_ADMIN_LITE)]

    def get(self, request):
        status_counts = list(
            PurchaseRequest.objects.values("stage").annotate(count=Count("id")).order_by("stage")
        )
        spend_by_vendor = list(
            PurchaseOrder.objects.values("vendor__vendor_name")
            .annotate(total=Sum("total_amount"), orders=Count("id"))
            .order_by("-total")
        )
        return Response(
            {
                "status_summary": status_counts,
                "spend_by_vendor": spend_by_vendor,
            }
        )


class DashboardSummaryView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        from .models import Employee, InventoryItem, InvoicePayment, VendorQuote

        role = get_user_role(request.user)
        prs = PurchaseRequest.objects.all()
        total_prs = prs.count()
        completed_prs = prs.filter(stage=PurchaseRequest.Stage.COMPLETE).count()
        hod_pending = prs.filter(stage=PurchaseRequest.Stage.HOD_APPROVAL).count()
        head_pending = prs.filter(stage=PurchaseRequest.Stage.PROCUREMENT_APPROVAL).count()
        final_pending = prs.filter(stage=PurchaseRequest.Stage.HOD_VENDOR_APPROVAL).count()
        unassigned_prs = prs.filter(stage=PurchaseRequest.Stage.OFFICER_ASSIGNMENT).count()
        open_rfqs = prs.filter(stage=PurchaseRequest.Stage.RFQ).count()
        pending_tech = prs.filter(stage=PurchaseRequest.Stage.TECHNICAL_EVALUATION).count()
        pending_comm = prs.filter(stage=PurchaseRequest.Stage.COMMERCIAL_EVALUATION).count()
        cs_ready = prs.filter(stage=PurchaseRequest.Stage.QUOTE_COMPARISON).count()
        pipeline_value = prs.aggregate(total=Sum("estimated_amount"))["total"] or 0

        po_count = PurchaseOrder.objects.count()
        stock_items = InventoryItem.objects.count()
        total_quotes = VendorQuote.objects.count()
        total_employees = Employee.objects.count()
        active_departments = Department.objects.filter(is_active=True).count()
        invoices_total = InvoicePayment.objects.count()
        invoices_exceptions = InvoicePayment.objects.filter(three_way_matched=False).count()
        total_paid = InvoicePayment.objects.aggregate(total=Sum("amount"))["total"] or 0

        return Response(
            {
                "role": role,
                "pr": {"total": total_prs, "complete": completed_prs},
                "approvals": {
                    "total": hod_pending + head_pending + final_pending,
                    "hod": hod_pending,
                    "head": head_pending,
                    "final": final_pending,
                },
                "pipeline_value": float(pipeline_value),
                "po": {"total": po_count, "stock_items": stock_items},
                "rfq": {"open": open_rfqs, "unassigned_prs": unassigned_prs},
                "evals": {"tech": pending_tech, "comm": pending_comm},
                "cs": {"total": total_quotes, "ready": cs_ready},
                "three_way_match": {"exceptions": invoices_exceptions, "total": invoices_total},
                "employees": total_employees,
                "departments": active_departments,
                "payments": {"total_paid": float(total_paid), "settled": invoices_total},
            }
        )
