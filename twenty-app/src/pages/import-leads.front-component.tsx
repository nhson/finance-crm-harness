// The Import leads page (Phase 1b spec 5.3, SA-07), for Managers and Admins: choose a CSV file, say
// which column is what, look at the first rows, start. The file is read here in the browser; the
// start-lead-import route checks everything again and saves the rows for the scheduled run.
import { useEffect, useState } from 'react';
import { defineFrontComponent } from 'twenty-sdk/define';
import { useTranslate } from 'twenty-sdk/front-component';
import { RestApiClient } from 'twenty-client-sdk/rest';
import { control, newRequestId, panel, problem, row as field } from '../functions/form-parts';
import { parseCsv } from '../logic/csv';
import { buildRows, guessMapping, IMPORT_FIELDS, MAX_ROWS, readRow, type ImportField, type Mapping } from '../logic/import-rows';
import { labelOf, LEAD_SOURCE_LABELS, PRODUCT_TYPE_LABELS } from '../logic/labels';

export const IMPORT_LEADS_FRONT_COMPONENT_UNIVERSAL_IDENTIFIER = 'b9a38614-6fe9-4c22-953a-16b5a32cf5bf';

type Import = { id: string; fileName: string; status: string | null; rowCount: number; createdCount: number; matchedCount: number; rejectedCount: number; createdAt: string };
type Recent = { mayImport: boolean; imports: Import[] };

const MAX_FILE_BYTES = 10_000_000;
const PREVIEW_ROWS = 5;
const REFRESH_MS = 20_000;
const STATUS_LABELS: Record<string, string> = { WAITING: 'Đang chờ', RUNNING: 'Đang chạy', DONE: 'Xong', FAILED: 'Lỗi' };
const cell = { border: '1px solid #e5e5e5', padding: '6px 8px', textAlign: 'left' as const, verticalAlign: 'top' as const };
const table = { borderCollapse: 'collapse' as const, marginBottom: '16px', fontSize: '13px' };
const grid = { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: '0 16px' };

