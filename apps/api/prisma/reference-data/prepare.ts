import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { decode, parseCsv, toCsv } from './csv';

const sources = {
  wilayah: ['wilayah.csv', 'https://raw.githubusercontent.com/sandeeffendi/indonesia-administrative-area-data/main/data/wilayah-2025.csv', 'fb33c08f8e3270c38a7a12fb2775a125713395d31d459d28a477a2f5b620ef82'],
  pekerjaan: ['occupations.pdf', 'https://kependudukancapil.jakarta.go.id/wp-content/uploads/2026/05/Formulir-Permendagri-No-6-Tahun-2026.pdf', 'a310829b64f5e9fb5c1e083f52bdfd0770340612c9952bd6364a6f5bc03de0bd'],
  bahasa: ['registry.txt', 'https://www.iana.org/assignments/language-subtag-registry/language-subtag-registry', null],
  iso: ['iso.json', 'https://raw.githubusercontent.com/pycountry/pycountry/24.6.1/src/pycountry/databases/iso3166-1.json', 'f01b812b57fba9f31ff621bf33e7c7570a01964dbeb5be2167e94decf538c89f'],
  cldr: ['territories.json', 'https://raw.githubusercontent.com/unicode-org/cldr-json/48.1.0/cldr-json/cldr-localenames-full/main/id/territories.json', 'e3842894fa28f3cab24aba190d1edc93f6a96fab5d25ce6fe6094fe83427b061'],
} as const;

const raw = join(__dirname, 'raw');
const output = join(__dirname, 'generated');
const manifest = join(__dirname, 'manifest.json');
const sha256 = (bytes: string | Uint8Array) => createHash('sha256').update(bytes).digest('hex');

async function source(key: keyof typeof sources, download: boolean) {
  const [file, url, expected] = sources[key];
  const path = join(raw, file);
  const datePath = path + '.date';
  let bytes: Buffer;
  let retrievedAt: string;
  if (download) {
    const response = await fetch(url, { signal: AbortSignal.timeout(90_000) });
    if (!response.ok) throw new Error(url + ' HTTP ' + response.status);
    bytes = Buffer.from(await response.arrayBuffer());
    retrievedAt = new Date().toISOString();
  } else {
    bytes = await readFile(path);
    retrievedAt = (await readFile(datePath, 'utf8')).trim();
  }
  const hash = sha256(bytes);
  if (expected && hash !== expected) throw new Error('SHA256 sumber berubah: ' + file);
  if (download) {
    await writeFile(path, bytes);
    await writeFile(datePath, retrievedAt + '\n');
  }
  return { bytes, info: { url, sha256: hash, retrievedAt } };
}

interface Entry {
  table: string;
  dataset: string;
  version: string;
  sources: Awaited<ReturnType<typeof source>>['info'][];
  sourceRows: number;
  license: string;
  transformation: string;
  rows: number;
  sha256: string;
}

async function save(table: string, header: string[], rows: (string | number)[][],
  metadata: Omit<Entry, 'table' | 'rows' | 'sha256'>): Promise<Entry> {
  const csv = toCsv([header, ...rows]);
  await writeFile(join(output, table + '.csv'), csv);
  return { table, ...metadata, rows: rows.length, sha256: sha256(csv) };
}

async function wilayah(download: boolean) {
  const { bytes, info } = await source('wilayah', download);
  const [header, ...records] = parseCsv(decode(bytes));
  if (header.join(',') !== 'code,name,level,type,parent_code') throw new Error('Header wilayah berubah');
  const levels = ['PROVINSI', 'KABUPATEN_KOTA', 'KECAMATAN', 'KELURAHAN_DESA'];
  const tables = ['ref_provinces', 'ref_regencies', 'ref_districts', 'ref_villages'];
  const headers = [['code', 'name'], ['code', 'name', 'province_code', 'region_type'],
    ['code', 'name', 'regency_code'], ['code', 'name', 'district_code', 'region_type', 'postal_code']];
  const rows: string[][][] = levels.map(() => []);
  for (const record of records) {
    const [dotted, name, level, type, parent] = record;
    const index = levels.indexOf(level);
    if (record.length !== 5 || index < 0) throw new Error('Baris wilayah tidak sah: ' + record);
    const row = [dotted.replaceAll('.', ''), name];
    if (index > 0) row.push(parent.replaceAll('.', ''));
    if (index === 1) {
      if (/^Kota /i.test(name)) row.push('CITY');
      else if (/^Kab(?:upaten)? /i.test(name)) row.push('REGENCY');
      else throw new Error('Tipe kabupaten/kota tidak dikenali: ' + name);
    }
    if (index === 3) {
      if (type === 'DESA' || type === 'DESA ADAT') row.push('VILLAGE', '');
      else if (type === 'KELURAHAN') row.push('URBAN_VILLAGE', '');
      else throw new Error('Tipe desa/kelurahan tidak dikenali: ' + type);
    }
    rows[index].push(row);
  }
  if (rows.map(group => group.length).join(',') !== '38,514,7285,83762') {
    throw new Error('Jumlah per tingkat wilayah berbeda dari rilis');
  }
  return Promise.all(tables.map((table, index) => save(table, headers[index], rows[index], {
    dataset: levels[index],
    version: 'Kepmendagri 300.2.2-2138 Tahun 2025, rilis kemendagri-2025',
    sources: [info],
    sourceRows: rows[index].length,
    license: 'CC BY 4.0 menurut manifest rilis sandeeffendi; atribusi kepada Kemendagri dan penyedia salinan.',
    transformation: 'Kode dan induk tanpa titik, nama sesuai CSV sumber. Kabupaten/kota dari awalan nama; desa adat dipetakan ke VILLAGE. Kode pos kosong.',
  })));
}

