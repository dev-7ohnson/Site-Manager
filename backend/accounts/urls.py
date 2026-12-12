
from django.urls import path

from .views import (
    UserRegistrationView,
    UserProfileView,
    LogoutView,
    PasswordChangeView,
    CurrentUserView,
)

urlpatterns = [
    path('register/', UserRegistrationView.as_view(), name='register'),
    path('profile/', UserProfileView.as_view(), name='profile'),
    path('logout/', LogoutView.as_view(), name='logout'),
    path(
        'password/change/',
        PasswordChangeView.as_view(),
        name='password-change'
    ),
    path('me/', CurrentUserView.as_view(), name='current-user'),
]
