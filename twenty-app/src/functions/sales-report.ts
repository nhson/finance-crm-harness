// The Sales report (Phase 1b spec 5.8, ADR 0021; SA-70 to SA-74): counted here, on the server, from the
// records as they are now. The page gets counts and staff names, never a customer's name or phone.
import { labelOf, LEAD_SOURCE_LABELS, LOST_REASON_LABELS, PRODUCT_TYPE_LABELS, STAGE_LABELS } from '../logic/labels';
import {
  firstContact, funnel, importPool, lostDeals, officerActivity, officerTotals, UNKNOWN_STAGE, type ReportAttempt, type ReportDeal, type ReportQualified,
} from '../logic/report-figures';
import { readPeriod, reportRoutes, type Asked, type Sent } from './report-parts';

const DEAL_FIELDS =
  'createdAt stage source ownerId leadImportId inImportPool firstAssignedAt firstContactAt firstContactMinutes firstContactResult contactedAt qualifiedAt applicationAt approvedAt fundedAt lostReason lostFromStage';

async function count({ filters, period, about, people }: Asked) {
  const nobody = people?.length === 0;
  const owned = people ? ['{ ownerId: { in: $people } }'] : [];
  const deals = nobody ? [] : await readPeriod<ReportDeal>('opportunities', 'createdAt', [...about, ...owned], DEAL_FIELDS, period, people);
  const [attempts, qualified] = nobody
    ? [[], []]
    : await Promise.all([
        readPeriod<ReportAttempt & { opportunity: { source: string | null; productType: string | null } | null }>(
          'contactAttempts', 'attemptedAt', ['{ outcome: { is: NOT_NULL } }', ...(people ? ['{ agentId: { in: $people } }'] : [])], 'attemptedAt agentId outcome opportunity { source productType }', period, people,
        ),
        readPeriod<ReportQualified>('opportunities', 'qualifiedAt', [...about, ...owned], 'qualifiedAt ownerId', period, people),
      ]);
  const activity = officerActivity(
    attempts.filter((a) => (!filters.source || a.opportunity?.source === filters.source) && (!filters.productType || a.opportunity?.productType === filters.productType)),
    qualified,
  );
  return { created: deals.length, funnel: funnel(deals), firstContact: firstContact(deals), pool: importPool(deals), lost: lostDeals(deals), officers: officerTotals(activity), activity };
}

const empty = (value: number | null) => value ?? '';
const stage = (name: string) => (name === UNKNOWN_STAGE ? 'Không rõ' : labelOf(STAGE_LABELS, name));

type Figures = Awaited<ReturnType<typeof count>>;
export type SalesReport = Sent<Figures>;
export type SalesTable = 'funnel' | 'first-contact' | 'pool' | 'lost' | 'officers' | 'activity';

// The files hold text and whole numbers only: Excel set to Vietnamese reads "5.2" as a date.
export const salesReport = reportRoutes<Figures, SalesTable>({
  route: 'sales-report',
  teamKind: 'SALES',
  selects: { source: LEAD_SOURCE_LABELS, productType: PRODUCT_TYPE_LABELS },
  count,
  staffIn: (f) => f.officers.map((o) => o.officerId),
  tables: {
    funnel: {
      file: 'pheu-ban-hang',
      rows: (f) => [['Giai đoạn', 'Số cơ hội đã đến', '% so với giai đoạn trước', '% so với tổng số'], ...f.funnel.map((r) => [stage(r.stage), r.reached, empty(r.ofPrevious), empty(r.ofCreated)])],
    },
    'first-contact': {
      file: 'goi-lan-dau',
      rows: (f) => [
        ['Nguồn', 'Đã phân công', 'Đã gọi', 'Một nửa được gọi trong (phút làm việc)', 'Đúng hạn', 'Quá hạn', '% đúng hạn'],
        ...[...f.firstContact.bySource.map((r) => ({ ...r, name: labelOf(LEAD_SOURCE_LABELS, r.source, 'Không có nguồn') })), { ...f.firstContact.total, name: 'Tổng cộng' }].map((r) => [
          r.name, r.assigned, r.called, empty(r.medianMinutes), r.inTime, r.late, empty(r.inTimeShare),
        ]),
      ],
    },
    pool: {
      file: 'kho-khach-nhap',
      rows: (f) => [['Khách đã nhập', 'Đã giao', 'Một nửa được giao trong (giờ)', 'Đang chờ'], [f.pool.imported, f.pool.handedOut, empty(f.pool.medianHours), f.pool.waiting]],
    },
    lost: {
      file: 'khong-thanh-cong',
      rows: (f) => [
        ['Lý do', ...f.lost.stages.map((s) => `Từ ${stage(s)}`), 'Tổng cộng'],
        ...f.lost.rows.map((r) => [labelOf(LOST_REASON_LABELS, r.reason, 'Không có lý do'), ...f.lost.stages.map((s) => r.byStage[s] ?? 0), r.total]),
      ],
    },
    officers: {
      file: 'nhan-vien',
      rows: (f, nameOf) => [['Nhân viên', 'Số lần gọi', 'Đã nói chuyện', 'Đủ điều kiện'], ...f.officers.map((r) => [nameOf(r.officerId, 'Không rõ'), r.attempts, r.reached, r.qualified])],
    },
    activity: {
      file: 'nhan-vien-theo-ngay',
      rows: (f, nameOf) => [['Ngày', 'Nhân viên', 'Số lần gọi', 'Đã nói chuyện', 'Đủ điều kiện'], ...f.activity.map((r) => [r.day, nameOf(r.officerId, 'Không rõ'), r.attempts, r.reached, r.qualified])],
    },
  },
});
