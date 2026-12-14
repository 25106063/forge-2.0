from django.urls import path
from rest_framework_simplejwt.views import TokenRefreshView
from .rbac_views import (
    AdminBootstrapView,
    DashboardSummaryView,
    DepartmentListCreateView,
    ForgeTokenObtainPairView,
    ReportsSummaryView,
    UserManagementDetailView,
    UserManagementListView,
)
from .views import (
    CustomerInterestDetailView,
    CustomerInterestListView,
    EmployeeDetailView,
    EmployeeListView,
    InventoryListView,
    MeView,
    PurchaseRequestActionView,
    PurchaseRequestDetailView,
    PurchaseRequestListView,
    RegisterView,
    VendorDetailView,
    VendorListView,
    VendorQuoteListCreateView,
    health,
)

urlpatterns = [
    path("health/", health, name="health"),
    path("auth/register/", RegisterView.as_view(), name="register"),
    path("auth/bootstrap-admin/", AdminBootstrapView.as_view(), name="bootstrap-admin"),
    path("auth/token/", ForgeTokenObtainPairView.as_view(), name="token_obtain_pair"),
    path("auth/token/refresh/", TokenRefreshView.as_view(), name="token_refresh"),
    path("auth/me/", MeView.as_view(), name="me"),
    path("users/", UserManagementListView.as_view(), name="user-management-list"),
    path("users/<int:user_id>/", UserManagementDetailView.as_view(), name="user-management-detail"),
    path("departments/", DepartmentListCreateView.as_view(), name="department-list-create"),
    path("dashboard/summary/", DashboardSummaryView.as_view(), name="dashboard-summary"),
    path("reports/summary/", ReportsSummaryView.as_view(), name="reports-summary"),
    path("procurement/requests/", PurchaseRequestListView.as_view(), name="purchase-request-list"),
    path(
        "procurement/requests/<int:request_id>/",
        PurchaseRequestDetailView.as_view(),
        name="purchase-request-detail",
    ),
    path(
        "procurement/requests/<int:request_id>/quotes/",
        VendorQuoteListCreateView.as_view(),
        name="vendor-quote-list-create",
    ),
    path(
        "procurement/requests/<int:request_id>/actions/",
        PurchaseRequestActionView.as_view(),
        name="purchase-request-action",
    ),
    path("procurement/inventory/", InventoryListView.as_view(), name="inventory-list"),
    path("procurement/employees/", EmployeeListView.as_view(), name="employee-list"),
    path(
        "procurement/employees/<int:employee_id>/",
        EmployeeDetailView.as_view(),
        name="employee-detail",
    ),
    path("procurement/vendors/", VendorListView.as_view(), name="vendor-list"),
    path(
        "procurement/vendors/<int:vendor_id>/",
        VendorDetailView.as_view(),
        name="vendor-detail",
    ),
    path(
        "procurement/customers/",
        CustomerInterestListView.as_view(),
        name="customer-interest-list",
    ),
    path(
        "procurement/customers/<int:customer_id>/",
        CustomerInterestDetailView.as_view(),
        name="customer-interest-detail",
    ),
]
