from django.urls import path
from . import views

urlpatterns = [
    path("register/", views.RegisterView.as_view()),
    path("login/", views.LoginView.as_view()),
    path("login-requests/<uuid:request_id>/", views.LoginApprovalStatusView.as_view()),
    path("approvals/", views.LoginApprovalListView.as_view()),
    path("approvals/<uuid:request_id>/", views.LoginApprovalDecisionView.as_view()),
    path("logout/", views.LogoutView.as_view()),
    path("me/", views.MeView.as_view()),
]