async function pekerjaan(download: boolean) {
  const { info } = await source('pekerjaan', download);
  const text = decode(await readFile(join(__dirname, 'occupations.txt')));
  const rows = text.trimEnd().split(/\r?\n/).map((line, index) => {
    const match = /^(\d+) (.+)$/.exec(line);
    if (!match || Number(match[1]) !== index + 1) throw new Error('Transkripsi pekerjaan tidak berurutan');
    return ['DUK-' + match[1], match[1], match[2], index + 1];
  });
  if (rows.length !== 108) throw new Error('Jumlah pekerjaan F-1.01 harus 108');
  return [await save('ref_occupations', ['code', 'dukcapil_code', 'name', 'sort_order'], rows, {
    dataset: 'Jenis pekerjaan Dukcapil F-1.01',
    version: 'Lampiran Permendagri 6 Tahun 2026, petunjuk pengisian elemen 31',
    sources: [info],
    sourceRows: 108,
    license: 'Lampiran peraturan perundang-undangan, UU 28/2014 Pasal 42(b).',
    transformation: 'Transkripsi kode dan label; kode internal DUK-<angka>; urutan mengikuti kode resmi. Isian titik-titik pada kategori Lainnya dibuang.',
  })];
}

const languages: [string, string, string][] = [
  ['id', 'Bahasa Indonesia', 'Bahasa Indonesia'], ['jv', 'Bahasa Jawa', 'Basa Jawa'],
  ['su', 'Bahasa Sunda', 'Basa Sunda'], ['mad', 'Bahasa Madura', 'Bhâsa Madhurâ'],
  ['min', 'Bahasa Minangkabau', 'Baso Minang'], ['ban', 'Bahasa Bali', 'Basa Bali'],
  ['ace', 'Bahasa Aceh', 'Bahsa Acèh'], ['bug', 'Bahasa Bugis', 'Basa Ugi'],
  ['mak', 'Bahasa Makassar', 'Basa Mangkasaraʼ'], ['bjn', 'Bahasa Banjar', 'Basa Banjar'],
  ['sas', 'Bahasa Sasak', 'Basa Sasak'], ['bbc', 'Bahasa Batak Toba', 'Hata Batak'],
  ['nij', 'Bahasa Ngaju', ''], ['mui', 'Bahasa Musi', ''], ['gor', 'Bahasa Gorontalo', 'Hulontalo'],
  ['bew', 'Bahasa Betawi', 'Bahasa Betawi'], ['en', 'Bahasa Inggris', 'English'],
  ['ms', 'Bahasa Melayu', 'Bahasa Melayu'], ['cmn', 'Bahasa Mandarin', '普通话'],
  ['yue', 'Bahasa Kanton', '廣東話'], ['ar', 'Bahasa Arab', 'العربية'],
  ['ja', 'Bahasa Jepang', '日本語'], ['ko', 'Bahasa Korea', '한국어'],
  ['hi', 'Bahasa Hindi', 'हिन्दी'], ['ta', 'Bahasa Tamil', 'தமிழ்'],
  ['bn', 'Bahasa Bengali', 'বাংলা'], ['ur', 'Bahasa Urdu', 'اردو'],
  ['th', 'Bahasa Thai', 'ไทย'], ['vi', 'Bahasa Vietnam', 'Tiếng Việt'],
  ['tl', 'Bahasa Tagalog', 'Tagalog'], ['my', 'Bahasa Myanmar', 'မြန်မာစာ'],
  ['km', 'Bahasa Khmer', 'ខ្មែរ'], ['ne', 'Bahasa Nepali', 'नेपाली'],
  ['lo', 'Bahasa Lao', 'ລາວ'], ['tet', 'Bahasa Tetun', 'Tetun'],
  ['fr', 'Bahasa Prancis', 'français'], ['de', 'Bahasa Jerman', 'Deutsch'],
  ['es', 'Bahasa Spanyol', 'español'], ['pt', 'Bahasa Portugis', 'português'],
  ['ru', 'Bahasa Rusia', 'русский'], ['nl', 'Bahasa Belanda', 'Nederlands'],
  ['it', 'Bahasa Italia', 'italiano'], ['tr', 'Bahasa Turki', 'Türkçe'],
  ['fa', 'Bahasa Persia', 'فارسی'], ['uk', 'Bahasa Ukraina', 'українська'],
  ['si', 'Bahasa Sinhala', 'සිංහල'], ['pa', 'Bahasa Punjabi', 'ਪੰਜਾਬੀ'],
  ['asf', 'Bahasa Isyarat Australia', 'Auslan'], ['ins', 'Bahasa Isyarat Indonesia', ''],
];

