// The New lead form (Phase 1b spec 5.2), in the side panel from the Opportunities list. The new-lead
// route checks everything again and creates the Lead through the facade.
import { useEffect, useState } from 'react';
import { defineFrontComponent } from 'twenty-sdk/define';
import { closeSidePanel, enqueueSnackbar, useTranslate } from 'twenty-sdk/front-component';
import { RestApiClient } from 'twenty-client-sdk/rest';
import { LEAD_SOURCE_LABELS, PRODUCT_TYPE_LABELS } from '../logic/labels';
import { control, newRequestId, panel, problem, row } from './form-parts';

export const NEW_LEAD_FRONT_COMPONENT_UNIVERSAL_IDENTIFIER = '404809eb-c488-4ffd-8e9f-9b6a137faabe';

type Options = { mayEnter: boolean; owners: { id: string; name: string }[] };

const NewLead = () => {
  const { t } = useTranslate();
  const [requestId] = useState(newRequestId);
  const [options, setOptions] = useState<Options | null>(null);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [productType, setProductType] = useState('');
  const [source, setSource] = useState('');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [ownerId, setOwnerId] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    new RestApiClient()
      .get('/s/new-lead-options')
      .then((answer: any) => setOptions(answer))
      .catch(() => setError(t('The form could not be opened. Try again.')));
  }, []);

  if (!options) return <div style={panel}>{error || t('Loading…')}</div>;
  if (!options.mayEnter) return <div style={panel}>{t('Only sales staff and managers can enter a lead. On a customer, use Refer to sales.')}</div>;

  const ready = !!fullName.trim() && !!phone.trim() && !!productType && !!source && !busy;

  const submit = async () => {
    setBusy(true);
    setError('');
    try {
      const answer: any = await new RestApiClient().post('/s/new-lead', {
        requestId,
        fullName: fullName.trim(),
        phone: phone.trim(),
        productType,
        source,
        ...(Number(amount) > 0 ? { amount: Math.round(Number(amount)) } : {}),
        ...(note.trim() ? { note: note.trim() } : {}),
        ...(ownerId ? { ownerId } : {}),
      });
      if (answer.outcome === 'matched') {
        setError(answer.message);
        setBusy(false);
        return;
      }
      enqueueSnackbar({ message: answer.routed ? t('Lead created. It is being assigned.') : t('Lead created'), variant: 'success' } as any);
      await closeSidePanel();
    } catch (e: any) {
      setError(e?.body?.error ?? t('The lead was not saved. Try again.'));
      setBusy(false);
    }
  };

  return (
    <div style={panel}>
      <label style={row}>
        {t('Full name')}
        <input style={control} value={fullName} onChange={(e: any) => setFullName(e.target.value)} />
      </label>
      <label style={row}>
        {t('Phone')}
        <input style={control} type="tel" value={phone} onChange={(e: any) => setPhone(e.target.value)} />
      </label>
      <label style={row}>
        {t('Product')}
        <select style={control} value={productType} onChange={(e: any) => setProductType(e.target.value)}>
          <option value="">{t('Choose')}</option>
          {Object.entries(PRODUCT_TYPE_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      </label>
      <label style={row}>
        {t('Source')}
        <select style={control} value={source} onChange={(e: any) => setSource(e.target.value)}>
          <option value="">{t('Choose')}</option>
          {Object.entries(LEAD_SOURCE_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      </label>
      <label style={row}>
        {t('Amount in VND (optional)')}
        <input style={control} type="number" min="1" value={amount} onChange={(e: any) => setAmount(e.target.value)} />
      </label>
      <label style={row}>
        {t('Note (optional)')}
        <textarea style={control} rows={3} value={note} onChange={(e: any) => setNote(e.target.value)} />
      </label>
      {options.owners.length > 0 && (
        <label style={row}>
          {t('Owner')}
          <select style={control} value={ownerId} onChange={(e: any) => setOwnerId(e.target.value)}>
            <option value="">{t('Assign by the routing rules')}</option>
            {options.owners.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
        </label>
      )}
      {error && <div role="alert" style={problem}>{error}</div>}
      <button style={{ ...control, cursor: ready ? 'pointer' : 'default' }} disabled={!ready} onClick={submit}>
        {busy ? t('Saving…') : t('Create lead')}
      </button>
    </div>
  );
};

export default defineFrontComponent({
  universalIdentifier: NEW_LEAD_FRONT_COMPONENT_UNIVERSAL_IDENTIFIER,
  name: 'new-lead-form',
  component: NewLead,
} as any);
