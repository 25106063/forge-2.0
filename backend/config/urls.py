from django.contrib import admin
from django.urls import path, include
from api.views import health

urlpatterns = [
    path("", health, name="root"),
    path("health/", health, name="health-root"),
    path("admin/", admin.site.urls),
    path("api/", include("api.urls")),
]