async function bahasa(download: boolean) {
  const { bytes, info } = await source('bahasa', download);
  const [header, ...records] = decode(bytes).split(/^%%\r?$/m);
  const date = /^File-Date: (\d{4}-\d{2}-\d{2})/m.exec(header)?.[1];
  if (!date) throw new Error('File-Date IANA tidak ditemukan');
  const languageRecords = records.filter(record => /^Type: language\r?$/m.test(record));
  const active = new Set(languageRecords.filter(record => !/^Deprecated:/m.test(record))
    .map(record => /^Subtag: ([a-z]+)\r?$/m.exec(record)?.[1]));
  const rows = languages.map(([code, name, nativeName], index) => {
    if (!active.has(code)) throw new Error('Subtag bahasa tidak terdaftar atau dipensiunkan: ' + code);
    return [code, name, nativeName, index + 1];
  });
  return [await save('ref_languages', ['code', 'name', 'native_name', 'sort_order'], rows, {
    dataset: 'Bahasa komunikasi pasien',
    version: 'IANA Language Subtag Registry ' + date + ' / BCP 47',
    sources: [info],
    sourceRows: languageRecords.length,
    license: 'Registri publik IANA, RFC 5646; CSV menggunakan subtag dan label kurasi lokal.',
    transformation: 'Pilih subtag bahasa primer terdaftar yang tidak deprecated; label Indonesia dan endonim dikurasi; urutan Indonesia, daerah, internasional.',
  })];
}

async function negara(download: boolean) {
  const [iso, cldr] = await Promise.all([source('iso', download), source('cldr', download)]);
  const countries = JSON.parse(decode(iso.bytes))['3166-1'] as { alpha_2: string; name: string }[];
  const translated = JSON.parse(decode(cldr.bytes)).main.id.localeDisplayNames.territories as Record<string, string>;
  const rows = countries.map(({ alpha_2, name }) => [alpha_2, translated[alpha_2] ?? name, name]);
  if (rows.length !== 249 || !rows.some(([code]) => code === 'ID')) throw new Error('Daftar ISO tidak lengkap');
  return [await save('ref_countries', ['code', 'name', 'name_en'], rows, {
    dataset: 'Negara dan wilayah ISO 3166-1 alpha-2',
    version: 'pycountry 24.6.1 (Debian iso-codes); Unicode CLDR 48.1.0',
    sources: [iso.info, cldr.info],
    sourceRows: countries.length,
    license: 'pycountry LGPL-2.1-or-later; Unicode CLDR Unicode License v3. CSV lokal.',
    transformation: 'Gunakan hanya alpha-2 resmi dari pycountry, gabungkan nama Inggris ISO dengan nama Indonesia CLDR berdasarkan kode. Fallback ke nama Inggris jika terjemahan kosong.',
  })];
}

async function main() {
  const groups = { wilayah, pekerjaan, bahasa, negara };
  const [scope = 'all', ...options] = process.argv.slice(2);
  if ((scope !== 'all' && !Object.hasOwn(groups, scope)) ||
    options.length > 1 || options.some(option => option !== '--download')) {
    throw new Error('prepare.ts [all|wilayah|pekerjaan|bahasa|negara] [--download]');
  }
  await mkdir(raw, { recursive: true });
  await mkdir(output, { recursive: true });
  const previous: Entry[] = await readFile(manifest, 'utf8')
    .then(value => JSON.parse(value).datasets)
    .catch(error => { if (error.code !== 'ENOENT') throw error; return []; });
  const selected = scope === 'all' ? Object.values(groups) : [groups[scope as keyof typeof groups]];
  const failures: unknown[] = [];
  for (const prepare of selected) {
    try {
      for (const entry of await prepare(options.includes('--download'))) {
        const existing = previous.findIndex(value => value.table === entry.table);
        if (existing < 0) previous.push(entry);
        else previous[existing] = entry;
        console.log(entry.table, entry.rows);
      }
    } catch (error) {
      failures.push(error);
    }
  }
  await writeFile(manifest, JSON.stringify({ datasets: previous }, null, 2) + '\n');
  if (failures.length) throw new AggregateError(failures, 'Sebagian dataset gagal disiapkan');
}

main().catch(error => { console.error(error); process.exitCode = 1; });
