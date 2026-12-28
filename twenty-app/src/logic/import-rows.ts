// The rows of a Lead import (Phase 1b spec 5.3): which column is what, and what each row becomes.
// The import page previews with this and the scheduled run sends with it, so they agree. Pure, no
// imports, so its tests run on Node directly.

export const MAX_ROWS = 5_000;
export const BATCH_ROWS = 500;

export const IMPORT_FIELDS = ['fullName', 'phone', 'productType', 'source', 'nationalId', 'email', 'amount', 'note'] as const;
export type ImportField = (typeof IMPORT_FIELDS)[number];

/** A row as it was read, before any check. `row` is its number in a spreadsheet, header included. */
export type ImportRow = { row: number } & Partial<Record<ImportField, string>>;
/** Which column of the file holds each field. */
export type Mapping = Partial<Record<ImportField, number>>;
/** A row that made no Lead. Never holds a value from the file: it may be personal data. */
export type Rejection = { row: number; code: string; reason: string };

const FIELD_TEXT: Record<ImportField, string> = {
  fullName: 'họ tên',
  phone: 'số điện thoại',
  productType: 'sản phẩm',
  source: 'nguồn',
  nationalId: 'số CCCD',
  email: 'email',
  amount: 'số tiền',
  note: 'ghi chú',
};
const SNAKE: Record<ImportField, string> = {
  fullName: 'NAME',
  phone: 'PHONE',
  productType: 'PRODUCT',
  source: 'SOURCE',
  nationalId: 'NATIONAL_ID',
  email: 'EMAIL',
  amount: 'AMOUNT',
  note: 'NOTE',
};

/** Lower case, no accents, single spaces: "Số điện thoại" is "so dien thoai". */
const plain = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

const HEADERS: Record<ImportField, string[]> = {
  fullName: ['ho ten', 'ho va ten', 'ten', 'ten khach hang', 'khach hang', 'name', 'full name', 'fullname', 'customer name'],
  phone: ['so dien thoai', 'dien thoai', 'sdt', 'so dt', 'di dong', 'phone', 'phone number', 'mobile'],
  productType: ['san pham', 'loai san pham', 'product', 'product type'],
  source: ['nguon', 'nguon khach', 'source', 'lead source'],
  nationalId: ['cccd', 'so cccd', 'cmnd', 'can cuoc', 'can cuoc cong dan', 'national id'],
  email: ['email', 'e mail', 'thu dien tu'],
  amount: ['so tien', 'so tien vay', 'han muc', 'amount', 'loan amount'],
  note: ['ghi chu', 'note', 'notes', 'mo ta'],
};

const VALUES: Record<'productType' | 'source', Record<string, string[]>> = {
  productType: { LOAN: ['loan', 'khoan vay', 'vay'], CARD: ['card', 'the', 'the tin dung', 'credit card'] },
  source: {
    WEB_FORM: ['web form', 'web', 'website', 'bieu mau web'],
    HOTLINE: ['hotline', 'tong dai'],
    REFERRAL: ['referral', 'duoc gioi thieu', 'gioi thieu'],
    PARTNER: ['partner', 'doi tac'],
    WALK_IN: ['walk in', 'khach den truc tiep', 'truc tiep', 'tai quay'],
  },
};
const codeOf = (field: 'productType' | 'source', text: string) =>
  Object.entries(VALUES[field]).find(([, names]) => names.includes(plain(text)))?.[0];

/** The columns whose header names a field. The manager can correct them. */
export function guessMapping(header: string[]): Mapping {
  const mapping: Mapping = {};
  const names = header.map(plain);
  for (const field of IMPORT_FIELDS) {
    const column = names.findIndex((name) => HEADERS[field].includes(name));
    if (column >= 0) mapping[field] = column;
  }
  return mapping;
}

/**
 * The file's rows with the chosen columns, under a header in its first row. Blank rows and a header
 * repeated further down are left out; the others keep their row number. `defaults` is the product
 * and source of the whole file, for rows where their own is empty.
 */
export function buildRows(table: string[][], mapping: Mapping, defaults: { productType?: string; source?: string } = {}): ImportRow[] {
  const [header = [], ...body] = table;
  const same = (a: string[], b: string[]) => a.length === b.length && a.every((value, i) => value.trim() === b[i]!.trim());
  return body.flatMap((cells, i) => {
    if (cells.every((cell) => !cell.trim()) || same(cells, header)) return [];
    const row: ImportRow = { row: i + 2 };
    for (const field of IMPORT_FIELDS) {
      const column = mapping[field];
      const value = (column === undefined ? '' : (cells[column] ?? '')).trim() || (field === 'productType' || field === 'source' ? (defaults[field] ?? '') : '');
      if (value) row[field] = value;
    }
    return [row];
  });
}

