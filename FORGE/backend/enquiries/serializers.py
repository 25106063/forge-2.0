from rest_framework import serializers

from .models import Enquiry


class EnquirySerializer(serializers.ModelSerializer):
    name = serializers.CharField(max_length=120, trim_whitespace=True)
    email = serializers.EmailField(max_length=254)
    project_type = serializers.ChoiceField(choices=Enquiry.ProjectType.choices)
    message = serializers.CharField(
        min_length=20,
        max_length=5000,
        trim_whitespace=True,
    )

    class Meta:
        model = Enquiry
        fields = ("id", "name", "email", "project_type", "message", "created_at")
        read_only_fields = ("id", "created_at")
