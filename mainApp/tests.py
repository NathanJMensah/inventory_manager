import os
import subprocess
import sys
import uuid
from datetime import timedelta
from decimal import Decimal

from django.contrib.auth.models import User
from django.conf import settings
from django.test import SimpleTestCase, TestCase
from django.urls import reverse
from django.utils import timezone
from rest_framework.authtoken.models import Token
from rest_framework.test import APIClient

from . import services
from .models import Product, SaleItem, SaleTransaction, StockBatch, Transaction


class LegacyViewCharacterisationTests(TestCase):
    """Pin the behaviour of the inherited HTML views before we evolve them (NFR-04)."""

    def setUp(self):
        self.user = User.objects.create_user('cashier', password='pw-123456!')
        self.client.force_login(self.user)
        self.product = Product.objects.create(name='Milo 400g', quantity=10, img='x', barcode='111')

    def test_index_requires_login(self):
        self.client.logout()
        response = self.client.get('/')
        self.assertEqual(response.status_code, 302)
        self.assertIn('/login/', response['Location'])

    def test_sub_reduces_quantity_and_logs_transaction(self):
        self.client.post('/sub/', {'val': 3, 'product_id': self.product.pk})
        self.product.refresh_from_db()
        self.assertEqual(self.product.quantity, 7)
        log = Transaction.objects.get()
        self.assertEqual((log.username, log.old_quantity, log.new_quantity), ('cashier', 10, 7))

    def test_returnitem_increases_quantity(self):
        self.client.post('/returnitem/', {'val': 2, 'product_id': self.product.pk})
        self.product.refresh_from_db()
        self.assertEqual(self.product.quantity, 12)

    def test_products_page_shows_total_quantity(self):
        Product.objects.create(name='Sugar', quantity=5, img='x', barcode='222')
        response = self.client.get('/products/')
        self.assertEqual(response.context['tot'], 15)


class SellRestockValidationTests(TestCase):
    """CR-003: the legacy sell/restock pages reject bad input instead of corrupting stock (#22, #23)."""

    def setUp(self):
        self.user = User.objects.create_user('cashier', password='pw-123456!')
        self.client.force_login(self.user)
        self.product = Product.objects.create(name='Milo 400g', quantity=10, img='x', barcode='111')

    def assertStockUnchanged(self):
        self.product.refresh_from_db()
        self.assertEqual(self.product.quantity, 10)
        self.assertFalse(Transaction.objects.exists())

    def test_oversell_is_rejected_with_message(self):
        response = self.client.post('/sub/', {'val': 15, 'product_id': self.product.pk}, follow=True)
        self.assertStockUnchanged()
        self.assertContains(response, 'only 10 in stock')

    def test_selling_exact_stock_reaches_zero(self):
        self.client.post('/sub/', {'val': 10, 'product_id': self.product.pk})
        self.product.refresh_from_db()
        self.assertEqual(self.product.quantity, 0)

    def test_zero_negative_and_non_numeric_quantities_are_rejected(self):
        for url in ('/sub/', '/returnitem/'):
            for val in ('0', '-3', 'abc', ''):
                with self.subTest(url=url, val=val):
                    response = self.client.post(url, {'val': val, 'product_id': self.product.pk})
                    self.assertRedirects(response, '/')
                    self.assertStockUnchanged()

    def test_unknown_or_malformed_product_id_returns_404(self):
        for url in ('/sub/', '/returnitem/'):
            for product_id in ('9999', 'abc', ''):
                with self.subTest(url=url, product_id=product_id):
                    response = self.client.post(url, {'val': 1, 'product_id': product_id})
                    self.assertEqual(response.status_code, 404)
        self.assertStockUnchanged()

    def test_products_with_the_same_name_are_kept_apart(self):
        twin = Product.objects.create(name='Milo 400g', quantity=4, img='x', barcode='112')
        self.client.post('/sub/', {'val': 3, 'product_id': twin.pk})
        twin.refresh_from_db()
        self.assertEqual(twin.quantity, 1)
        self.product.refresh_from_db()
        self.assertEqual(self.product.quantity, 10)

    def test_get_request_does_not_change_stock(self):
        response = self.client.get('/sub/')
        self.assertRedirects(response, '/')
        self.assertStockUnchanged()

    def test_home_page_forms_post_product_id(self):
        response = self.client.get('/')
        self.assertContains(response, f'value="{self.product.pk}" name="product_id"', count=2)


