// The Refer to sales form (Phase 1b spec 5.4), in the side panel from a Person. The refer-to-sales
// route reads the customer's name and phone itself, and credits whoever is signed in.
import { useState } from 'react';
import { defineFrontComponent } from 'twenty-sdk/define';
import { closeSidePanel, enqueueSnackbar, useSelectedRecordIds, useTranslate } from 'twenty-sdk/front-component';
import { RestApiClient } from 'twenty-client-sdk/rest';
import { PRODUCT_TYPE_LABELS } from '../logic/labels';
import { control, newRequestId, panel, problem, row } from './form-parts';

export const REFER_TO_SALES_FRONT_COMPONENT_UNIVERSAL_IDENTIFIER = 'a6b10c38-80cb-49bc-904b-6964d36a0f7d';

const ReferToSales = () => {
  const { t } = useTranslate();
  const ids = useSelectedRecordIds();
  const personId = ids.length === 1 ? ids[0] : null;
  const [requestId] = useState(newRequestId);
  const [productType, setProductType] = useState('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (!personId) return <div style={panel}>{t('Select one customer to refer.')}</div>;
  const ready = !!productType && !!reason.trim() && !busy;

  const submit = async () => {
    setBusy(true);
    setError('');
    try {
      const answer: any = await new RestApiClient().post('/s/refer-to-sales', { requestId, personId, productType, reason: reason.trim() });
      if (answer.outcome === 'matched') {
        setError(answer.message);
        setBusy(false);
        return;
      }
      enqueueSnackbar({ message: t('Customer referred to sales'), variant: 'success' } as any);
      await closeSidePanel();
    } catch (e: any) {
      setError(e?.body?.error ?? t('The referral was not saved. Try again.'));
      setBusy(false);
    }
  };

  return (
    <div style={panel}>
      <label style={row}>
        {t('Product')}
        <select style={control} value={productType} onChange={(e: any) => setProductType(e.target.value)}>
          <option value="">{t('Choose')}</option>
          {Object.entries(PRODUCT_TYPE_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      </label>
      <label style={row}>
        {t('What does the customer need?')}
        <textarea style={control} rows={4} maxLength={500} value={reason} onChange={(e: any) => setReason(e.target.value)} />
      </label>
      {error && <div role="alert" style={problem}>{error}</div>}
      <button style={{ ...control, cursor: ready ? 'pointer' : 'default' }} disabled={!ready} onClick={submit}>
        {busy ? t('Saving…') : t('Refer to sales')}
      </button>
    </div>
  );
};

export default defineFrontComponent({
  universalIdentifier: REFER_TO_SALES_FRONT_COMPONENT_UNIVERSAL_IDENTIFIER,
  name: 'refer-to-sales-form',
  component: ReferToSales,
} as any);
