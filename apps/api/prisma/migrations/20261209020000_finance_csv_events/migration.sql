BEGIN;

-- Maintain an append-only export projection. Clinical notes and patient master data are never copied.
CREATE TABLE "fin_export_events" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "dataset" TEXT NOT NULL,
  "event_code" TEXT NOT NULL,
  "source_id" TEXT NOT NULL,
  "occurred_at" TIMESTAMP(3) NOT NULL,
  "recorded_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "is_dummy" BOOLEAN NOT NULL,
  "baseline" BOOLEAN NOT NULL DEFAULT false,
  "amount" DECIMAL(20,2),
  "fields" JSONB NOT NULL,
  CONSTRAINT "fin_export_events_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "fin_export_events_period_idx"
  ON "fin_export_events" ("is_dummy", "baseline", "dataset", "occurred_at");

CREATE INDEX "fin_export_events_source_idx"
  ON "fin_export_events" ("dataset", "source_id", "recorded_at");

CREATE FUNCTION fin_invoice_fields(doc bil_invoices) RETURNS jsonb
  LANGUAGE SQL STABLE AS $$
  SELECT COALESCE(
    (SELECT (original_event.fields - 'gross' - 'discount' - 'tax' - 'invoice_status')
      FROM fin_export_events original_event WHERE original_event.dataset = 'invoices' AND original_event.source_id = doc.id
      ORDER BY original_event.recorded_at ASC, original_event.id ASC LIMIT 1),
    jsonb_build_object(
      'invoice_number', doc.invoice_number, 'payer_type', doc.payer_type,
      'care_type', visit.care_type, 'clinic_unit_code', unit.code
    )
  ) || jsonb_build_object('invoice_status', doc.status)
  FROM reg_registrations visit
  JOIN core_clinic_units unit ON unit.id = visit.polyclinic_id
  WHERE visit.id = doc.registration_id;
$$;

CREATE FUNCTION fin_invoice_is_dummy(doc bil_invoices) RETURNS boolean
  LANGUAGE SQL STABLE AS $$
  SELECT doc.is_dummy OR visit.is_dummy
  FROM reg_registrations visit WHERE visit.id = doc.registration_id;
$$;

CREATE FUNCTION fin_write_invoice_line(
  doc bil_invoices, item bil_invoice_items, event_name text, direction integer, event_at timestamp, initial boolean
) RETURNS void LANGUAGE SQL AS $$
  INSERT INTO fin_export_events (dataset, event_code, source_id, occurred_at, is_dummy, baseline, amount, fields)
  VALUES (
    'invoice_lines', event_name, item.id, event_at, fin_invoice_is_dummy(doc), initial,
    item.subtotal * direction,
    fin_invoice_fields(doc) || jsonb_build_object(
      'invoice_id', doc.id, 'tariff_component', item.item_category,
      'revenue_unit_code', CASE item.item_category
        WHEN 'PHA_MEDICATION' THEN 'PHARMACY'
        WHEN 'REGISTRATION' THEN 'REGISTRATION'
        WHEN 'CLN_PROCEDURE' THEN fin_invoice_fields(doc)->>'clinic_unit_code'
        WHEN 'CONSULTATION' THEN fin_invoice_fields(doc)->>'clinic_unit_code'
        ELSE NULL
      END,
      'quantity', item.quantity * direction, 'unit_price', item.unit_price::text,
      'reference_type', CASE WHEN item.reference_type IN ('PHA_PRESCRIPTION_ITEM', 'REGISTRATION', 'CLN_PROCEDURE')
        THEN item.reference_type END
    )
  );
$$;

CREATE FUNCTION fin_write_invoice(
  doc bil_invoices, event_name text, event_at timestamp, initial boolean,
  gross numeric, discount numeric, tax numeric, net numeric
) RETURNS void LANGUAGE SQL AS $$
  INSERT INTO fin_export_events (dataset, event_code, source_id, occurred_at, is_dummy, baseline, amount, fields)
  VALUES (
    'invoices', event_name, doc.id, event_at, fin_invoice_is_dummy(doc), initial, net,
    fin_invoice_fields(doc) || jsonb_build_object(
      'gross', gross::text, 'discount', discount::text, 'tax', tax::text
    )
  );
$$;

CREATE FUNCTION fin_capture_invoice() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  line bil_invoice_items;
  event_at timestamp := (transaction_timestamp() AT TIME ZONE 'UTC');
