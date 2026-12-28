// The Update work order form (Phase 1b spec 5.6), in the side panel from a Work order: start, finish
// with a result, or cancel. The update-work-order route checks again.
import { useEffect, useState } from 'react';
import { defineFrontComponent } from 'twenty-sdk/define';
import { closeSidePanel, enqueueSnackbar, useSelectedRecordIds, useTranslate } from 'twenty-sdk/front-component';
import { CoreApiClient } from 'twenty-client-sdk/core';
import { RestApiClient } from 'twenty-client-sdk/rest';
import { WORK_ORDER_STATUS_LABELS } from '../logic/labels';
import { WORK_ORDER_MOVES, type WorkOrderStatus } from '../logic/work-orders';
import { control, panel, problem, row } from './form-parts';

export const UPDATE_WORK_ORDER_FRONT_COMPONENT_UNIVERSAL_IDENTIFIER = '6fbf081d-a611-419d-94e3-72675d95a570';

type WorkOrder = { id: string; name: string | null; status: WorkOrderStatus };

const UpdateWorkOrder = () => {
  const { t } = useTranslate();
  const ids = useSelectedRecordIds();
  const id = ids.length === 1 ? ids[0] : null;
  const [found, setFound] = useState<WorkOrder | null>(null);
  const [status, setStatus] = useState('');
  const [result, setResult] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!id) return;
    (new CoreApiClient() as any)
      .executeMutationOrThrow({ query: 'query($id: UUID!) { workOrders(filter: { id: { eq: $id } }) { edges { node { id name status } } } }', variables: { id } })
      .then((answer: any) => setFound(answer.workOrders.edges[0]?.node ?? null))
      .catch(() => setError(t('This work order could not be read.')));
  }, [id]);

  if (!id) return <div style={panel}>{t('Select one work order to update.')}</div>;
  if (!found) return <div style={panel}>{error || t('Loading…')}</div>;
  const moves = WORK_ORDER_MOVES[found.status];
  const now = t('{case}: now {status}', { case: found.name ?? '', status: WORK_ORDER_STATUS_LABELS[found.status] });
  if (!moves.length) return <div style={panel}>{now}</div>;

  const finishing = status === 'DONE' || status === 'CANCELLED';
  const ready = !!status && (status !== 'DONE' || !!result.trim()) && !busy;

  const submit = async () => {
    setBusy(true);
    setError('');
    try {
      await new RestApiClient().post('/s/update-work-order', { workOrderId: found.id, status, ...(finishing ? { result: result.trim() } : {}) });
      enqueueSnackbar({ message: t('Work order: {status}', { status: WORK_ORDER_STATUS_LABELS[status as WorkOrderStatus] }), variant: 'success' } as any);
      await closeSidePanel();
    } catch (e: any) {
      setError(e?.body?.error ?? t('The work order was not updated. Try again.'));
      setBusy(false);
    }
  };

  return (
    <div style={panel}>
      <div style={{ marginBottom: '12px' }}>{now}</div>
      <label style={row}>
        {t('Change to')}
        <select style={control} value={status} onChange={(e: any) => setStatus(e.target.value)}>
          <option value="">{t('Choose')}</option>
          {moves.map((s) => <option key={s} value={s}>{WORK_ORDER_STATUS_LABELS[s]}</option>)}
        </select>
      </label>
      {finishing && (
        <label style={row}>
          {status === 'DONE' ? t('What was done?') : t('Why is it cancelled? (optional)')}
          <textarea style={control} rows={3} maxLength={2000} value={result} onChange={(e: any) => setResult(e.target.value)} />
        </label>
      )}
      {error && <div role="alert" style={problem}>{error}</div>}
      <button style={{ ...control, cursor: ready ? 'pointer' : 'default' }} disabled={!ready} onClick={submit}>
        {busy ? t('Saving…') : t('Update work order')}
      </button>
    </div>
  );
};

export default defineFrontComponent({
  universalIdentifier: UPDATE_WORK_ORDER_FRONT_COMPONENT_UNIVERSAL_IDENTIFIER,
  name: 'update-work-order-form',
  component: UpdateWorkOrder,
} as any);