const ImportLeads = () => {
  const { t } = useTranslate();
  const [recent, setRecent] = useState<Recent | null>(null);
  const [links, setLinks] = useState<Record<string, string>>({});
  const [requestId, setRequestId] = useState(newRequestId);
  const [fileName, setFileName] = useState('');
  const [cells, setCells] = useState<string[][]>([]);
  const [mapping, setMapping] = useState<Mapping>({});
  const [productType, setProductType] = useState('');
  const [source, setSource] = useState('');
  const [error, setError] = useState('');
  const [started, setStarted] = useState(false);
  const [busy, setBusy] = useState(false);

  const FIELD_NAMES: Record<ImportField, string> = {
    fullName: t('Full name'),
    phone: t('Phone'),
    productType: t('Product'),
    source: t('Source'),
    nationalId: t('National ID'),
    email: t('Email'),
    amount: t('Amount in VND'),
    note: t('Note'),
  };

  const refresh = async () => {
    try {
      setRecent((await new RestApiClient().get('/s/lead-imports')) as any);
    } catch {
      setRecent((now) => {
        if (!now) setError(t('The page could not be opened. Try again.'));
        return now;
      });
    }
  };
  useEffect(() => {
    refresh();
    const timer = setInterval(refresh, REFRESH_MS);
    return () => clearInterval(timer);
  }, []);

  if (!recent) return <div style={panel}>{error || t('Loading…')}</div>;
  if (!recent.mayImport) return <div style={panel}>{t('Only managers can import leads.')}</div>;

  const header = cells[0] ?? [];
  const rows = buildRows(cells, mapping, { productType, source });
  const problems = rows.flatMap((r) => {
    const read = readRow(r);
    return 'rejected' in read ? [read.rejected] : [];
  });
  const problemOf = new Map(problems.map((p) => [p.row, p.reason]));

  const choose = async (event: any) => {
    setError('');
    setStarted(false);
    setCells([]);
    setRequestId(newRequestId());
    try {
      const file = event?.target?.files?.[0];
      if (!file) return;
      setFileName(file.name);
      if (file.size > MAX_FILE_BYTES) return setError(t('The file is larger than 10 MB. Split it into smaller files.'));
      const text: string = await file.text();
      if (text.includes('\ufffd')) return setError(t('The file is not in UTF-8. In Excel, save it as "CSV UTF-8" and choose it again.'));
      const parsed = parseCsv(text);
      const found = buildRows(parsed, {}).length;
      if (found === 0) return setError(t('The file has no rows under its header.'));
      if (found > MAX_ROWS) return setError(t('The file has {rows} rows, and the most is {most}. Split it into smaller files.', { rows: found, most: MAX_ROWS }));
      setMapping(guessMapping(parsed[0]!));
      setCells(parsed);
    } catch {
      setError(t('The file could not be read.'));
    }
  };

  const start = async () => {
    setBusy(true);
    setError('');
    try {
      await new RestApiClient().post('/s/start-lead-import', { requestId, fileName, rows });
      setCells([]);
      setFileName('');
      setStarted(true);
      setRequestId(newRequestId());
      await refresh();
    } catch (e: any) {
      setError(e?.body?.error ?? t('The import was not started. Try again.'));
    }
    setBusy(false);
  };

  const getLink = async (importId: string) => {
    setError('');
    try {
      const answer: any = await new RestApiClient().post('/s/lead-import-link', { importId });
      setLinks({ [importId]: answer.path });
      // The link itself is good for a minute.
      setTimeout(() => setLinks({}), 50_000);
    } catch (e: any) {
      setError(e?.body?.error ?? t('The list could not be prepared. Try again.'));
    }
  };

  const ready = rows.length > problems.length && !busy;

  return (
    <div style={{ ...panel, overflow: 'auto', height: '100%', boxSizing: 'border-box' }}>
      <label style={field}>
        {t('CSV file (UTF-8, up to 5,000 rows, first row is the header)')}
        <input type="file" accept=".csv,text/csv" disabled={busy} onChange={choose} />
      </label>
      {error && <div role="alert" style={problem}>{error}</div>}
      {started && <div role="status" style={{ marginBottom: '12px' }}>{t('The import is saved and starts within 5 minutes. You can leave this page.')}</div>}

      {cells.length > 0 && (
        <div>
          <h3>{t('Which column is what')}</h3>
          <div style={grid}>
            {IMPORT_FIELDS.map((name) => (
              <label key={name} style={field}>
                {FIELD_NAMES[name]}
                <select
                  style={control}
                  value={mapping[name] === undefined ? '' : String(mapping[name])}
                  onChange={(e: any) => setMapping({ ...mapping, [name]: e.target.value === '' ? undefined : Number(e.target.value) })}
                >
                  <option value="">{t('Not in the file')}</option>
                  {header.map((title, i) => <option key={i} value={String(i)}>{title || String(i + 1)}</option>)}
                </select>
              </label>
            ))}
          </div>
          <h3>{t('For rows where the file does not say')}</h3>
          <div style={grid}>
            <label style={field}>
              {t('Product of the whole file')}
              <select style={control} value={productType} onChange={(e: any) => setProductType(e.target.value)}>
                <option value="">{t('Choose')}</option>
                {Object.entries(PRODUCT_TYPE_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </label>
            <label style={field}>
              {t('Source of the whole file')}
              <select style={control} value={source} onChange={(e: any) => setSource(e.target.value)}>
                <option value="">{t('Choose')}</option>
                {Object.entries(LEAD_SOURCE_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </label>
          </div>
          <h3>{t('The first rows')}</h3>
          <table style={table}>
            <thead>
              <tr>
                <th style={cell}>{t('Row')}</th>
                {IMPORT_FIELDS.map((name) => <th key={name} style={cell}>{FIELD_NAMES[name]}</th>)}
                <th style={cell}>{t('Problem')}</th>
              </tr>
            </thead>
            <tbody>
              {rows.slice(0, PREVIEW_ROWS).map((r) => (
                <tr key={r.row}>
                  <td style={cell}>{r.row}</td>
                  {IMPORT_FIELDS.map((name) => (
                    <td key={name} style={cell}>
                      {name === 'productType' ? labelOf(PRODUCT_TYPE_LABELS, r[name], '') : name === 'source' ? labelOf(LEAD_SOURCE_LABELS, r[name], '') : (r[name] ?? '')}
                    </td>
                  ))}
                  <td style={{ ...cell, color: '#d6293e' }}>{problemOf.get(r.row) ?? ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p>
            {problems.length
              ? t('{rows} rows; {bad} have something missing or wrong and will be left out, the first in row {first}: {reason}.', { rows: rows.length, bad: problems.length, first: problems[0]!.row, reason: problems[0]!.reason })
              : t('{rows} rows, nothing missing. Phones and emails are checked during the import.', { rows: rows.length })}
          </p>
          <button style={{ ...control, cursor: ready ? 'pointer' : 'default' }} disabled={!ready} onClick={start}>
            {busy ? t('Saving…') : t('Start the import')}
          </button>
        </div>
      )}

      <h3>{t('Recent imports')}</h3>
      {recent.imports.length === 0 ? (
        <p>{t('None yet.')}</p>
      ) : (
        <table style={table}>
          <thead>
            <tr>
              {[t('File'), t('Status'), t('Rows'), t('Created'), t('Matched'), t('Rejected'), ''].map((title, i) => <th key={i} style={cell}>{title}</th>)}
            </tr>
          </thead>
          <tbody>
            {recent.imports.map((i) => (
              <tr key={i.id}>
                <td style={cell}>{i.fileName}</td>
                <td style={cell}>{labelOf(STATUS_LABELS, i.status, 'Đang lưu')}</td>
                <td style={cell}>{i.rowCount}</td>
                <td style={cell}>{i.createdCount}</td>
                <td style={cell}>{i.matchedCount}</td>
                <td style={cell}>{i.rejectedCount}</td>
                <td style={cell}>
                  {i.status === 'DONE' && i.rejectedCount > 0 && (links[i.id]
                    ? <a href={links[i.id]} download="hang-bi-loai.csv">{t('Download')}</a>
                    : <button style={control} onClick={() => getLink(i.id)}>{t('Rejected rows')}</button>)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
};

export default defineFrontComponent({
  universalIdentifier: IMPORT_LEADS_FRONT_COMPONENT_UNIVERSAL_IDENTIFIER,
  name: 'import-leads',
  component: ImportLeads,
} as any);
