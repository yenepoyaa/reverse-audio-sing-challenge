from django.urls import path
from .views import phonetic_reverse_view, judge_audio_view

urlpatterns = [
    path('phonetic/', phonetic_reverse_view, name='phonetic_reverse'),
    path('judge/', judge_audio_view, name='judge_audio'),
]
