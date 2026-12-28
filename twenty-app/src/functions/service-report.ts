// The Service report (Phase 1b spec 5.8, ADR 0021; CS-72, CS-75): Cases closed in the period by their
// deadline, and the Cases open now by age. The page gets counts and staff names, nothing about a customer.
import { CASE_TYPE_LABELS, labelOf } from '../logic/labels';
import { closedCases, openCases, type ClosedCase, type ClosedRow, type OpenCase } from '../logic/report-figures';
import { readAll } from './crm';
import { readPeriod, reportRoutes, type Asked, type Cell, type Sent } from './report-parts';

async function count({ period, about, people }: Asked) {
  const nobody = people?.length === 0;
  const owned = people ? ['{ ownerId: { in: $people } }'] : [];
  // A reopened Case loses its closing time, so this is each Case's latest closing (spec 5.5).
  const [closed, open] = nobody
    ? [[], []]
    : await Promise.all([
        readPeriod<ClosedCase>('cases', 'closedAt', ['{ status: { eq: CLOSED } }', ...about, ...owned], 'caseType ownerId closedInTime', period, people),
        // Open now, whenever it was opened: the oldest are the ones to see.
        readAll<OpenCase>('cases', `filter: { and: [{ status: { neq: CLOSED } }${[...about, ...owned].map((c) => `, ${c}`).join('')}] }, orderBy: [{ openedAt: AscNullsLast }]`, 'openedAt status ownerId', people ? ', $people: [UUID!]' : '', people ? { people } : {}),
      ]);
  return { closed: closedCases(closed), open: openCases(open, new Date()) };
}

type Figures = Awaited<ReturnType<typeof count>>;
export type ServiceReport = Sent<Figures>;
export type ServiceTable = 'types' | 'owners' | 'open';

const closedHeadings = ['Đã đóng', 'Đúng hạn', 'Quá hạn', 'Không có hạn', '% đúng hạn'];
const closedCells = (r: ClosedRow): Cell[] => [r.closed, r.inTime, r.late, r.noDeadline, r.inTimeShare ?? ''];
const NOBODY = 'Chưa có người phụ trách';

export const serviceReport = reportRoutes<Figures, ServiceTable>({
  route: 'service-report',
  teamKind: 'SERVICE',
  selects: { caseType: CASE_TYPE_LABELS },
  count,
  staffIn: (f) => [...f.closed.byOwner, ...f.open.byOwner].map((r) => r.ownerId),
  tables: {
    types: {
      file: 'phieu-dung-han-theo-loai',
      rows: (f) => [['Loại phiếu', ...closedHeadings], ...f.closed.byType.map((r) => [labelOf(CASE_TYPE_LABELS, r.caseType, 'Không có loại'), ...closedCells(r)]), ['Tổng cộng', ...closedCells(f.closed.total)]],
    },
    owners: {
      file: 'phieu-dung-han-theo-nhan-vien',
      rows: (f, nameOf) => [['Nhân viên', ...closedHeadings], ...f.closed.byOwner.map((r) => [nameOf(r.ownerId, NOBODY), ...closedCells(r)]), ['Tổng cộng', ...closedCells(f.closed.total)]],
    },
    open: {
      file: 'phieu-dang-mo',
      rows: (f, nameOf) => [
        ['Nhân viên', 'Đang mở', 'Dưới 1 ngày', 'Từ 1 đến 3 ngày', 'Từ 3 đến 7 ngày', 'Từ 7 đến 30 ngày', 'Từ 30 ngày trở lên', 'Chờ bộ phận nghiệp vụ'],
        ...[...f.open.byOwner.map((r) => ({ ...r, name: nameOf(r.ownerId, NOBODY) })), { ...f.open.total, name: 'Tổng cộng' }].map((r) => [r.name, r.open, ...r.byAge, r.waitingOnBackOffice]),
      ],
    },
  },
});
