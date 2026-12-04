"""Seed demo data for the SRS acceptance tests (AT-01..AT-04).

    python manage.py seed_demo            # products, batches and 14 days of sales
    python manage.py seed_demo --token    # also print an API token for the POS client
"""
import uuid
from datetime import timedelta
from decimal import Decimal

from django.contrib.auth.models import User
from django.core.management.base import BaseCommand
from django.utils import timezone
from rest_framework.authtoken.models import Token

from mainApp.models import Product, SaleItem, SaleTransaction, StockBatch

PRODUCTS = [
    # name, barcode, price, [(batch_code, qty, days_to_expiry)], units sold in last 14 days
    ('Canned Milk 400g', '6001000000011', '12.00', [('BATCH-2401', 340, 24)], 70),   # AT_RISK (SRS example)
    ('Fresh Bread Loaf', '6001000000028', '15.00', [('BREAD-0412', 20, 3)], 140),    # SAFE: sells 10/day
    ('Yoghurt 500ml', '6001000000035', '9.50', [('YOG-1101', 60, 12), ('YOG-1120', 80, 40)], 28),
    ('Rice 5kg', '6001000000042', '95.00', [('RICE-0901', 40, 300)], 14),             # SAFE
    ('Tomato Paste 70g', '6001000000059', '3.50', [('TOM-0815', 25, 20)], 0),        # AT_RISK: no sales, <30 days
]


class Command(BaseCommand):
    help = 'Create demo products, expiry batches and recent sales for StockPulse POS.'

    def add_arguments(self, parser):
        parser.add_argument('--token', action='store_true', help='Create a "pos" user and print its API token.')

    def handle(self, *args, **options):
        now = timezone.now()
        today = timezone.localdate()
        for name, barcode, price, batches, sold in PRODUCTS:
            product, _ = Product.objects.update_or_create(
                barcode=barcode, defaults={'name': name, 'unit_price': Decimal(price), 'img': '', 'quantity': 0}
            )
            for code, qty, days in batches:
                StockBatch.objects.update_or_create(
                    batch_code=code,
                    defaults={'product': product, 'quantity_remaining': qty, 'expiry_date': today + timedelta(days=days)},
                )
            product.quantity = sum(b.quantity_remaining for b in product.batches.all())
            product.save(update_fields=['quantity'])
            if sold and not SaleItem.objects.filter(product=product).exists():
                per_day = sold // 14
                for day in range(14):
                    sale = SaleTransaction.objects.create(
                        sync_uuid=uuid.uuid4(), offline_created_at=now - timedelta(days=day, hours=1)
                    )
                    SaleItem.objects.create(sale=sale, product=product, quantity=per_day, unit_price=product.unit_price)
            self.stdout.write(f'  {name}: {product.quantity} in stock')

        if options['token']:
            user, created = User.objects.get_or_create(username='pos')
            if created:
                user.set_unusable_password()
                user.save()
            token, _ = Token.objects.get_or_create(user=user)
            self.stdout.write(f'API token for the POS client (VITE_API_TOKEN): {token.key}')
        self.stdout.write(self.style.SUCCESS('Demo data ready.'))
