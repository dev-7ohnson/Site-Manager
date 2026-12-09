
from django.urls import path

from .views import (
    TaskListCreateView,
    TaskDetailView,
    TaskAssignmentListCreateView,
    TaskAssignmentDetailView,
    TaskProgressListCreateView,
    TaskProgressReviewView,
)

urlpatterns = [
    # Tasks
    path(
        '',
        TaskListCreateView.as_view(),
        name='task-list-create'
    ),

    path(
        '<int:pk>/',
        TaskDetailView.as_view(),
        name='task-detail'
    ),

    # Task assignments
    path(
        'assignments/',
        TaskAssignmentListCreateView.as_view(),
        name='task-assignment-list-create'
    ),

    path(
        'assignments/<int:pk>/',
        TaskAssignmentDetailView.as_view(),
        name='task-assignment-detail'
    ),

    # Task progress
    path(
        'progress/',
        TaskProgressListCreateView.as_view(),
        name='task-progress-list-create'
    ),

    path(
        'progress/<int:pk>/review/',
        TaskProgressReviewView.as_view(),
        name='task-progress-review'
    ),
]
