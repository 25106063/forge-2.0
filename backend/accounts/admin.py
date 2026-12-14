from django.contrib import admin
from django.contrib.auth.admin import UserAdmin
from .models import LoginApproval, User


@admin.register(User)
class ForgeUserAdmin(UserAdmin):
    fieldsets = UserAdmin.fieldsets + (("Profile", {"fields": ("bio", "is_hod")}),)
    add_fieldsets = UserAdmin.add_fieldsets + ((None, {"fields": ("email",)}),)


@admin.register(LoginApproval)
class LoginApprovalAdmin(admin.ModelAdmin):
    list_display = ("user", "status", "created_at", "reviewed_by", "reviewed_at")
    list_filter = ("status",)
    readonly_fields = ("id", "user", "status", "created_at", "reviewed_by", "reviewed_at", "consumed_at")
