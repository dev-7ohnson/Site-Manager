
from django.urls import path

from .views import (
    AttendanceListCreateView,
    AttendanceDetailView,
    AttendanceBreakListCreateView,
    LeaveRequestListCreateView,
    LeaveRequestReviewView,
    AttendanceCorrectionListCreateView,
    AttendanceCorrectionReviewView,
)

urlpatterns = [
    path('', AttendanceListCreateView.as_view()),
    path('<int:pk>/', AttendanceDetailView.as_view()),

    path('breaks/', AttendanceBreakListCreateView.as_view()),

    path('leave/', LeaveRequestListCreateView.as_view()),
    path('leave/<int:pk>/review/', LeaveRequestReviewView.as_view()),

    path('corrections/', AttendanceCorrectionListCreateView.as_view()),
    path(
        'corrections/<int:pk>/review/',
        AttendanceCorrectionReviewView.as_view()
    ),
]
