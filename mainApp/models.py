import uuid

from django.conf import settings
from django.db import models


class Product(models.Model):
    name = models.CharField(max_length=200)
    # Legacy aggregate stock count, still used by the server-rendered views.
    # For products that have batches it is kept equal to the sum of their
    # StockBatch.quantity_remaining by the sale service (CR-001).
    quantity = models.IntegerField()
    img = models.CharField(max_length=2000)
    barcode = models.CharField(max_length=100, unique=True, null=True, blank=True, default='default_barcode_value')  # Unique barcode for each product
    # CR-001 / SRS 3.3: selling price used by the POS client.
    unit_price = models.DecimalField(max_digits=10, decimal_places=2, default=0)

    def __str__(self) -> str:
        return self.name


class Transaction(models.Model):
    product = models.ForeignKey(Product, on_delete=models.CASCADE, related_name='transactions')
    #https://docs.djangoproject.com/en/5.1/topics/db/examples/many_to_one/
    username = models.CharField(max_length=100)  # Store username as a string
    old_quantity = models.IntegerField()
    new_quantity = models.IntegerField()
    timestamp = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.username} changed {self.product.name} from {self.old_quantity} to {self.new_quantity} on {self.timestamp}"


class StockBatch(models.Model):
    """A received lot of one product with its own expiry date (SRS 3.3, FR-08)."""

    product = models.ForeignKey(Product, on_delete=models.CASCADE, related_name='batches')
    batch_code = models.CharField(max_length=64, unique=True)
    quantity_remaining = models.PositiveIntegerField()
    expiry_date = models.DateField()
    received_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['expiry_date', 'id']  # FEFO order (FR-09)
        verbose_name_plural = 'stock batches'

    def __str__(self) -> str:
        return f"{self.batch_code} ({self.product.name}, exp {self.expiry_date})"


class SaleTransaction(models.Model):
    """One POS checkout, possibly recorded offline and synced later (FR-05..FR-07)."""

    sync_uuid = models.UUIDField(unique=True, default=uuid.uuid4, editable=False)
    offline_created_at = models.DateTimeField()
    synced_at = models.DateTimeField(auto_now_add=True)
    cashier = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL, related_name='sales'
    )

    class Meta:
        ordering = ['-offline_created_at']

    def __str__(self) -> str:
        return f"Sale {self.sync_uuid} at {self.offline_created_at:%Y-%m-%d %H:%M}"

    @property
    def total(self):
        return sum((item.line_total for item in self.items.all()), start=0)


class SaleItem(models.Model):
    sale = models.ForeignKey(SaleTransaction, on_delete=models.CASCADE, related_name='items')
    product = models.ForeignKey(Product, on_delete=models.PROTECT, related_name='sale_items')
    quantity = models.PositiveIntegerField()
    unit_price = models.DecimalField(max_digits=10, decimal_places=2)
    # Units sold offline that the server could not find in stock. Kept for the
    # manager to reconcile instead of rejecting a sale that already happened.
    stock_shortfall = models.PositiveIntegerField(default=0)

    def __str__(self) -> str:
        return f"{self.quantity} x {self.product.name}"

    @property
    def line_total(self):
        return self.quantity * self.unit_price
