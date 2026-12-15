BEGIN;

ALTER TABLE public.pha_medicines
    ADD CONSTRAINT pha_medicines_unit_price_nonnegative
        CHECK (unit_price >= 0 AND unit_price <> 'NaN'::numeric),
    ADD CONSTRAINT pha_medicines_min_stock_nonnegative
        CHECK (min_stock >= 0),
    ADD CONSTRAINT pha_medicines_units_per_package_positive
        CHECK (units_per_package IS NULL OR units_per_package > 0);

ALTER TABLE public.pha_stock_batches
    ADD CONSTRAINT pha_stock_batches_initial_qty_positive
        CHECK (initial_qty > 0),
    ADD CONSTRAINT pha_stock_batches_remaining_qty_nonnegative
        CHECK (remaining_qty >= 0),
    ADD CONSTRAINT pha_stock_batches_purchase_price_nonnegative
        CHECK (purchase_price >= 0 AND purchase_price <> 'NaN'::numeric);

ALTER TABLE public.pha_stock_movements
    ADD CONSTRAINT pha_stock_movements_quantity_nonzero
        CHECK (quantity <> 0),
    ADD CONSTRAINT pha_stock_movements_balance_after_nonnegative
        CHECK (balance_after >= 0);

ALTER TABLE public.pha_prescription_items
    ADD CONSTRAINT pha_prescription_items_quantity_positive
        CHECK (quantity > 0),
    ADD CONSTRAINT pha_prescription_items_dispensed_qty_nonnegative
        CHECK (dispensed_qty >= 0),
    ADD CONSTRAINT pha_prescription_items_dispensed_qty_lte_quantity
        CHECK (dispensed_qty <= quantity),
    ADD CONSTRAINT pha_prescription_items_unit_price_nonnegative
        CHECK (unit_price >= 0 AND unit_price <> 'NaN'::numeric),
    ADD CONSTRAINT pha_prescription_items_subtotal_nonnegative
        CHECK (subtotal >= 0 AND subtotal <> 'NaN'::numeric);

COMMIT;
