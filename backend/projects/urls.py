
from django.urls import path

from .views import (
    ProjectListCreateView,
    ProjectDetailView,
    ConstructionSiteListCreateView,
    ConstructionSiteDetailView,
)

urlpatterns = [
    path('', ProjectListCreateView.as_view(), name='project-list-create'),

    path('<int:pk>/', ProjectDetailView.as_view(), name='project-detail'),

    path('sites/', ConstructionSiteListCreateView.as_view(), name='site-list-create'),

    path('sites/<int:pk>/', ConstructionSiteDetailView.as_view(), name='site-detail'),
]
