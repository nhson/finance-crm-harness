// The Sales report (Phase 1b spec 5.8, ADR 0021), for Managers and Admins. The figures are counted by the
// sales-report route, which checks the role; this page only shows them. Bars are drawn inside their
// table, so every value is also there as text.
import { useEffect, useRef, useState } from 'react';
import { defineFrontComponent } from 'twenty-sdk/define';
import { useColorScheme, useTranslate } from 'twenty-sdk/front-component';
import { RestApiClient } from 'twenty-client-sdk/rest';
import { control, panel, problem, row as field } from '../functions/form-parts';
import type { SalesReport, SalesTable } from '../functions/sales-report';
import { labelOf, LEAD_SOURCE_LABELS, LOST_REASON_LABELS, PRODUCT_TYPE_LABELS, STAGE_LABELS } from '../logic/labels';
import { UNKNOWN_STAGE, vietnamDay } from '../logic/report-figures';

export const SALES_REPORT_FRONT_COMPONENT_UNIVERSAL_IDENTIFIER = '9da6dbd6-f526-434a-9741-22d720da395a';

const DAY = 86_400_000;
const daysAgo = (days: number) => vietnamDay(Date.now() - days * DAY);
const PERIODS: Record<string, () => [string, string]> = {
  '30': () => [daysAgo(29), daysAgo(0)],
  '90': () => [daysAgo(89), daysAgo(0)],
  month: () => [`${daysAgo(0).slice(0, 7)}-01`, daysAgo(0)],
  year: () => [`${daysAgo(0).slice(0, 4)}-01-01`, daysAgo(0)],
};
const COLORS = {
  light: { ink: '#191919', quiet: '#666666', line: '#e7e7e7', bar: '#257de0', surface: '#ffffff' },
  dark: { ink: '#efefef', quiet: '#9c9c9c', line: '#303030', bar: '#338ced', surface: '#191919' },
};

type Filters = { from: string; to: string; teamId: string; ownerId: string } & Record<string, string>;
type Person = { id: string; name: string };
type Sent = { names: Record<string, string>; teams: Person[]; owners: Person[] };

/** What the Sales and Service report pages share: the row of filters, asking for the figures, a CSV link
 *  per table, and the look of the tables. It lives here, not in a file of its own, because Twenty collects
 *  the words to translate from page files only. `route` answers with `R`, and `T` names its tables. */