BEGIN
  IF NEW.status NOT IN ('ISSUED', 'PARTIAL', 'PAID', 'VOID') THEN RETURN NEW; END IF;
  IF TG_OP = 'INSERT' THEN
    IF NEW.status <> 'VOID' THEN
      PERFORM fin_write_invoice(NEW, 'ISSUE', event_at, false,
        NEW.subtotal_amount, NEW.discount_amount, NEW.tax_amount, NEW.total_amount);
    END IF;
    RETURN NEW;
  END IF;
  IF OLD.status = 'VOID' THEN RETURN NEW; END IF;
  IF OLD.status = 'DRAFT' AND NEW.status <> 'VOID' THEN
    PERFORM fin_write_invoice(NEW, 'ISSUE', event_at, false,
      NEW.subtotal_amount, NEW.discount_amount, NEW.tax_amount, NEW.total_amount);
    FOR line IN SELECT * FROM bil_invoice_items WHERE invoice_id = NEW.id LOOP
      PERFORM fin_write_invoice_line(NEW, line, 'ADD', 1, event_at, false);
    END LOOP;
  ELSIF NEW.status = 'VOID' AND OLD.status IN ('ISSUED', 'PARTIAL', 'PAID') THEN
    event_at := COALESCE(NEW.voided_at, event_at);
    PERFORM fin_write_invoice(NEW, 'VOID', event_at, false,
      -OLD.subtotal_amount, -OLD.discount_amount, -OLD.tax_amount, -OLD.total_amount);
    FOR line IN SELECT * FROM bil_invoice_items WHERE invoice_id = NEW.id LOOP
      PERFORM fin_write_invoice_line(NEW, line, 'VOID', -1, event_at, false);
    END LOOP;
  ELSIF OLD.status IN ('ISSUED', 'PARTIAL', 'PAID') AND NEW.status <> 'VOID'
    AND (OLD.subtotal_amount, OLD.discount_amount, OLD.tax_amount, OLD.total_amount)
       IS DISTINCT FROM (NEW.subtotal_amount, NEW.discount_amount, NEW.tax_amount, NEW.total_amount)
  THEN
    PERFORM fin_write_invoice(NEW, 'ADJUST', event_at, false,
      NEW.subtotal_amount - OLD.subtotal_amount, NEW.discount_amount - OLD.discount_amount,
      NEW.tax_amount - OLD.tax_amount, NEW.total_amount - OLD.total_amount);
  END IF;
  RETURN NEW;
END;
$$;

CREATE FUNCTION fin_capture_invoice_line() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  doc bil_invoices;
  event_at timestamp := (transaction_timestamp() AT TIME ZONE 'UTC');
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF (OLD.invoice_id, OLD.item_category, OLD.reference_type, OLD.quantity, OLD.unit_price, OLD.subtotal)
      IS NOT DISTINCT FROM (NEW.invoice_id, NEW.item_category, NEW.reference_type, NEW.quantity, NEW.unit_price, NEW.subtotal)
    THEN RETURN NEW; END IF;
  END IF;
  IF TG_OP IN ('DELETE', 'UPDATE') THEN
    SELECT * INTO doc FROM bil_invoices WHERE id = OLD.invoice_id;
    IF FOUND AND doc.status IN ('ISSUED', 'PARTIAL', 'PAID') THEN
      PERFORM fin_write_invoice_line(doc, OLD, 'REVERSE', -1, event_at, false);
    END IF;
  END IF;
  IF TG_OP IN ('INSERT', 'UPDATE') THEN
    SELECT * INTO doc FROM bil_invoices WHERE id = NEW.invoice_id;
    IF FOUND AND doc.status IN ('ISSUED', 'PARTIAL', 'PAID') THEN
      PERFORM fin_write_invoice_line(doc, NEW, 'ADD', 1, event_at, false);
    END IF;
  END IF;
  RETURN NULL;
END;
$$;

CREATE FUNCTION fin_write_payment(item bil_payments, initial boolean) RETURNS void LANGUAGE SQL AS $$
  INSERT INTO fin_export_events (dataset, event_code, source_id, occurred_at, is_dummy, baseline, amount, fields)
  SELECT 'payments', CASE WHEN initial THEN 'BASELINE' ELSE 'PAYMENT' END,
    item.id, item.paid_at, fin_invoice_is_dummy(doc), initial, item.amount,
    (fin_invoice_fields(doc) - 'invoice_status') || jsonb_build_object(
      'invoice_id', doc.id, 'receipt_number', item.receipt_number,
      'payment_method', item.payment_method, 'cashier_id', item.received_by,
      'external_reference', CASE WHEN item.payment_method IN ('DEBIT_CARD', 'CREDIT_CARD', 'QRIS', 'TRANSFER')
        AND item.reference_number ~ '^[A-Za-z0-9][A-Za-z0-9_.-]{0,63}$'
        AND item.reference_number !~ '^([0-9]{13}|[0-9]{16})$' THEN item.reference_number END
    )
  FROM bil_invoices doc WHERE doc.id = item.invoice_id;
$$;

