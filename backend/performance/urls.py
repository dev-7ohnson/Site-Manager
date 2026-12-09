
from django.urls import path

from .views import (
    PerformanceCriterionListCreateView,
    PerformanceCriterionDetailView,
    PerformanceReviewListCreateView,
    PerformanceReviewDetailView,
    PerformanceScoreListCreateView,
    PerformanceReviewStatusView,
)

urlpatterns = [
    path("criteria/", PerformanceCriterionListCreateView.as_view()),
    path("criteria/<int:pk>/", PerformanceCriterionDetailView.as_view()),

    path("reviews/", PerformanceReviewListCreateView.as_view()),
    path("reviews/<int:pk>/", PerformanceReviewDetailView.as_view()),
    path("reviews/<int:pk>/status/", PerformanceReviewStatusView.as_view()),

    path("scores/", PerformanceScoreListCreateView.as_view()),
]
