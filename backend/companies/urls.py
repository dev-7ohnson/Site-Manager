from django.urls import path

from .views import (
    CompanyCreateView,
    CompanyListView,
    CompanyDetailView,
    CompanyMemberListView,
)

urlpatterns = [
    path('', CompanyListView.as_view(), name='company-list'),

    path('create/', CompanyCreateView.as_view(), name='company-create'),

    path('<int:pk>/', CompanyDetailView.as_view(), name='company-detail'),

    path(
        '<int:company_id>/members/',
        CompanyMemberListView.as_view(),
        name='company-members'
    ),
]