class ProductionSettingsTests(SimpleTestCase):
    """#26: on Render the app must not silently run with DEBUG on or the dev SECRET_KEY."""

    def load_settings(self, **env):
        clean = {k: v for k, v in os.environ.items()
                 if k not in ('SECRET_KEY', 'DEBUG', 'RENDER', 'DATABASE_URL')}
        code = ('import inventoryManager.settings as s; '
                'print(s.DEBUG, getattr(s, "SECURE_HSTS_SECONDS", 0))')
        return subprocess.run([sys.executable, '-c', code], env={**clean, **env},
                              capture_output=True, text=True, cwd=settings.BASE_DIR)

    def test_render_without_secret_key_refuses_to_start(self):
        result = self.load_settings(RENDER='true')
        self.assertNotEqual(result.returncode, 0)
        self.assertIn('Set the SECRET_KEY', result.stderr)

    def test_render_defaults_to_debug_off_with_hsts(self):
        result = self.load_settings(RENDER='true', SECRET_KEY='a-real-secret')
        self.assertEqual(result.stdout.split(), ['False', '31536000'])

    def test_local_development_defaults_to_debug_on(self):
        result = self.load_settings()
        self.assertEqual(result.stdout.split(), ['True', '0'])


class ApiTestCase(TestCase):
    def setUp(self):
        self.user = User.objects.create_user('pos', password='pw-123456!')
        self.api = APIClient()
        self.api.credentials(HTTP_AUTHORIZATION='Token ' + Token.objects.create(user=self.user).key)
        self.milk = Product.objects.create(
            name='Canned Milk 400g', quantity=30, img='x', barcode='6001', unit_price=Decimal('12.00')
        )
        self.today = timezone.localdate()

    def batch(self, code, qty, days, product=None):
        return StockBatch.objects.create(
            product=product or self.milk, batch_code=code, quantity_remaining=qty,
            expiry_date=self.today + timedelta(days=days),
        )

    def sale_payload(self, qty=2, product=None, sync_uuid=None):
        return {
            'sync_uuid': str(sync_uuid or uuid.uuid4()),
            'offline_created_at': timezone.now().isoformat(),
            'items': [{'product_id': (product or self.milk).id, 'quantity': qty, 'unit_price': '12.00'}],
        }


class AuthAndProductsApiTests(ApiTestCase):
    def test_api_requires_token(self):
        response = APIClient().get('/api/products/')
        self.assertEqual(response.status_code, 401)

    def test_products_contract(self):
        response = self.api.get('/api/products/')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            response.json(),
            [{'id': self.milk.id, 'name': 'Canned Milk 400g', 'barcode': '6001',
              'unit_price': '12.00', 'total_stock': 30}],
        )

    def test_cors_allows_pos_origin_only(self):
        ok = self.api.get('/api/products/', HTTP_ORIGIN='http://localhost:5173')
        bad = self.api.get('/api/products/', HTTP_ORIGIN='https://evil.example')
        self.assertEqual(ok['Access-Control-Allow-Origin'], 'http://localhost:5173')
        self.assertNotIn('Access-Control-Allow-Origin', bad)


class SaleSyncApiTests(ApiTestCase):
    def test_new_sale_is_stored_and_stock_deducted_fefo(self):
        late = self.batch('B-LATE', 20, 60)
        early = self.batch('B-EARLY', 10, 10)
        response = self.api.post('/api/sales/sync/', self.sale_payload(qty=12), format='json')

        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.json()['status'], 'created')
        early.refresh_from_db(); late.refresh_from_db(); self.milk.refresh_from_db()
        self.assertEqual(early.quantity_remaining, 0)   # earliest expiry emptied first
        self.assertEqual(late.quantity_remaining, 18)
        self.assertEqual(self.milk.quantity, 18)
        self.assertEqual(SaleItem.objects.get().stock_shortfall, 0)
        self.assertEqual(Transaction.objects.get().new_quantity, 18)  # legacy audit kept

    def test_replaying_same_sync_uuid_is_idempotent(self):
        self.batch('B1', 30, 30)
        payload = self.sale_payload(qty=5)
        first = self.api.post('/api/sales/sync/', payload, format='json')
        second = self.api.post('/api/sales/sync/', payload, format='json')

        self.assertEqual(first.status_code, 201)
        self.assertEqual(second.status_code, 200)
        self.assertEqual(second.json()['status'], 'duplicate')
        self.assertEqual(SaleTransaction.objects.count(), 1)
        self.milk.refresh_from_db()
        self.assertEqual(self.milk.quantity, 25)

    def test_batch_payload_of_five_offline_sales(self):
        self.batch('B1', 30, 30)
        sales = [self.sale_payload(qty=1) for _ in range(5)]
        response = self.api.post('/api/sales/sync/', sales, format='json')

        self.assertEqual(response.status_code, 201)
        self.assertEqual(len(response.json()), 5)
        self.assertEqual(SaleTransaction.objects.count(), 5)
        retry = self.api.post('/api/sales/sync/', sales, format='json')
        self.assertEqual(retry.status_code, 200)
        self.assertEqual(SaleTransaction.objects.count(), 5)  # AT-03: zero duplicates

    def test_offline_oversell_is_recorded_as_shortfall_not_rejected(self):
        self.batch('B1', 3, 30)
        response = self.api.post('/api/sales/sync/', self.sale_payload(qty=5), format='json')
        self.assertEqual(response.status_code, 201)
        self.assertEqual(SaleItem.objects.get().stock_shortfall, 2)
        self.milk.refresh_from_db()
        self.assertEqual(self.milk.quantity, 25)

    def test_product_without_batches_uses_legacy_quantity(self):
        response = self.api.post('/api/sales/sync/', self.sale_payload(qty=40), format='json')
        self.assertEqual(response.status_code, 201)
        self.milk.refresh_from_db()
        self.assertEqual(self.milk.quantity, 0)
        self.assertEqual(SaleItem.objects.get().stock_shortfall, 10)

    def test_invalid_payloads_are_rejected(self):
        bad_product = self.sale_payload()
        bad_product['items'][0]['product_id'] = 9999
        no_items = self.sale_payload(); no_items['items'] = []
        zero_qty = self.sale_payload(qty=0)
        for payload in (bad_product, no_items, zero_qty, {'items': []}):
            with self.subTest(payload=payload):
                response = self.api.post('/api/sales/sync/', payload, format='json')
                self.assertEqual(response.status_code, 400)
        self.assertEqual(SaleTransaction.objects.count(), 0)

    def test_failed_sale_rolls_back_completely(self):
        self.batch('B1', 30, 30)
        payload = self.sale_payload(qty=2)
        payload['items'].append({'product_id': self.milk.id, 'quantity': 1, 'unit_price': '-1'})
        response = self.api.post('/api/sales/sync/', payload, format='json')
        self.assertEqual(response.status_code, 400)
        self.milk.refresh_from_db()
        self.assertEqual(self.milk.quantity, 30)


