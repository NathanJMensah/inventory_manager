from django.contrib import admin

from mainApp.models import Product, SaleItem, SaleTransaction, StockBatch, Transaction


class StockBatchInline(admin.TabularInline):
    model = StockBatch
    extra = 1


@admin.register(Product)
class ProductAdmin(admin.ModelAdmin):
    list_display = ('name', 'barcode', 'unit_price', 'quantity')
    search_fields = ('name', 'barcode')
    inlines = [StockBatchInline]


@admin.register(StockBatch)
class StockBatchAdmin(admin.ModelAdmin):
    """FR-08: managers record batch numbers, quantities and expiry dates here."""

    list_display = ('batch_code', 'product', 'quantity_remaining', 'expiry_date', 'received_at')
    list_filter = ('expiry_date',)
    search_fields = ('batch_code', 'product__name')


class SaleItemInline(admin.TabularInline):
    model = SaleItem
    extra = 0
    readonly_fields = ('product', 'quantity', 'unit_price', 'stock_shortfall')


@admin.register(SaleTransaction)
class SaleTransactionAdmin(admin.ModelAdmin):
    list_display = ('sync_uuid', 'offline_created_at', 'synced_at', 'cashier')
    readonly_fields = ('sync_uuid', 'offline_created_at', 'synced_at', 'cashier')
    inlines = [SaleItemInline]


# Register the Transaction model
admin.site.register(Transaction)
