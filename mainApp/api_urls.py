from django.urls import path

from . import api

urlpatterns = [
    path('products/', api.ProductListView.as_view(), name='api-products'),
    path('sales/sync/', api.SaleSyncView.as_view(), name='api-sales-sync'),
    path('expiry-risk/', api.ExpiryRiskView.as_view(), name='api-expiry-risk'),
]
