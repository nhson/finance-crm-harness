// The Raise work order form (Phase 1b spec 5.6), in the side panel from a Case. The raise-work-order
// route checks again and routes it.
import { useState } from 'react';
import { defineFrontComponent } from 'twenty-sdk/define';
import { closeSidePanel, enqueueSnackbar, useSelectedRecordIds, useTranslate } from 'twenty-sdk/front-component';
import { RestApiClient } from 'twenty-client-sdk/rest';
import { WORK_TYPE_LABELS } from '../logic/labels';
import { control, newRequestId, panel, problem, row } from './form-parts';

export const RAISE_WORK_ORDER_FRONT_COMPONENT_UNIVERSAL_IDENTIFIER = 'b8ab2ddf-6417-41ad-950f-24f4ff43ee57';

const RaiseWorkOrder = () => {
  const { t } = useTranslate();
  const ids = useSelectedRecordIds();
  const id = ids.length === 1 ? ids[0] : null;
  const [requestId] = useState(newRequestId);
  const [workType, setWorkType] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (!id) return <div style={panel}>{t('Select one case first.')}</div>;
  const ready = !!workType && !!description.trim() && !busy;

  const submit = async () => {
    setBusy(true);
    setError('');
    try {
      await new RestApiClient().post('/s/raise-work-order', { caseId: id, workType, description: description.trim(), requestId });
      enqueueSnackbar({ message: t('Work order raised'), variant: 'success' } as any);
      await closeSidePanel();
    } catch (e: any) {
      setError(e?.body?.error ?? t('The work order was not raised. Try again.'));
      setBusy(false);
    }
  };

  return (
    <div style={panel}>
      <label style={row}>
        {t('What kind of work?')}
        <select style={control} value={workType} onChange={(e: any) => setWorkType(e.target.value)}>
          <option value="">{t('Choose')}</option>
          {Object.entries(WORK_TYPE_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      </label>
      {workType === 'BLOCK_CARD' && (
        <div style={{ marginBottom: '12px' }}>{t('For a lost or stolen card, set Card request reason on the case instead: that raises an urgent one by itself.')}</div>
      )}
      <label style={row}>
        {t('What needs doing?')}
        <textarea style={control} rows={4} maxLength={2000} value={description} onChange={(e: any) => setDescription(e.target.value)} />
      </label>
      <div style={{ marginBottom: '12px' }}>{t('The case waits on the back office, and its deadline keeps running.')}</div>
      {error && <div role="alert" style={problem}>{error}</div>}
      <button style={{ ...control, cursor: ready ? 'pointer' : 'default' }} disabled={!ready} onClick={submit}>
        {busy ? t('Saving…') : t('Raise work order')}
      </button>
    </div>
  );
};

export default defineFrontComponent({
  universalIdentifier: RAISE_WORK_ORDER_FRONT_COMPONENT_UNIVERSAL_IDENTIFIER,
  name: 'raise-work-order-form',
  component: RaiseWorkOrder,
} as any);
