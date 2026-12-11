export function parseCsv(text: string): string[][] {
  const input = text.replace(/^\uFEFF/, '');
  const field = /(?:"((?:[^"]|"")*)"|([^",\r\n]*))(,|\r?\n|$)/y;
  const rows: string[][] = [];
  let row: string[] = [];
  let offset = 0;
  while (offset < input.length) {
    field.lastIndex = offset;
    const match = field.exec(input);
    if (!match) throw new Error('CSV tidak valid pada offset ' + offset);
    row.push(match[1] === undefined ? match[2] : match[1].replace(/""/g, '"'));
    offset = field.lastIndex;
    if (match[3] !== ',') {
      rows.push(row);
      row = [];
    }
  }
  if (row.length) rows.push([...row, '']);
  return rows;
}

export function toCsv(rows: (string | number)[][]): string {
  return rows.map(row => row.map(value => {
    const field = String(value);
    return /[",\r\n]/.test(field) ? '"' + field.replace(/"/g, '""') + '"' : field;
  }).join(',')).join('\n') + '\n';
}

export function decode(bytes: Uint8Array): string {
  return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
}
