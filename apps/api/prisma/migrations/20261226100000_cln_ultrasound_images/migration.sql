-- Object and metadata are committed together. Keys are opaque UUIDs, never paths.
CREATE TABLE cln_private_objects (
  key text PRIMARY KEY CHECK (key ~ '^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'),
  content bytea NOT NULL CHECK (octet_length(content) BETWEEN 1 AND 10485760)
);
REVOKE ALL ON cln_private_objects FROM PUBLIC;
CREATE TABLE cln_ultrasound_images (
  document_id text PRIMARY KEY REFERENCES cln_clinical_documents(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  fetus_id text REFERENCES cln_fetuses(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  exam_type text NOT NULL CHECK (exam_type IN ('2D','3D','4D','DOPPLER','OTHER')),
  sort_order integer NOT NULL CHECK (sort_order BETWEEN 1 AND 9999),
  include_in_print boolean NOT NULL DEFAULT false,
  removed boolean NOT NULL DEFAULT false
);
CREATE INDEX cln_ultrasound_images_fetus_id_idx ON cln_ultrasound_images(fetus_id);
CREATE UNIQUE INDEX cln_usg_object_key ON cln_clinical_documents(object_key) WHERE document_type='USG_IMAGE';

CREATE FUNCTION cln_guard_usg_image() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE doc cln_clinical_documents%ROWTYPE;
BEGIN
  IF TG_OP='DELETE' OR TG_TABLE_NAME='cln_private_objects' THEN
    RAISE EXCEPTION 'Retained clinical object' USING ERRCODE='23514';
  END IF;
  IF TG_TABLE_NAME='cln_clinical_documents' THEN
    IF TG_OP='UPDATE' AND OLD.document_type='USG_IMAGE' AND
      (to_jsonb(NEW)-ARRAY['title','updated_by_id','updated_at','status','issued_at']) IS DISTINCT FROM
      (to_jsonb(OLD)-ARRAY['title','updated_by_id','updated_at','status','issued_at']) THEN
      RAISE EXCEPTION 'Immutable USG document identity' USING ERRCODE='23514';
    END IF;
    doc := NEW;
  ELSE
    IF TG_OP='UPDATE' AND (OLD.removed OR NEW.document_id<>OLD.document_id OR NEW.fetus_id IS DISTINCT FROM OLD.fetus_id) THEN
      RAISE EXCEPTION 'Immutable USG image identity' USING ERRCODE='23514';
    END IF;
    SELECT * INTO STRICT doc FROM cln_clinical_documents WHERE id=NEW.document_id FOR SHARE;
  END IF;
  PERFORM 1 FROM cln_diagnostic_reports r
    JOIN cln_ultrasound_reports u ON u.diagnostic_report_id=r.id
    JOIN cln_encounters e ON e.id=r.encounter_id
    JOIN cln_pregnancy_episodes p ON p.id=e.pregnancy_episode_id
    WHERE r.id=doc.report_id AND r.encounter_id=doc.encounter_id AND p.patient_id=doc.patient_id
      AND e.status='IN_PROGRESS' AND e.signed_at IS NULL
      AND r.report_type='OBSTETRIC_ULTRASOUND' AND r.status='DRAFT' AND r.verified_at IS NULL
      AND doc.document_type='USG_IMAGE' AND doc.object_key IS NOT NULL
      AND doc.mime_type IN ('image/jpeg','image/png')
      AND EXISTS (SELECT 1 FROM cln_private_objects obj WHERE obj.key=doc.object_key
        AND octet_length(obj.content)=doc.size_bytes
        AND (TG_TABLE_NAME <> 'cln_clinical_documents' OR TG_OP <> 'INSERT'
          OR encode(sha256(obj.content),'hex')=doc.content_sha256))
    FOR SHARE OF r,e;
  IF NOT FOUND THEN RAISE EXCEPTION 'Invalid or locked USG scope' USING ERRCODE='23514'; END IF;
  IF TG_TABLE_NAME='cln_ultrasound_images' THEN
    IF NEW.fetus_id IS NOT NULL THEN
      PERFORM 1 FROM cln_fetal_biometries b JOIN cln_ultrasound_reports u ON u.id=b.ultrasound_report_id
        JOIN cln_fetuses f ON f.id=b.fetus_id JOIN cln_encounters e ON e.id=doc.encounter_id
        WHERE u.diagnostic_report_id=doc.report_id AND f.id=NEW.fetus_id AND f.pregnancy_episode_id=e.pregnancy_episode_id
        FOR SHARE OF b,f;
      IF NOT FOUND THEN RAISE EXCEPTION 'Invalid USG fetus' USING ERRCODE='23514'; END IF;
    END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER usg_private_retention BEFORE UPDATE OR DELETE ON cln_private_objects
 FOR EACH ROW EXECUTE FUNCTION cln_guard_usg_image();
CREATE TRIGGER usg_image_scope BEFORE INSERT OR UPDATE OR DELETE ON cln_ultrasound_images
 FOR EACH ROW EXECUTE FUNCTION cln_guard_usg_image();
CREATE TRIGGER usg_document_identity BEFORE UPDATE ON cln_clinical_documents
 FOR EACH ROW WHEN (OLD.document_type='USG_IMAGE' AND NEW.document_type IS DISTINCT FROM OLD.document_type)
 EXECUTE FUNCTION cln_guard_usg_image();
CREATE TRIGGER usg_document_scope BEFORE INSERT OR UPDATE ON cln_clinical_documents
 FOR EACH ROW WHEN (NEW.document_type='USG_IMAGE') EXECUTE FUNCTION cln_guard_usg_image();
