// The Service report (Phase 1b spec 5.8, ADR 0021), for Managers and Admins. The figures are counted by
// the service-report route, which checks the role; this page only shows them.
import { defineFrontComponent } from 'twenty-sdk/define';
import type { ServiceReport, ServiceTable } from '../functions/service-report';
import { CASE_TYPE_LABELS, labelOf } from '../logic/labels';
import type { ClosedRow, OpenRow } from '../logic/report-figures';
import { useReportPage } from './sales-report.front-component';

export const SERVICE_REPORT_FRONT_COMPONENT_UNIVERSAL_IDENTIFIER = '96331752-b072-43bd-bbe1-c7246d240b80';

const ServiceReportPage = () => {
  const { t, report, frame, heading, headers, bar, percent, nameOf, cell, number, table, note } = useReportPage<ServiceReport, ServiceTable>('service-report');
  const owner = (id: string | null) => nameOf(id, t('No owner'));
  const weight = (total: boolean) => (total ? { fontWeight: 600 } : {});

  const closedTable = (title: string, rows: (ClosedRow & { name: string })[], total: ClosedRow) => {
    const most = Math.max(...rows.map((r) => r.closed), 0);
    return (
      <table style={table}>
        {headers([[title], [''], [t('Closed'), true], [t('In time'), true], [t('Late'), true], [t('No deadline'), true], [t('Share in time'), true]])}
        <tbody>
          {[...rows, { ...total, name: t('All') }].map((r, i) => {
            const last = i === rows.length;
            return (
              <tr key={i}>
                <td style={{ ...cell, whiteSpace: 'nowrap', ...weight(last) }}>{r.name}</td>
                <td style={{ ...cell, width: '30%' }}>{!last && bar(r.closed, most)}</td>
                {[r.closed, r.inTime, r.late, r.noDeadline, percent(r.inTimeShare)].map((value, k) => <td key={k} style={{ ...number, ...weight(last) }}>{value}</td>)}
              </tr>
            );
          })}
        </tbody>
      </table>
    );
  };

  const tables = () => {
    const { closed, open } = report!;
    const openRows: (OpenRow & { name: string })[] = [...open.byOwner.map((r) => ({ ...r, name: owner(r.ownerId) })), { ...open.total, name: t('All') }];
    const openMost = Math.max(...open.byOwner.map((r) => r.open), 0);
    const none = <p>{t('No Cases were closed in this period with these filters.')}</p>;
    return (
      <div>
        {heading(t('Closed within deadline, by type'), 'types')}
        {closed.total.closed === 0 ? none : closedTable(t('Type'), closed.byType.map((r) => ({ ...r, name: labelOf(CASE_TYPE_LABELS, r.caseType, t('No type')) })), closed.total)}

        {heading(t('Closed within deadline, by officer'), 'owners')}
        {closed.total.closed === 0 ? none : closedTable(t('Officer'), closed.byOwner.map((r) => ({ ...r, name: owner(r.ownerId) })), closed.total)}

        {heading(t('Open Cases by age'), 'open')}
        <p style={note}>{t('Every Case open now, whenever it was opened: the period does not apply here. Age is counted from the opening, nights and weekends included.')}</p>
        {open.total.open === 0 ? <p>{t('No open Cases with these filters.')}</p> : (
          <table style={table}>
            {headers([[t('Officer')], [''], [t('Open'), true], [t('Under 1 day'), true], [t('1 to 3 days'), true], [t('3 to 7 days'), true], [t('7 to 30 days'), true], [t('30 days or more'), true], [t('Waiting on the back office'), true]])}
            <tbody>
              {openRows.map((r, i) => {
                const last = i === open.byOwner.length;
                return (
                  <tr key={i}>
                    <td style={{ ...cell, whiteSpace: 'nowrap', ...weight(last) }}>{r.name}</td>
                    <td style={{ ...cell, width: '20%', minWidth: '80px' }}>{!last && bar(r.open, openMost)}</td>
                    {[r.open, ...r.byAge, r.waitingOnBackOffice].map((value, k) => <td key={k} style={{ ...number, ...weight(last) }}>{value || (last ? 0 : '')}</td>)}
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    );
  };

  return frame(
    [['caseType', t('Type'), CASE_TYPE_LABELS, t('All types')]],
    t('Closed Cases count in the period of their latest closing: a Case that was opened again and closed late is late. Cases closed before this report existed may show as having no deadline.'),
    tables,
  );
};

export default defineFrontComponent({
  universalIdentifier: SERVICE_REPORT_FRONT_COMPONENT_UNIVERSAL_IDENTIFIER,
  name: 'service-report',
  component: ServiceReportPage,
} as any);
