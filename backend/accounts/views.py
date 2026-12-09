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

# Create your views here.
