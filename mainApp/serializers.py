from rest_framework import serializers

from .models import Product, SaleTransaction


class ProductSerializer(serializers.ModelSerializer):
    """GET /api/products/ contract (SRS section 5)."""

    total_stock = serializers.IntegerField(source='quantity', read_only=True)

    class Meta:
        model = Product
        fields = ['id', 'name', 'barcode', 'unit_price', 'total_stock']


class SaleItemInputSerializer(serializers.Serializer):
    product_id = serializers.PrimaryKeyRelatedField(source='product', queryset=Product.objects.all())
    quantity = serializers.IntegerField(min_value=1)
    unit_price = serializers.DecimalField(max_digits=10, decimal_places=2, min_value=0)


class SaleSyncSerializer(serializers.Serializer):
    """POST /api/sales/sync/ payload (SRS 5.1)."""

    sync_uuid = serializers.UUIDField()
    offline_created_at = serializers.DateTimeField()
    items = SaleItemInputSerializer(many=True, allow_empty=False)


class SaleResultSerializer(serializers.ModelSerializer):
    total = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)

    class Meta:
        model = SaleTransaction
        fields = ['sync_uuid', 'offline_created_at', 'synced_at', 'total']


class ExpiryRiskSerializer(serializers.Serializer):
    """GET /api/expiry-risk/ contract (SRS 5.1). Built from services.BatchRisk."""

    def to_representation(self, risk):
        batch = risk.batch
        return {
            'batch_code': batch.batch_code,
            'product_id': batch.product_id,
            'product_name': batch.product.name,
            'quantity_remaining': batch.quantity_remaining,
            'expiry_date': batch.expiry_date.isoformat(),
            'daily_velocity': float(round(risk.daily_velocity, 2)),
            'projected_days_to_sell': risk.projected_days_to_sell,
            'days_until_expiry': risk.days_until_expiry,
            'overrun_days': risk.overrun_days,
            'unit_price': str(batch.product.unit_price),
            'value_at_risk': str(risk.value_at_risk),
            'risk_status': 'AT_RISK' if risk.at_risk else 'SAFE',
        }
