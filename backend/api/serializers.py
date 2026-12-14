from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from rest_framework import serializers
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer

from .models import UserProfile

User = get_user_model()


class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, validators=[validate_password])

    class Meta:
        model = User
        fields = ("id", "username", "email", "password")

    def create(self, validated_data):
        user = User.objects.create_user(**validated_data)
        UserProfile.objects.get_or_create(user=user, defaults={"role": UserProfile.ROLE_REQUESTER})
        return user


class UserSerializer(serializers.ModelSerializer):
    role = serializers.SerializerMethodField()
    department = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = ("id", "username", "email", "role", "department")

    def get_role(self, obj):
        profile = getattr(obj, "profile", None)
        return profile.role if profile else UserProfile.ROLE_REQUESTER

    def get_department(self, obj):
        profile = getattr(obj, "profile", None)
        return profile.department if profile else "General"


class ForgeTokenObtainPairSerializer(TokenObtainPairSerializer):
    @classmethod
    def get_token(cls, user):
        token = super().get_token(user)
        profile, _ = UserProfile.objects.get_or_create(
            user=user, defaults={"role": UserProfile.ROLE_REQUESTER}
        )
        token["username"] = user.username
        token["role"] = profile.role
        return token

    def validate(self, attrs):
        data = super().validate(attrs)
        profile, _ = UserProfile.objects.get_or_create(
            user=self.user, defaults={"role": UserProfile.ROLE_REQUESTER}
        )
        data["user"] = {
            "id": self.user.id,
            "username": self.user.username,
            "email": self.user.email,
            "role": profile.role,
            "department": profile.department,
        }
        return data