export function useReportPage<R extends Sent, T extends string>(route: string) {
  const { t } = useTranslate();
  const colors = COLORS[useColorScheme()] ?? COLORS.light;
  const [period, setPeriod] = useState('90');
  const [filters, setFilters] = useState<Filters>(() => {
    const [from, to] = PERIODS['90']!();
    return { from, to, teamId: '', ownerId: '' };
  });
  const [report, setReport] = useState<R | null>(null);
  const [links, setLinks] = useState<Partial<Record<T, string>>>({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(true);
  const latest = useRef(0);

  useEffect(() => {
    // Answers can come back out of order: only the latest question's is shown.
    const asked = ++latest.current;
    setBusy(true);
    setError('');
    setLinks({});
    new RestApiClient()
      .post(`/s/${route}`, filters)
      .then((answer: any) => {
        if (asked === latest.current) setReport(answer);
      })
      .catch((e: any) => {
        if (asked === latest.current) setError(e?.body?.error ?? t('The report could not be read. Try again.'));
      })
      .finally(() => {
        if (asked === latest.current) setBusy(false);
      });
  }, [filters]);

  const set = (change: Partial<Filters>) => setFilters((now) => ({ ...now, ...change }) as Filters);
  const choosePeriod = (value: string) => {
    setPeriod(value);
    const days = PERIODS[value]?.();
    if (days) set({ from: days[0], to: days[1] });
  };
  const chooseDay = (change: Partial<Filters>) => {
    setPeriod('own');
    set(change);
  };

  const getLink = async (table: T) => {
    setError('');
    try {
      const answer: any = await new RestApiClient().post(`/s/${route}-link`, { ...filters, table });
      setLinks({ [table]: answer.path } as Partial<Record<T, string>>);
      // The link itself is good for a minute.
      setTimeout(() => setLinks({}), 50_000);
    } catch (e: any) {
      setError(e?.body?.error ?? t('The file could not be prepared. Try again.'));
    }
  };

  const cell = { borderBottom: `1px solid ${colors.line}`, padding: '6px 12px 6px 0', textAlign: 'left' as const, verticalAlign: 'middle' as const };
  const number = { ...cell, textAlign: 'right' as const, fontVariantNumeric: 'tabular-nums' };
  const head = { fontWeight: 500, color: colors.quiet };
  const table = { borderCollapse: 'collapse' as const, fontSize: '13px', width: '100%', maxWidth: '860px' };
  const note = { color: colors.quiet, fontSize: '13px', margin: '4px 0 8px' };
  const input = { ...control, color: colors.ink, background: colors.surface, borderColor: colors.line };
  const percent = (value: number | null) => (value === null ? '–' : `${value}%`);

  const heading = (title: string, name: T) => (
    <div style={{ display: 'flex', alignItems: 'baseline', gap: '12px', marginTop: '28px' }}>
      <h3 style={{ margin: 0 }}>{title}</h3>
      {links[name] ? (
        <a href={links[name]} download style={{ color: colors.ink, fontSize: '13px' }}>{t('Download')}</a>
      ) : (
        <button style={{ ...input, padding: '2px 8px', fontSize: '12px', cursor: 'pointer' }} disabled={busy} onClick={() => getLink(name)}>{t('Export CSV')}</button>
      )}
    </div>
  );
  // Thin, square at the baseline and rounded at its end, on the scale of the largest row.
  const bar = (value: number, most: number) => (
    <div style={{ height: '14px', width: `${most ? (100 * value) / most : 0}%`, minWidth: value ? '2px' : 0, background: colors.bar, borderRadius: '0 4px 4px 0' }} />
  );
  const headers = (titles: [string, boolean?][]) => (
    <thead>
      <tr>{titles.map(([title, right], i) => <th key={i} style={{ ...(right ? number : cell), ...head }}>{title}</th>)}</tr>
    </thead>
  );
  const select = (title: string, value: string, options: [string, string][], change: (value: string) => void, all?: string) => (
    <label style={{ ...field, marginBottom: 0, fontSize: '13px' }}>
      {title}
      <select style={input} value={value} onChange={(e: any) => change(e.target.value)}>
        {all && <option value="">{all}</option>}
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </label>
  );
  const dayInput = (title: string, value: string, change: (value: string) => void) => (
    <label style={{ ...field, marginBottom: 0, fontSize: '13px' }}>
      {title}
      <input type="date" style={input} value={value} onChange={(e: any) => e.target.value && change(e.target.value)} />
    </label>
  );
  const nameOf = (id: string | null, none: string) => (id ? (report?.names[id] ?? t('Former staff')) : none);

  /** The page around its tables. `selects` are the report's own filters: a field, its title, its values and the word for all of them. */
  const frame = (selects: [string, string, Record<string, string>, string][], intro: string, tables: () => any) => {
    if (!report) return <div style={{ ...panel, color: colors.ink }}>{error || t('Loading…')}</div>;
    return (
      <div style={{ ...panel, color: colors.ink, overflow: 'auto', height: '100%', boxSizing: 'border-box' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', alignItems: 'flex-end' }}>
          {select(t('Period'), period, [['30', t('Last 30 days')], ['90', t('Last 90 days')], ['month', t('This month')], ['year', t('This year')], ['own', t('Own dates')]], choosePeriod)}
          {dayInput(t('From'), filters.from, (from) => chooseDay({ from }))}
          {dayInput(t('To'), filters.to, (to) => chooseDay({ to }))}
          {select(t('Team'), filters.teamId, report.teams.map((x) => [x.id, x.name]), (teamId) => set({ teamId }), t('All teams'))}
          {select(t('Officer'), filters.ownerId, report.owners.map((x) => [x.id, x.name]), (ownerId) => set({ ownerId }), t('Everyone'))}
          {selects.map(([name, title, labels, all]) => (
            <div key={name}>{select(title, filters[name] ?? '', Object.entries(labels), (value) => set({ [name]: value }), all)}</div>
          ))}
        </div>
        <p style={note}>{intro}</p>
        {error && <div role="alert" style={problem}>{error}</div>}
        <div aria-busy={busy} style={{ opacity: busy || error ? 0.5 : 1 }}>{tables()}</div>
      </div>
    );
  };

  return { t, report, frame, heading, headers, bar, percent, nameOf, cell, number, table, note };
}

// ---- The Sales report ----

const LATEST_ROWS = 60;

const SalesReportPage = () => {
  const { t, report, frame, heading, headers, bar, percent, nameOf, cell, number, table, note } = useReportPage<SalesReport, SalesTable>('sales-report');
  const minutes = (value: number | null) => (value === null ? '–' : value < 60 ? t('{m} min', { m: value }) : t('{h} h {m} min', { h: Math.floor(value / 60), m: value % 60 }));
  const day = (iso: string) => iso.split('-').reverse().join('/');

  const officer = (id: string | null) => nameOf(id, t('Unknown'));
  const stage = (name: string) => (name === UNKNOWN_STAGE ? t('Unknown') : labelOf(STAGE_LABELS, name));

  const tables = () => {
    const { created, funnel, firstContact, pool, lost, officers, activity } = report!;
    const callsMost = Math.max(...officers.map((o) => o.attempts), 0);
    const lostMost = Math.max(...lost.rows.map((r) => r.total), 0);
    // Whole days only: a day cut in half would look like a quiet one.
    const daysShown = [...new Set(activity.map((r) => r.day))];
    const shown: typeof activity = [];
    for (const d of daysShown) {
      if (shown.length >= LATEST_ROWS) break;
      shown.push(...activity.filter((r) => r.day === d));
    }

    return (
      <div>
        {heading(t('Funnel'), 'funnel')}
        {created === 0 ? <p>{t('No Leads were created in this period with these filters.')}</p> : (
          <table style={table}>
            {headers([[t('Stage reached')], [''], [t('Deals'), true], [t('Of the stage before'), true], [t('Of all'), true]])}
            <tbody>
              {funnel.map((r) => (
                <tr key={r.stage}>
                  <td style={{ ...cell, whiteSpace: 'nowrap' }}>{stage(r.stage)}</td>
                  <td style={{ ...cell, width: '45%' }}>{bar(r.reached, funnel[0]!.reached)}</td>
                  <td style={number}>{r.reached}</td>
                  <td style={number}>{percent(r.ofPrevious)}</td>
                  <td style={number}>{percent(r.ofCreated)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {heading(t('Time to first contact'), 'first-contact')}
        <p style={note}>{t('From the first assignment to the first call, in working hours. A Lead that missed its deadline is late, whoever calls in the end.')}</p>
        {firstContact.total.assigned === 0 ? <p>{t('No Lead of this period has a first assignment.')}</p> : (
          <table style={table}>
            {headers([[t('Source')], [t('Assigned'), true], [t('Called'), true], [t('Half were called within'), true], [t('In time'), true], [t('Late'), true], [t('Share in time'), true]])}
            <tbody>
              {[...firstContact.bySource, firstContact.total].map((r, i, all) => {
                const total = i === all.length - 1;
                const weight = total ? { fontWeight: 600 } : {};
                return (
                  <tr key={i}>
                    <td style={{ ...cell, ...weight }}>{total ? t('All') : labelOf(LEAD_SOURCE_LABELS, r.source, t('No source'))}</td>
                    <td style={{ ...number, ...weight }}>{r.assigned}</td>
                    <td style={{ ...number, ...weight }}>{r.called}</td>
                    <td style={{ ...number, ...weight }}>{minutes(r.medianMinutes)}</td>
                    <td style={{ ...number, ...weight }}>{r.inTime}</td>
                    <td style={{ ...number, ...weight }}>{r.late}</td>
                    <td style={{ ...number, ...weight }}>{percent(r.inTimeShare)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}

        {heading(t('Time in the Import pool'), 'pool')}
        {pool.imported === 0 ? <p>{t('No imported Leads in this period.')}</p> : (
          <table style={table}>
            {headers([[t('Imported'), true], [t('Handed out'), true], [t('Half were handed out within (hours)'), true], [t('Still waiting'), true]])}
            <tbody>
              <tr>
                <td style={number}>{pool.imported}</td>
                <td style={number}>{pool.handedOut}</td>
                <td style={number}>{pool.medianHours ?? '–'}</td>
                <td style={number}>{pool.waiting}</td>
              </tr>
            </tbody>
          </table>
        )}

        {heading(t('Lost deals'), 'lost')}
        {lost.total === 0 ? <p>{t('No Lead of this period is lost.')}</p> : (
          <div style={{ overflowX: 'auto' }}>
            <table style={table}>
              {headers([[t('Reason')], [''], [t('All'), true], ...lost.stages.map((s): [string, boolean] => [t('From {stage}', { stage: stage(s) }), true])])}
              <tbody>
                {lost.rows.map((r) => (
                  <tr key={r.reason ?? ''}>
                    <td style={{ ...cell, whiteSpace: 'nowrap' }}>{labelOf(LOST_REASON_LABELS, r.reason, t('No reason'))}</td>
                    <td style={{ ...cell, width: '25%', minWidth: '80px' }}>{bar(r.total, lostMost)}</td>
                    <td style={number}>{r.total}</td>
                    {lost.stages.map((s) => <td key={s} style={number}>{r.byStage[s] || ''}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {heading(t('Officer activity'), 'officers')}
        <p style={note}>{t('Calls made and Leads qualified on the days of this period, whenever the Lead was created.')}</p>
        {officers.length === 0 ? <p>{t('No calls in this period.')}</p> : (
          <div>
            <table style={table}>
              {headers([[t('Officer')], [''], [t('Calls'), true], [t('Reached the customer'), true], [t('Leads qualified'), true]])}
              <tbody>
                {officers.map((r) => (
                  <tr key={r.officerId ?? ''}>
                    <td style={{ ...cell, whiteSpace: 'nowrap' }}>{officer(r.officerId)}</td>
                    <td style={{ ...cell, width: '35%' }}>{bar(r.attempts, callsMost)}</td>
                    <td style={number}>{r.attempts}</td>
                    <td style={number}>{r.reached}</td>
                    <td style={number}>{r.qualified}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {heading(t('Officer activity by day'), 'activity')}
            {shown.length < activity.length && <p style={note}>{t('The latest days only. The CSV file has them all.')}</p>}
            <table style={table}>
              {headers([[t('Day')], [t('Officer')], [t('Calls'), true], [t('Reached the customer'), true], [t('Leads qualified'), true]])}
              <tbody>
                {shown.map((r) => (
                  <tr key={`${r.day} ${r.officerId}`}>
                    <td style={cell}>{day(r.day)}</td>
                    <td style={cell}>{officer(r.officerId)}</td>
                    <td style={number}>{r.attempts}</td>
                    <td style={number}>{r.reached}</td>
                    <td style={number}>{r.qualified}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    );
  };

  return frame(
    [
      ['source', t('Source'), LEAD_SOURCE_LABELS, t('All sources')],
      ['productType', t('Product'), PRODUCT_TYPE_LABELS, t('All products')],
    ],
    t('The first four tables count the Leads created in this period and how far each has got since, so recent months are still rising. Deals from before this report existed have no stage history: only the stage they are at counts.'),
    tables,
  );
};

export default defineFrontComponent({
  universalIdentifier: SALES_REPORT_FRONT_COMPONENT_UNIVERSAL_IDENTIFIER,
  name: 'sales-report',
  component: SalesReportPage,
} as any);
