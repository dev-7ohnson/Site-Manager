from django.contrib import admin

from django.contrib import admin
from .models import UserProfile, AccountActivity


@admin.register(UserProfile)
class UserProfileAdmin(admin.ModelAdmin):
    list_display = (
        'user',
        'system_role',
        'phone',
        'account_status',
        'email_verified',
        'created_at',
    )

    list_filter = (
        'system_role',
        'account_status',
        'email_verified',
    )

    search_fields = (
        'user__username',
        'user__first_name',
        'user__last_name',
        'user__email',
        'phone',
    )


@admin.register(AccountActivity)
class AccountActivityAdmin(admin.ModelAdmin):
    list_display = (
        'user',
        'action',
        'ip_address',
        'created_at',
    )

    list_filter = ('action', 'created_at')

    search_fields = (
        'user__username',
        'description',
        'ip_address',
    )

    readonly_fields = (
        'user',
        'action',
        'description',
        'ip_address',
        'user_agent',
        'created_at',
    )

# Register your models here.
