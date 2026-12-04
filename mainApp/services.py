"""Business rules for StockPulse POS (CR-001).

Kept out of the views so they can be unit tested and reused by the API,
the admin and the legacy HTML views.
"""
from dataclasses import dataclass
from datetime import date, datetime, time, timedelta
from decimal import Decimal
from typing import Optional

from django.db import IntegrityError, transaction
from django.db.models import Sum
from django.utils import timezone

from .models import Product, SaleItem, SaleTransaction, StockBatch, Transaction

VELOCITY_WINDOW_DAYS = 14          # SRS 3.4
NO_SALES_ALERT_DAYS = 30           # SRS 3.4: V = 0 and Dexp <= 30 days


# --------------------------------------------------------------------------
# Sales sync (FR-05, FR-06, FR-07, FR-09, NFR-03)
# --------------------------------------------------------------------------

def deduct_fefo(product: Product, quantity: int) -> int:
    """Deduct `quantity` units from the product's batches, earliest expiry first.

    Returns the number of units that could not be found in any batch.
    Must be called inside a transaction.
    """
    remaining = quantity
    batches = (
        StockBatch.objects.select_for_update()
        .filter(product=product, quantity_remaining__gt=0)
        .order_by('expiry_date', 'id')
    )
    for batch in batches:
        if remaining == 0:
            break
        take = min(batch.quantity_remaining, remaining)
        batch.quantity_remaining -= take
        batch.save(update_fields=['quantity_remaining'])
        remaining -= take
    return remaining


@transaction.atomic
def _create_sale(sync_uuid, offline_created_at, items, user) -> SaleTransaction:
    sale = SaleTransaction.objects.create(
        sync_uuid=sync_uuid, offline_created_at=offline_created_at, cashier=user
    )
    username = getattr(user, 'username', '') or 'pos'
    for item in items:
        product = Product.objects.select_for_update().get(pk=item['product'].pk)
        qty = item['quantity']
        has_batches = product.batches.exists()
        shortfall = deduct_fefo(product, qty) if has_batches else max(0, qty - max(product.quantity, 0))

        old_quantity = product.quantity
        product.quantity = max(0, product.quantity - qty)
        product.save(update_fields=['quantity'])
        # Keep the legacy audit trail (Transaction) complete for POS sales.
        Transaction.objects.create(
            product=product, username=username, old_quantity=old_quantity, new_quantity=product.quantity
        )
        SaleItem.objects.create(
            sale=sale, product=product, quantity=qty,
            unit_price=item['unit_price'], stock_shortfall=shortfall,
        )
    return sale


def record_sale(sync_uuid, offline_created_at, items, user=None):
    """Store a POS sale exactly once.

    Returns (sale, created). If a sale with this sync_uuid already exists the
    stored sale is returned and stock is not touched again (FR-07).
    """
    existing = SaleTransaction.objects.filter(sync_uuid=sync_uuid).first()
    if existing:
        return existing, False
    try:
        return _create_sale(sync_uuid, offline_created_at, items, user), True
    except IntegrityError:
        # Two retries of the same sale raced; the other one won.
        return SaleTransaction.objects.get(sync_uuid=sync_uuid), False


# --------------------------------------------------------------------------
# Predictive expiry & burn rate (FR-10, FR-11, SRS 3.4)
# --------------------------------------------------------------------------

def daily_velocity(product: Product, today: Optional[date] = None) -> Decimal:
    """Average units sold per day over the trailing 14 days (FR-10)."""
    now = timezone.now() if today is None else timezone.make_aware(datetime.combine(today, time.max))
    since = now - timedelta(days=VELOCITY_WINDOW_DAYS)
    sold = (
        SaleItem.objects.filter(
            product=product,
            sale__offline_created_at__gt=since,
            sale__offline_created_at__lte=now,
        ).aggregate(total=Sum('quantity'))['total']
        or 0
    )
    return Decimal(sold) / Decimal(VELOCITY_WINDOW_DAYS)


@dataclass
class BatchRisk:
    batch: StockBatch
    daily_velocity: Decimal
    projected_days_to_sell: Optional[int]
    days_until_expiry: int

    @property
    def at_risk(self) -> bool:
        if self.days_until_expiry < 0:
            return True  # already expired and still on the shelf
        if self.daily_velocity == 0:
            return self.days_until_expiry <= NO_SALES_ALERT_DAYS
        return self.projected_days_to_sell > self.days_until_expiry

    @property
    def overrun_days(self) -> int:
        if self.projected_days_to_sell is None:
            return 0
        return max(0, self.projected_days_to_sell - self.days_until_expiry)

    @property
    def value_at_risk(self) -> Decimal:
        return self.batch.quantity_remaining * self.batch.product.unit_price


def assess_batch(batch: StockBatch, velocity: Decimal, today: date) -> BatchRisk:
    days_until_expiry = (batch.expiry_date - today).days
    projected = None
    if velocity > 0:
        projected = int((Decimal(batch.quantity_remaining) / velocity).to_integral_value())
    return BatchRisk(batch, velocity, projected, days_until_expiry)


def expiry_risks(today: Optional[date] = None):
    """Every active batch with its risk, at-risk first, ranked by overrun then value (FR-11)."""
    today = today or timezone.localdate()
    batches = StockBatch.objects.filter(quantity_remaining__gt=0).select_related('product')
    velocities = {}
    risks = []
    for batch in batches:
        if batch.product_id not in velocities:
            velocities[batch.product_id] = daily_velocity(batch.product, today)
        risks.append(assess_batch(batch, velocities[batch.product_id], today))
    risks.sort(key=lambda r: (not r.at_risk, -r.overrun_days, -r.value_at_risk, r.days_until_expiry))
    return risks
