-- Read-only catalog verification after successful isolated migration.
-- Expected 28 tables, 136 named FKs, 140 named indexes, 15 named CHECKs.
BEGIN READ ONLY;
SELECT current_database(), current_schema(), current_setting('server_version');
WITH expected(name) AS (VALUES ('cln_allergy_reviews'),('cln_allergies'),('cln_allergy_reactions'),('cln_problems'),('cln_medication_statements'),('cln_consents'),('cln_history_items'),('cln_physical_exams'),('cln_service_requests'),('cln_diagnostic_reports'),('cln_diagnostic_results'),('cln_clinical_documents'),('cln_immunizations'),('cln_pregnancy_episodes'),('cln_pregnancy_datings'),('cln_pregnancy_risks'),('cln_fetuses'),('cln_fetal_assessments'),('cln_ultrasound_reports'),('cln_fetal_biometries'),('cln_gynecology_assessments'),('cln_postnatal_assessments'),('cln_birth_histories'),('cln_pediatric_assessments'),('cln_growth_assessments'),('cln_growth_indicators'),('cln_development_screenings'),('cln_nutrition_assessments'))
SELECT name, to_regclass('public.'||name) IS NOT NULL AS present FROM expected ORDER BY name;
SELECT count(*) AS emr_fk FROM pg_constraint WHERE connamespace='public'::regnamespace AND contype='f' AND conname LIKE 'e02_%';
SELECT count(*) AS emr_check FROM pg_constraint WHERE connamespace='public'::regnamespace AND contype='c' AND conname LIKE 'e02_%';
SELECT count(*) AS emr_indexes FROM pg_indexes WHERE schemaname='public' AND indexname LIKE 'e02_%';
SELECT count(*) AS emr_triggers FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND NOT t.tgisinternal AND t.tgname LIKE 'e02_%';
SELECT count(*) AS unvalidated FROM pg_constraint WHERE connamespace='public'::regnamespace AND NOT convalidated;
SELECT count(*) AS invalid_indexes FROM pg_index i JOIN pg_class c ON c.oid=i.indrelid WHERE c.relnamespace='public'::regnamespace AND (NOT i.indisvalid OR NOT i.indisready);
ROLLBACK;