class ExpiryRiskTests(ApiTestCase):
    def sell(self, product, qty, days_ago):
        sale = SaleTransaction.objects.create(offline_created_at=timezone.now() - timedelta(days=days_ago))
        SaleItem.objects.create(sale=sale, product=product, quantity=qty, unit_price=product.unit_price)

    def test_velocity_uses_trailing_14_days_only(self):
        self.sell(self.milk, 70, days_ago=1)
        self.sell(self.milk, 100, days_ago=20)  # outside the window
        self.assertEqual(services.daily_velocity(self.milk), Decimal(5))

    def test_srs_worked_example_is_at_risk(self):
        # SRS 3.4: 340 units at 5/day = 68 days to sell, expiry in 24 days -> overrun 44.
        self.batch('BATCH-2401', 340, 24)
        self.sell(self.milk, 70, days_ago=2)
        response = self.api.get('/api/expiry-risk/')
        row = response.json()[0]
        self.assertEqual(row['batch_code'], 'BATCH-2401')
        self.assertEqual(row['daily_velocity'], 5.0)
        self.assertEqual(row['projected_days_to_sell'], 68)
        self.assertEqual(row['days_until_expiry'], 24)
        self.assertEqual(row['overrun_days'], 44)
        self.assertEqual(row['value_at_risk'], '4080.00')
        self.assertEqual(row['risk_status'], 'AT_RISK')

    def test_fast_moving_batch_is_safe(self):
        self.batch('FAST', 20, 30)
        self.sell(self.milk, 70, days_ago=1)  # 5/day -> 4 days to sell
        self.assertEqual(self.api.get('/api/expiry-risk/').json()[0]['risk_status'], 'SAFE')

    def test_no_sales_flags_only_batches_expiring_within_30_days(self):
        self.batch('SOON', 10, 30)
        self.batch('LATER', 10, 31)
        status = {r['batch_code']: r['risk_status'] for r in self.api.get('/api/expiry-risk/').json()}
        self.assertEqual(status, {'SOON': 'AT_RISK', 'LATER': 'SAFE'})

    def test_expired_batch_is_at_risk(self):
        self.batch('OLD', 5, -1)
        self.sell(self.milk, 140, days_ago=1)
        self.assertEqual(self.api.get('/api/expiry-risk/').json()[0]['risk_status'], 'AT_RISK')

    def test_empty_batches_are_excluded_and_ranking_by_overrun(self):
        sugar = Product.objects.create(name='Sugar', quantity=0, img='x', barcode='7001', unit_price=Decimal('5'))
        self.batch('EMPTY', 0, 5)
        self.batch('SMALL-OVERRUN', 80, 10)            # 16 days to sell, overrun 6
        self.batch('BIG-OVERRUN', 200, 10, sugar)      # 40 days to sell, overrun 30
        self.sell(self.milk, 70, days_ago=1)
        self.sell(sugar, 70, days_ago=1)
        codes = [r['batch_code'] for r in self.api.get('/api/expiry-risk/').json()]
        self.assertEqual(codes, ['BIG-OVERRUN', 'SMALL-OVERRUN'])

    def test_status_filter(self):
        self.batch('SOON', 10, 3)
        self.batch('LATER', 10, 90)
        rows = self.api.get('/api/expiry-risk/?status=AT_RISK').json()
        self.assertEqual([r['batch_code'] for r in rows], ['SOON'])
