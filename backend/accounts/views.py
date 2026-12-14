from django.db import transaction
from django.utils import timezone
from rest_framework import generics
from rest_framework.authtoken.models import Token
from rest_framework.permissions import AllowAny, BasePermission, IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import AnonRateThrottle
from rest_framework.views import APIView
from .models import LoginApproval
from .serializers import ApprovalDecisionSerializer, LoginSerializer, RegisterSerializer, UserSerializer


class PublicAuthView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]
    throttle_classes = [AnonRateThrottle]
    serializer_class = None
    success_status = 200

    def post(self, request):
        serializer = self.serializer_class(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = self.get_user(serializer)
        token, _ = Token.objects.get_or_create(user=user)
        return Response({"token": token.key, "user": UserSerializer(user).data},
                        status=self.success_status)


class RegisterView(PublicAuthView):
    serializer_class = RegisterSerializer
    success_status = 201

    def post(self, request):
        serializer = self.serializer_class(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        return Response({"user": UserSerializer(user).data}, status=self.success_status)


class LoginView(PublicAuthView):
    serializer_class = LoginSerializer

    def post(self, request):
        serializer = self.serializer_class(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.validated_data["user"]
        if user.is_hod or user.is_staff or user.is_superuser:
            token, _ = Token.objects.get_or_create(user=user)
            return Response({"token": token.key, "user": UserSerializer(user).data})

        Token.objects.filter(user=user).delete()
        approval = LoginApproval.objects.create(user=user)
        return Response({"request_id": str(approval.id), "status": approval.status})


class IsHodOrAdmin(BasePermission):
    def has_permission(self, request, view):
        user = request.user
        return bool(
            user and user.is_authenticated and (user.is_hod or user.is_staff or user.is_superuser)
        )


class LoginApprovalStatusView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]
    throttle_classes = [AnonRateThrottle]

    def get(self, request, request_id):
        with transaction.atomic():
            try:
                approval = LoginApproval.objects.select_for_update().get(pk=request_id)
            except LoginApproval.DoesNotExist:
                return Response({"detail": "Login request not found."}, status=404)

            if approval.status == LoginApproval.Status.PENDING:
                return Response({"status": approval.status})
            if approval.status == LoginApproval.Status.REJECTED:
                return Response({"status": approval.status})
            if approval.consumed_at:
                return Response({"detail": "This login approval has already been used."}, status=410)

            token, _ = Token.objects.get_or_create(user=approval.user)
            approval.consumed_at = timezone.now()
            approval.save(update_fields=["consumed_at"])
            return Response({
                "status": approval.status,
                "token": token.key,
                "user": UserSerializer(approval.user).data,
            })


class LoginApprovalListView(APIView):
    permission_classes = [IsAuthenticated, IsHodOrAdmin]

    def get(self, request):
        approvals = LoginApproval.objects.filter(status=LoginApproval.Status.PENDING).select_related("user")
        return Response([
            {
                "id": str(item.id),
                "username": item.user.username,
                "email": item.user.email,
                "created_at": item.created_at,
            }
            for item in approvals
        ])


class LoginApprovalDecisionView(APIView):
    permission_classes = [IsAuthenticated, IsHodOrAdmin]

    def post(self, request, request_id):
        serializer = ApprovalDecisionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        with transaction.atomic():
            try:
                approval = LoginApproval.objects.select_for_update().get(pk=request_id)
            except LoginApproval.DoesNotExist:
                return Response({"detail": "Login request not found."}, status=404)
            if approval.status != LoginApproval.Status.PENDING:
                return Response({"detail": "This login request has already been reviewed."}, status=409)

            approval.status = (
                LoginApproval.Status.APPROVED
                if serializer.validated_data["decision"] == "approve"
                else LoginApproval.Status.REJECTED
            )
            approval.reviewed_by = request.user
            approval.reviewed_at = timezone.now()
            approval.save(update_fields=["status", "reviewed_by", "reviewed_at"])

        return Response({"id": str(approval.id), "status": approval.status})


class LogoutView(APIView):
    def post(self, request):
        request.auth.delete()
        return Response(status=204)


class MeView(generics.RetrieveUpdateAPIView):
    serializer_class = UserSerializer

    def get_object(self):
        return self.request.user