/** Whole VND from "50.000.000", "50,000,000 đ" or "50000000"; undefined for anything else. */
function vnd(text: string): number | undefined {
  const compact = text.replace(/\s|đ|₫|vnd/gi, '');
  const digits = /^\d{1,3}([.,]\d{3})+$/.test(compact) ? compact.replace(/[.,]/g, '') : compact;
  const amount = Number(digits);
  return /^\d+$/.test(digits) && Number.isSafeInteger(amount) ? amount : undefined;
}

// Excel drops the leading zero of a phone or a national ID it takes for a number.
const phone = (text: string) => (/^[35789]\d{8}$/.test(text.replace(/[\s.\-()]/g, '')) ? `0${text}` : text);
const nationalId = (text: string) => {
  const digits = text.replace(/\s/g, '');
  return /^\d{11}$/.test(digits) ? `0${digits}` : digits;
};

export type ImportedLead = { fullName: string; phone: string; productType: string; source: string; nationalId?: string; email?: string; amount?: number; note?: string };

const rejection = (row: number, kind: 'MISSING' | 'INVALID', field: ImportField): Rejection => ({
  row,
  code: `${kind}_${SNAKE[field]}`,
  reason: kind === 'MISSING' ? `Thiếu ${FIELD_TEXT[field]}` : `${FIELD_TEXT[field][0]!.toUpperCase()}${FIELD_TEXT[field].slice(1)} không hợp lệ`,
});

/** What the row becomes: a Lead to send, or why it cannot be one. The facade still checks the phone and email. */
export function readRow(row: ImportRow): { lead: ImportedLead } | { rejected: Rejection } {
  for (const field of ['fullName', 'phone', 'productType', 'source'] as const) {
    if (!row[field]?.trim()) return { rejected: rejection(row.row, 'MISSING', field) };
  }
  const productType = codeOf('productType', row.productType!);
  const source = codeOf('source', row.source!);
  const amount = row.amount ? vnd(row.amount) : undefined;
  if (row.fullName!.length > 200) return { rejected: rejection(row.row, 'INVALID', 'fullName') };
  if (!productType) return { rejected: rejection(row.row, 'INVALID', 'productType') };
  if (!source) return { rejected: rejection(row.row, 'INVALID', 'source') };
  if (row.nationalId && !/^\d{12}$/.test(nationalId(row.nationalId))) return { rejected: rejection(row.row, 'INVALID', 'nationalId') };
  if (row.amount && amount === undefined) return { rejected: rejection(row.row, 'INVALID', 'amount') };
  if ((row.note?.length ?? 0) > 2000) return { rejected: rejection(row.row, 'INVALID', 'note') };
  return {
    lead: {
      fullName: row.fullName!.trim(),
      phone: phone(row.phone!),
      productType,
      source,
      ...(row.nationalId ? { nationalId: nationalId(row.nationalId) } : {}),
      ...(row.email ? { email: row.email } : {}),
      ...(amount !== undefined ? { amount } : {}),
      ...(row.note ? { note: row.note } : {}),
    },
  };
}

/** Why the facade refused a row, in the same words. */
export const refusedRow = (row: number, field: string | undefined): Rejection =>
  IMPORT_FIELDS.includes(field as ImportField)
    ? rejection(row, 'INVALID', field as ImportField)
    : { row, code: 'NOT_ACCEPTED', reason: 'Hệ thống không nhận hàng này' };

/**
 * Whether a refusal is about the row sent. After any other the row must wait, not be rejected: a
 * wrong key would otherwise reject a whole file and delete its rows.
 */
export const isAboutTheRow = (code: string) => ['VALIDATION_FAILED', 'PERSON_NOT_RESOLVED', 'IDEMPOTENCY_CONFLICT', 'INTERNAL_ERROR'].includes(code);

/** Each row's request: repeating it is the same Lead, never a second one (spec 5.3). */
export const rowKey = (importId: string, row: number) => `import:${importId}:${row}`;

/** The rows of an import request, or undefined if they are not what the page sends. */
export function acceptedRows(value: unknown): ImportRow[] | undefined {
  if (!Array.isArray(value) || value.length === 0 || value.length > MAX_ROWS) return undefined;
  let last = 1;
  for (const row of value) {
    if (typeof row !== 'object' || row === null || !Number.isInteger(row.row) || row.row <= last) return undefined;
    last = row.row;
    for (const [field, text] of Object.entries(row)) {
      if (field === 'row') continue;
      if (!IMPORT_FIELDS.includes(field as ImportField) || typeof text !== 'string' || text.length > 5_000) return undefined;
    }
  }
  return value as ImportRow[];
}
