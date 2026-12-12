from django.shortcuts import render

from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.db import transaction

from rest_framework import generics, permissions, status
from rest_framework.parsers import MultiPartParser, FormParser
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import UserProfile, AccountActivity
from .serializers import (
    UserRegistrationSerializer,
    UserProfileSerializer,
    LogoutSerializer,
    PasswordChangeSerializer,
)
from companies.models import CompanyMember

User = get_user_model()


class UserRegistrationView(generics.CreateAPIView):
    queryset = User.objects.all()
    serializer_class = UserRegistrationSerializer
    permission_classes = [permissions.AllowAny]


class UserProfileView(generics.RetrieveUpdateAPIView):
    serializer_class = UserProfileSerializer
    permission_classes = [permissions.IsAuthenticated]
    parser_classes = [MultiPartParser, FormParser]

    def get_object(self):
        profile, created = UserProfile.objects.get_or_create(
            user=self.request.user
        )
        return profile


class LogoutView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        serializer = LogoutSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        serializer.validated_data['token'].blacklist()

        AccountActivity.objects.create(
            user=request.user,
            action='LOGOUT',
            description='User logged out.'
        )

        return Response(
            {'message': 'Successfully logged out.'},
            status=status.HTTP_200_OK
        )


class PasswordChangeView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        serializer = PasswordChangeSerializer(
            data=request.data,
            context={'request': request}
        )

        serializer.is_valid(raise_exception=True)

        with transaction.atomic():
            user = request.user
            user.set_password(
                serializer.validated_data['new_password']
            )
            user.save()

            AccountActivity.objects.create(
                user=user,
                action='PASSWORD_CHANGE',
                description='User changed their password.'
            )

        return Response(
            {'message': 'Password changed successfully.'},
            status=status.HTTP_200_OK
        )
class CurrentUserView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        user = request.user

        memberships = CompanyMember.objects.filter(
            user=user
        ).select_related("company").order_by("company__name")

        membership_data = [
            {
                "id": membership.id,
                "company_id": membership.company_id,
                "company_name": membership.company.name,
                "role": membership.role,
            }
            for membership in memberships
        ]

        roles = [item["role"] for item in membership_data]

        management_roles = ["OWNER", "EMPLOYER", "MANAGER"]

        has_management_access = (
            user.is_staff or
            any(role in management_roles for role in roles)
        )

        is_employee = (
            bool(roles) and
            all(role == "EMPLOYEE" for role in roles)
        )

        if user.is_staff:
            account_role = "ADMIN"
        elif has_management_access:
            account_role = "MANAGEMENT"
        elif is_employee:
            account_role = "EMPLOYEE"
        else:
            account_role = "UNASSIGNED"

        return Response({
            "id": user.id,
            "username": user.username,
            "first_name": user.first_name,
            "last_name": user.last_name,
            "email": user.email,
            "is_staff": user.is_staff,
            "role": account_role,
            "is_employee": is_employee,
            "has_management_access": has_management_access,
            "memberships": membership_data,
        })
# Create your views here.
