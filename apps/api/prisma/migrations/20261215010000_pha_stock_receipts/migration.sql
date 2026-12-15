BEGIN;

CREATE TABLE public.pha_stock_receipts (
    request_id UUID NOT NULL,
    request_hash CHAR(64) NOT NULL,
    canonical_version SMALLINT NOT NULL DEFAULT 1,
    medicine_id TEXT NOT NULL,
    batch_id TEXT NOT NULL,
    movement_id TEXT NOT NULL,
    batch_number TEXT NOT NULL,
    expired_date DATE NOT NULL,
    quantity INTEGER NOT NULL,
    submitted_purchase_price NUMERIC(12,2),
    notes TEXT,
    balance_after INTEGER NOT NULL,
    actor_id TEXT NOT NULL,
    created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT pha_stock_receipts_pkey PRIMARY KEY (request_id),
    CONSTRAINT pha_stock_receipts_medicine_id_fkey FOREIGN KEY (medicine_id)
        REFERENCES public.pha_medicines(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT pha_stock_receipts_batch_id_fkey FOREIGN KEY (batch_id)
        REFERENCES public.pha_stock_batches(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT pha_stock_receipts_movement_id_fkey FOREIGN KEY (movement_id)
        REFERENCES public.pha_stock_movements(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT pha_stock_receipts_actor_id_fkey FOREIGN KEY (actor_id)
        REFERENCES public.core_users(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
    CONSTRAINT pha_stock_receipts_quantity_positive CHECK (quantity > 0),
    CONSTRAINT pha_stock_receipts_balance_after_nonnegative CHECK (balance_after >= 0),
    CONSTRAINT pha_stock_receipts_submitted_purchase_price_nonnegative CHECK (
        submitted_purchase_price IS NULL OR
        (submitted_purchase_price >= 0 AND submitted_purchase_price <> 'NaN'::numeric)
    ),
    CONSTRAINT pha_stock_receipts_canonical_version_valid CHECK (canonical_version = 1)
);

CREATE UNIQUE INDEX pha_stock_receipts_movement_id_key
    ON public.pha_stock_receipts (movement_id);
CREATE INDEX pha_stock_receipts_medicine_id_created_at_request_id_idx
    ON public.pha_stock_receipts (medicine_id, created_at, request_id);
CREATE INDEX pha_stock_receipts_batch_id_created_at_request_id_idx
    ON public.pha_stock_receipts (batch_id, created_at, request_id);
CREATE INDEX pha_stock_receipts_actor_id_idx
    ON public.pha_stock_receipts (actor_id);

COMMIT;