CREATE FUNCTION fin_capture_payment() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  PERFORM fin_write_payment(NEW, false);
  RETURN NEW;
END;
$$;

CREATE FUNCTION fin_write_stock(item pha_stock_movements, initial boolean) RETURNS void LANGUAGE SQL AS $$
  INSERT INTO fin_export_events (dataset, event_code, source_id, occurred_at, is_dummy, baseline, amount, fields)
  SELECT 'stock', CASE WHEN initial THEN 'BASELINE' ELSE 'MOVEMENT' END,
    item.id, item.created_at, medicine.is_dummy OR COALESCE(visit.is_dummy, false) OR COALESCE(rx.is_dummy, false),
    initial,
    CASE WHEN batch.purchase_price > 0 THEN item.quantity * batch.purchase_price END,
    jsonb_build_object(
      'item_code', medicine.code, 'unit', medicine.unit, 'batch_number', batch.batch_number,
      'movement_type', item.movement_type, 'quantity', item.quantity, 'balance_after', item.balance_after,
      'reference_number', rx.prescription_number,
      'reference_type', CASE WHEN item.reference_type IN ('PhaPrescription', 'ManualReceive', 'ManualAdjust', 'InitialBatch')
        THEN item.reference_type END,
      'cost_unit', CASE WHEN batch.purchase_price > 0 THEN batch.purchase_price::text END,
      'dispensed_cost', CASE WHEN item.movement_type = 'OUT_DISPENSE' AND batch.purchase_price > 0
        THEN (-item.quantity * batch.purchase_price)::text END,
      'cost_basis', CASE WHEN COALESCE(batch.purchase_price, 0) <= 0 THEN 'UNKNOWN'
        WHEN initial THEN 'BATCH_COST_AT_BACKFILL' ELSE 'BATCH_COST_AT_EVENT' END
    )
  FROM pha_medicines medicine
  LEFT JOIN pha_stock_batches batch ON batch.id = item.batch_id AND batch.medicine_id = medicine.id
  LEFT JOIN pha_prescriptions rx ON item.reference_type = 'PhaPrescription' AND rx.id = item.reference_id
  LEFT JOIN cln_encounters encounter ON encounter.id = rx.encounter_id
  LEFT JOIN reg_registrations visit ON visit.id = encounter.registration_id
  WHERE medicine.id = item.medicine_id;
$$;

CREATE FUNCTION fin_capture_stock() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  PERFORM fin_write_stock(NEW, false);
  RETURN NEW;
END;
$$;

-- Existing records are exported in a separate baseline. Earlier invoice adjustments
-- and historical batch cost changes cannot be reconstructed from current source tables.
LOCK TABLE bil_invoices, bil_invoice_items, bil_payments, pha_stock_movements
  IN SHARE ROW EXCLUSIVE MODE;

DO $$
DECLARE
  doc bil_invoices;
  line bil_invoice_items;
  payment bil_payments;
  movement pha_stock_movements;
BEGIN
  FOR doc IN SELECT * FROM bil_invoices WHERE status IN ('ISSUED', 'PARTIAL', 'PAID') LOOP
    PERFORM fin_write_invoice(doc, 'BASELINE', doc.created_at, true,
      doc.subtotal_amount, doc.discount_amount, doc.tax_amount, doc.total_amount);
    FOR line IN SELECT * FROM bil_invoice_items WHERE invoice_id = doc.id LOOP
      PERFORM fin_write_invoice_line(doc, line, 'BASELINE', 1, doc.created_at, true);
    END LOOP;
  END LOOP;
  FOR payment IN SELECT payment_row.* FROM bil_payments payment_row
    JOIN bil_invoices invoice ON invoice.id = payment_row.invoice_id
    WHERE invoice.status NOT IN ('VOID', 'DRAFT') LOOP
    PERFORM fin_write_payment(payment, true);
  END LOOP;
  FOR movement IN SELECT * FROM pha_stock_movements LOOP
    PERFORM fin_write_stock(movement, true);
  END LOOP;
END;
$$;

CREATE TRIGGER fin_invoice_change AFTER INSERT OR UPDATE ON bil_invoices
  FOR EACH ROW EXECUTE FUNCTION fin_capture_invoice();
CREATE TRIGGER fin_invoice_line_change AFTER INSERT OR UPDATE OR DELETE ON bil_invoice_items
  FOR EACH ROW EXECUTE FUNCTION fin_capture_invoice_line();
CREATE TRIGGER fin_payment_insert AFTER INSERT ON bil_payments
  FOR EACH ROW EXECUTE FUNCTION fin_capture_payment();
CREATE TRIGGER fin_stock_insert AFTER INSERT ON pha_stock_movements
  FOR EACH ROW EXECUTE FUNCTION fin_capture_stock();

COMMIT;
