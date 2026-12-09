
from django.db import transaction
from rest_framework import serializers

from .models import Company, CompanyMember


class CompanySerializer(serializers.ModelSerializer):
    class Meta:
        model = Company
        fields = [
            'id',
            'name',
            'registration_number',
            'email',
            'phone',
            'address',
            'created_at',
        ]
        read_only_fields = ['id', 'created_at']


class CompanyCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model = Company
        fields = [
            'name',
            'registration_number',
            'email',
            'phone',
            'address',
        ]

    @transaction.atomic
    def create(self, validated_data):
        user = self.context['request'].user

        company = Company.objects.create(**validated_data)

        CompanyMember.objects.create(
            user=user,
            company=company,
            role='OWNER',
        )

        return company



class CompanyMemberSerializer(serializers.ModelSerializer):
    username = serializers.CharField(
        source='user.username',
        read_only=True
    )

    first_name = serializers.CharField(
        source='user.first_name',
        read_only=True
    )

    last_name = serializers.CharField(
        source='user.last_name',
        read_only=True
    )

    email = serializers.EmailField(
        source='user.email',
        read_only=True
    )

    class Meta:
        model = CompanyMember
        fields = [
            'id',
            'username',
            'first_name',
            'last_name',
            'email',
            'role',
        ]
        read_only_fields = fields