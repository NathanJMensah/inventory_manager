"""Django REST API for the StockPulse POS client (CR-001, SRS section 5)."""
from rest_framework import generics, status
from rest_framework.response import Response
from rest_framework.views import APIView

from . import services
from .models import Product
from .serializers import (
    ExpiryRiskSerializer,
    ProductSerializer,
    SaleResultSerializer,
    SaleSyncSerializer,
)


class ProductListView(generics.ListAPIView):
    """GET /api/products/ (FR-02)."""

    queryset = Product.objects.order_by('name')
    serializer_class = ProductSerializer


class SaleSyncView(APIView):
    """POST /api/sales/sync/ (FR-06, FR-07, FR-09, NFR-03).

    Accepts one sale object or a list of them. Returns 201 when at least one
    sale was newly stored and 200 when every sale was already known.
    """

    def post(self, request):
        many = isinstance(request.data, list)
        serializer = SaleSyncSerializer(data=request.data, many=many)
        serializer.is_valid(raise_exception=True)
        payloads = serializer.validated_data if many else [serializer.validated_data]

        results, any_created = [], False
        for payload in payloads:
            sale, created = services.record_sale(
                payload['sync_uuid'], payload['offline_created_at'], payload['items'], request.user
            )
            any_created = any_created or created
            results.append({**SaleResultSerializer(sale).data, 'status': 'created' if created else 'duplicate'})

        body = results if many else results[0]
        return Response(body, status=status.HTTP_201_CREATED if any_created else status.HTTP_200_OK)


class ExpiryRiskView(APIView):
    """GET /api/expiry-risk/ (FR-11). ?status=AT_RISK returns only flagged batches."""

    def get(self, request):
        risks = services.expiry_risks()
        wanted = request.query_params.get('status')
        if wanted:
            risks = [r for r in risks if ('AT_RISK' if r.at_risk else 'SAFE') == wanted.upper()]
        return Response(ExpiryRiskSerializer(risks, many=True).data)
