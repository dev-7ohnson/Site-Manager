from django.db import models

from django.db import models
from django.contrib.auth.models import User


class UserProfile(models.Model):
    """
    Additional information for every system user.
    Authentication and password management remain handled
    by Django's built-in User model.
    """

    SYSTEM_ROLE_CHOICES = [
        ('ADMIN', 'System Administrator'),
        ('USER', 'Standard User'),
    ]

    ACCOUNT_STATUS_CHOICES = [
        ('ACTIVE', 'Active'),
        ('INACTIVE', 'Inactive'),
        ('SUSPENDED', 'Suspended'),
    ]

    user = models.OneToOneField(
        User,
        on_delete=models.CASCADE,
        related_name='profile'
    )

    system_role = models.CharField(
        max_length=20,
        choices=SYSTEM_ROLE_CHOICES,
        default='USER'
    )

    phone = models.CharField(
        max_length=20,
        blank=True
    )

    profile_photo = models.ImageField(
        upload_to='profiles/',
        null=True,
        blank=True
    )

    account_status = models.CharField(
        max_length=20,
        choices=ACCOUNT_STATUS_CHOICES,
        default='ACTIVE'
    )

    email_verified = models.BooleanField(default=False)

    must_change_password = models.BooleanField(default=False)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['user__username']

    def __str__(self):
        return f"{self.user.username} - {self.system_role}"


class AccountActivity(models.Model):
    """
    Keeps an audit history of important account activities.
    Never store passwords or authentication tokens here.
    """

    ACTION_CHOICES = [
        ('LOGIN', 'Login'),
        ('LOGOUT', 'Logout'),
        ('PASSWORD_CHANGE', 'Password Change'),
        ('ACCOUNT_CREATED', 'Account Created'),
        ('ACCOUNT_UPDATED', 'Account Updated'),
        ('ACCOUNT_SUSPENDED', 'Account Suspended'),
        ('FAILED_LOGIN', 'Failed Login'),
    ]

    user = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='account_activities'
    )

    action = models.CharField(
        max_length=30,
        choices=ACTION_CHOICES
    )

    description = models.TextField(blank=True)

    ip_address = models.GenericIPAddressField(
        null=True,
        blank=True
    )

    user_agent = models.TextField(blank=True)

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']
        verbose_name_plural = 'Account activities'

    def __str__(self):
        username = self.user.username if self.user else 'Unknown user'
        return f"{username} - {self.action}"

# Create your models here.
