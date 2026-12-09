import type { PrintProfile } from './master-api';
import { encodeClinicBarcode, renderClinicBarcode, type BarcodeReference } from './clinic-barcode';

export interface ClinicPrintDocument {
  title: string;
  number: string;
  items: { label: string; value: string }[];
  reference: BarcodeReference;
  note?: string;
  size?: 'label' | 'receipt';
}

let activeFrame: HTMLIFrameElement | undefined;

export async function printClinicDocument(data: ClinicPrintDocument, profile?: PrintProfile | null): Promise<void> {
  const code = encodeClinicBarcode(data.reference);
  activeFrame?.remove();
  const frame = document.createElement('iframe');
  frame.title = 'Dokumen cetak SIM Klinik';
  frame.setAttribute('aria-hidden', 'true');
  frame.tabIndex = -1;
  Object.assign(frame.style, { position: 'fixed', width: '80mm', height: '120mm', border: '0', right: '0', bottom: '0', opacity: '0' });
  document.body.append(frame);
  activeFrame = frame;
  const doc = frame.contentDocument;
  const view = frame.contentWindow;
  function cleanup() {
    frame.remove();
    if (activeFrame === frame) activeFrame = undefined;
  }
  if (!doc || !view) {
    cleanup();
    throw new Error('Jendela cetak tidak tersedia.');
  }

  try {
    doc.documentElement.lang = 'id';
    doc.title = data.title;
    const style = doc.createElement('style');
    style.textContent = `
      @page { margin: 2mm; }
      * { box-sizing: border-box; }
      body { margin: 0; color: #000; background: #fff; font: 11px Arial, sans-serif; }
      article { width: 72mm; max-width: 100%; padding: 1mm 0; overflow-wrap: anywhere; }
      h1 { font-size: 15px; margin: 0 0 2mm; text-align: center; }
      .label h1 { font-size: 12px; margin-bottom: 1mm; }
      .print-brand { margin: 0 0 2mm; text-align: center; overflow-wrap: anywhere; }
      .print-brand img { display: block; max-height: 12mm; max-width: 28mm; margin: 0 auto 1mm; }
      .print-brand small { display: block; }
      h2 { font-size: 20px; margin: 0 0 2mm; text-align: center; }
      .label h2 { font-size: 14px; margin-bottom: 1mm; }
      dl { margin: 0 0 2mm; }
      .row { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.55fr); gap: 1mm; margin: 0.7mm 0; break-inside: avoid; }
      dd { margin: 0; font-weight: 600; }
      figure { margin: 1mm 0 0; text-align: center; break-inside: avoid; }
      svg { display: block; width: 100%; height: 12mm; }
      .label svg { height: 10mm; }
      figcaption { font: 8px monospace; letter-spacing: 0.13mm; }
      p { margin: 2mm 0 0; }
    `;
    doc.head.append(style);
    const article = doc.createElement('article');
    if (data.size === 'label') article.className = 'label';
    const heading = doc.createElement('h1');
    heading.textContent = data.title;
    const number = doc.createElement('h2');
    number.textContent = data.number;
    const items = doc.createElement('dl');
    for (const { label, value } of data.items) {
      const row = doc.createElement('div');
      row.className = 'row';
      const name = doc.createElement('dt');
      const contents = doc.createElement('dd');
      name.textContent = label;
      contents.textContent = value;
      row.append(name, contents);
      items.append(row);
    }
    const figure = doc.createElement('figure');
    const caption = doc.createElement('figcaption');
    caption.textContent = code;
    figure.append(renderClinicBarcode(doc, code), caption);
    let logo: HTMLImageElement | undefined;
    if (profile?.name && data.size !== 'label') {
      const brand = doc.createElement('header');
      brand.className = 'print-brand';
      if (profile.logo && /^data:image\/(png|jpeg);base64,/.test(profile.logo)) {
        logo = doc.createElement('img');
        logo.src = profile.logo;
        logo.alt = '';
        brand.append(logo);
      }
      const name = doc.createElement('strong');
      name.textContent = profile.name;
      brand.append(name);
      if (profile.address) {
        const address = doc.createElement('small');
        address.textContent = profile.address;
        brand.append(address);
      }
      article.append(brand);
    }
    article.append(heading, number, items, figure);
    if (data.note) {
      const note = doc.createElement('p');
      note.textContent = data.note;
      article.append(note);
    }
    doc.body.append(article);
    if (logo) await logo.decode().catch(() => logo?.remove());
    if (activeFrame !== frame) return;
    view.addEventListener('afterprint', cleanup, { once: true });
    view.focus();
    view.print();
  } catch (error) {
    cleanup();
    throw error;
  }
}

export function formatPrintDate(value: string, withTime = false) {
  return new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'medium',
    ...(withTime ? { timeStyle: 'short' } : {}),
    timeZone: withTime ? 'Asia/Jakarta' : 'UTC',
  }).format(new Date(value));
}
