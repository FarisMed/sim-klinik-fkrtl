import { ObstetricAssessment, ObstetricAssessmentInput } from '../lib/cln-api';

const numericFields = [
  { name: 'gravida', label: 'Gravida (G)', max: 999 },
  { name: 'para', label: 'Para (P)', max: 999 },
  { name: 'abortus', label: 'Abortus (A)', max: 999 },
  { name: 'gestationalAgeWeeks', label: 'Usia kehamilan (minggu)', max: 999 },
  { name: 'gestationalAgeDays', label: 'Tambahan hari', max: 6 },
  { name: 'fundalHeightCm', label: 'TFU (cm)', max: 9999.99, step: 0.01 },
  { name: 'fetalHeartRateBpm', label: 'DJJ (denyut/menit)', max: 999 },
] as const;

export function readObstetricFields(
  form: FormData,
  previous?: ObstetricAssessment | null,
): ObstetricAssessmentInput | undefined {
  const read = (name: string) => String(form.get(name) ?? '').trim();
  const values: ObstetricAssessmentInput = {};
  for (const { name } of numericFields) {
    if (!form.has(name)) continue;
    const value = read(name);
    const number = value === '' ? null : Number(value);
    if (number !== (previous?.[name] == null ? null : Number(previous[name]))) values[name] = number;
  }

  const hpht = read('hpht') || null;
  if (hpht !== (previous?.hpht?.slice(0, 10) ?? null)) values.hpht = hpht;
  const ultrasoundFindings = read('ultrasoundFindings') || null;
  if (ultrasoundFindings !== (previous?.ultrasoundFindings ?? null)) values.ultrasoundFindings = ultrasoundFindings;
  return Object.keys(values).length ? values : undefined;
}

export function ObstetricFields({
  linked = false,
  assessment,
  readOnly,
}: {
  linked?: boolean;
  assessment?: ObstetricAssessment | null;
  readOnly: boolean;
}) {
  if (readOnly && !assessment) return null;

  return (
    <fieldset disabled={readOnly} className="space-y-3 rounded-lg border border-slate-300 p-3">
      <legend className="font-semibold">{linked ? 'Catatan obstetri kunjungan · SOAP' : 'Asesmen Obstetri'}</legend>
      {linked && <p>G, P, A dan TFU dicatat di Antenatal Care. Data di bawah ini terpisah dari penetapan usia, asesmen per janin dan laporan USG.</p>}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <label className="flex flex-col gap-1">
          HPHT
          <input name="hpht" type="date" defaultValue={assessment?.hpht?.slice(0, 10)} className="rounded border p-2" />
        </label>
        {numericFields.filter(field => !linked || !['gravida', 'para', 'abortus', 'fundalHeightCm'].includes(field.name)).map((field) => (
          <label key={field.name} className="flex flex-col gap-1">
            {field.label}
            <input
              name={field.name}
              type="number"
              min={0}
              max={field.max}
              step={'step' in field ? field.step : 1}
              defaultValue={assessment?.[field.name] ?? ''}
              className="rounded border p-2"
            />
          </label>
        ))}
      </div>
      <label className="flex flex-col gap-1">
        Temuan USG
        <textarea name="ultrasoundFindings" maxLength={4000} rows={3} defaultValue={assessment?.ultrasoundFindings ?? ''} className="rounded border p-2" />
      </label>
    </fieldset>
  );
}
