from django.db import models


class Enquiry(models.Model):
    class ProjectType(models.TextChoices):
        PRODUCT = "product", "A digital product"
        WEBSITE = "website", "A website or landing page"
        DESIGN = "design", "Product design or UX"
        PERFORMANCE = "performance", "A performance overhaul"
        OTHER = "other", "Something else"

    name = models.CharField(max_length=120)
    email = models.EmailField(max_length=254)
    project_type = models.CharField(max_length=20, choices=ProjectType.choices)
    message = models.TextField(max_length=5000)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.name} — {self.get_project_type_display()}"
