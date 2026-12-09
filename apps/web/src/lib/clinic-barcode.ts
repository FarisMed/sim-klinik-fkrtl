const referenceTypes = {
  patient: '11',
  visit: '12',
  invoice: '13',
  prescription: '14',
  ticket: '15',
} as const;

export type BarcodeType = keyof typeof referenceTypes;
export interface BarcodeReference {
  type: BarcodeType;
  id: string;
}

const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const maxUuid = (1n << 128n) - 1n;

// Code 128 symbol patterns in value order. Each digit is one bar or space width in modules.
const symbolPatterns = [
  '212222', '222122', '222221', '121223', '121322', '131222', '122213', '122312', '132212', '221213',
  '221312', '231212', '112232', '122132', '122231', '113222', '123122', '123221', '223211', '221132',
  '221231', '213212', '223112', '312131', '311222', '321122', '321221', '312212', '322112', '322211',
  '212123', '212321', '232121', '111323', '131123', '131321', '112313', '132113', '132311', '211313',
  '231113', '231311', '112133', '112331', '132131', '113123', '113321', '133121', '313121', '211331',
  '231131', '213113', '213311', '213131', '311123', '311321', '331121', '312113', '312311', '332111',
  '314111', '221411', '431111', '111224', '111422', '121124', '121421', '141122', '141221', '112214',
  '112412', '122114', '122411', '142112', '142211', '241211', '221114', '413111', '241112', '134111',
  '111242', '121142', '121241', '114212', '124112', '124211', '411212', '421112', '421211', '212141',
  '214121', '412121', '111143', '111341', '131141', '114113', '114311', '411113', '411311', '113141',
  '114131', '311141', '411131', '211412', '211214', '211232', '2331112',
];

export function encodeClinicBarcode({ type, id }: BarcodeReference): string {
  if (!uuid.test(id)) throw new Error('Referensi dokumen tidak valid.');
  const digits = BigInt(`0x${id.replaceAll('-', '')}`).toString(10).padStart(40, '0');
  return referenceTypes[type] + digits;
}

export function decodeClinicBarcode(input: string): BarcodeReference {
  const code = input.trim().replace(/^\]C0/i, '');
  const type = (Object.keys(referenceTypes) as BarcodeType[]).find((key) => referenceTypes[key] === code.slice(0, 2));
  if (!type || !/^\d{42}$/.test(code)) throw new Error('Barcode SIM Klinik tidak dikenali.');
  const value = BigInt(code.slice(2));
  if (value > maxUuid) throw new Error('Referensi barcode tidak valid.');
  const hex = value.toString(16).padStart(32, '0');
  const id = `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  return { type, id };
}

export function renderClinicBarcode(doc: Document, code: string): SVGSVGElement {
  const digits = code.match(/\d{2}/g);
  if (!digits || digits.length !== 21 || !/^\d{42}$/.test(code)) throw new Error('Data barcode tidak valid.');
  const values = digits.map(Number);
  const startC = 105;
  const check = values.reduce((sum, value, index) => sum + value * (index + 1), startC) % 103;
  const symbols = [startC, ...values, check, 106];
  const ns = 'http://www.w3.org/2000/svg';
  const svg = doc.createElementNS(ns, 'svg');
  let x = 10;
  for (const symbol of symbols) {
    Array.from(symbolPatterns[symbol], Number).forEach((width, segment) => {
      if (segment % 2 === 0) {
        const bar = doc.createElementNS(ns, 'rect');
        bar.setAttribute('x', String(x));
        bar.setAttribute('y', '0');
        bar.setAttribute('width', String(width));
        bar.setAttribute('height', '46');
        svg.append(bar);
      }
      x += width;
    });
  }
  svg.setAttribute('viewBox', `0 0 ${x + 10} 46`);
  svg.setAttribute('width', '100%');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('shape-rendering', 'crispEdges');
  return svg;
}
