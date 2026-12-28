// The Move stage form (spec 5.4), in the side panel from the Opportunity's pinned "Move stage"
// command. It asks for the target stage, and for the product type, amount or lost reason when the
// target needs one the deal lacks. Funded is offered only to managers, who pick the account (Phase 1b
// spec 5.7). The move-stage route checks again and moves it.
import { useEffect, useState } from 'react';
import { defineFrontComponent } from 'twenty-sdk/define';
import { closeSidePanel, enqueueSnackbar, useSelectedRecordIds, useTranslate } from 'twenty-sdk/front-component';
import { CoreApiClient } from 'twenty-client-sdk/core';
import { RestApiClient } from 'twenty-client-sdk/rest';
import { LOST_REASON_LABELS, PRODUCT_TYPE_LABELS, STAGE_LABELS } from '../logic/labels';
import { missingForStage, STAGE_ORDER, type RequiredField } from '../logic/stage-rules';

export const MOVE_STAGE_FRONT_COMPONENT_UNIVERSAL_IDENTIFIER = 'b6533ce7-e583-4dcc-bd09-92759ced3c50';

const PRODUCT_TYPES = Object.entries(PRODUCT_TYPE_LABELS);
const LOST_REASONS = Object.entries(LOST_REASON_LABELS);

type Deal = { id: string; name: string; stage: string; productType: string | null; amount: { amountMicros: number | null } | null; lostReason: string | null };

type Funding = { mayFund: boolean; accounts: { id: string; accountNo: string; productType: string | null; productName: string | null; openedDate: string | null }[] };
const day = (iso: string | null) => (iso ? iso.slice(0, 10).split('-').reverse().join('/') : '');

const row = { display: 'flex', flexDirection: 'column' as const, gap: '4px', marginBottom: '12px' };
const control = { padding: '6px 8px', fontSize: '14px', borderRadius: '4px', border: '1px solid #d6d6d6' };

const MoveStage = () => {
  const { t } = useTranslate();
  const ids = useSelectedRecordIds();
  const id = ids.length === 1 ? ids[0] : null;
  const [deal, setDeal] = useState<Deal | null>(null);
  const [stage, setStage] = useState('');
  const [productType, setProductType] = useState('');
  const [amount, setAmount] = useState('');
  const [lostReason, setLostReason] = useState('');
  const [funding, setFunding] = useState<Funding>({ mayFund: false, accounts: [] });
  const [accountId, setAccountId] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!id) return;
    (new CoreApiClient() as any)
      .executeMutationOrThrow({
        query: 'query($id: UUID!) { opportunities(filter: { id: { eq: $id } }) { edges { node { id name stage productType amount { amountMicros } lostReason } } } }',
        variables: { id },
      })
      .then((answer: any) => setDeal(answer.opportunities.edges[0]?.node ?? null))
      .catch(() => setError(t('This deal could not be read.')));
    // Until this answers, or if it fails, Funded is simply not offered; the route decides anyway.
    new RestApiClient()
      .post('/s/funding-options', { opportunityId: id })
      .then((answer: any) => setFunding(answer))
      .catch(() => {});
  }, [id]);

  if (!id) return <div style={{ padding: '16px' }}>{t('Select one deal to move.')}</div>;
  if (!deal) return <div style={{ padding: '16px' }}>{error || t('Loading…')}</div>;

  const missing: RequiredField[] = stage
    ? missingForStage(stage, { productType: deal.productType, amountMicros: deal.amount?.amountMicros ?? null, lostReason: deal.lostReason })
    : [];
  const filled = (f: RequiredField) => (f === 'productType' ? !!productType : f === 'amount' ? Number(amount) > 0 : !!lostReason);
  const accounts = funding.accounts.filter((a) => a.productType === (deal.productType || productType));
  // The list depends on the product: an account chosen before the product changed no longer counts.
  const account = accounts.find((a) => a.id === accountId);
  const ready = !!stage && stage !== deal.stage && missing.every(filled) && (stage !== 'FUNDED' || !!account) && !busy;

  const submit = async () => {
    setBusy(true);
    setError('');
    try {
      await new RestApiClient().post('/s/move-stage', {
        opportunityId: deal.id,
        stage,
        ...(missing.includes('productType') ? { productType } : {}),
        ...(missing.includes('amount') ? { amount: Math.round(Number(amount)) } : {}),
        ...(missing.includes('lostReason') ? { lostReason } : {}),
        ...(stage === 'FUNDED' ? { financialAccountId: account?.id } : {}),
      });
      enqueueSnackbar({ message: t('{deal} moved to {stage}', { deal: deal.name, stage: STAGE_LABELS[stage] }), variant: 'success' } as any);
      await closeSidePanel();
    } catch (e: any) {
      setError(e?.body?.error ?? t('The move failed. Try again.'));
      setBusy(false);
    }
  };

  return (
    <div style={{ padding: '16px', fontSize: '14px' }}>
      <div style={{ marginBottom: '12px' }}>
        {t('{deal}: now {stage}', { deal: deal.name, stage: STAGE_LABELS[deal.stage] ?? deal.stage })}
      </div>
      <label style={row}>
        {t('Move to')}
        <select style={control} value={stage} onChange={(e: any) => setStage(e.target.value)}>
          <option value="">{t('Choose a stage')}</option>
          {STAGE_ORDER.filter((s) => s !== deal.stage && (s !== 'FUNDED' || funding.mayFund)).map((s) => (
            <option key={s} value={s}>{STAGE_LABELS[s]}</option>
          ))}
        </select>
      </label>
      {missing.includes('productType') && (
        <label style={row}>
          {t('Product type (needed for {stage})', { stage: STAGE_LABELS[stage] })}
          <select style={control} value={productType} onChange={(e: any) => setProductType(e.target.value)}>
            <option value="">{t('Choose')}</option>
            {PRODUCT_TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </label>
      )}
      {missing.includes('amount') && (
        <label style={row}>
          {t('Amount in VND (needed for {stage})', { stage: STAGE_LABELS[stage] })}
          <input style={control} type="number" min="1" value={amount} onChange={(e: any) => setAmount(e.target.value)} />
        </label>
      )}
      {missing.includes('lostReason') && (
        <label style={row}>
          {t('Why was it lost?')}
          <select style={control} value={lostReason} onChange={(e: any) => setLostReason(e.target.value)}>
            <option value="">{t('Choose')}</option>
            {LOST_REASONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </label>
      )}
      {stage === 'FUNDED' && !!(deal.productType || productType) && (
        <label style={row}>
          {t('Which loan or card did this deal end in?')}
          {accounts.length ? (
            <select style={control} value={account?.id ?? ''} onChange={(e: any) => setAccountId(e.target.value)}>
              <option value="">{t('Choose')}</option>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>{[a.accountNo, a.productName, day(a.openedDate)].filter(Boolean).join(' · ')}</option>
              ))}
            </select>
          ) : (
            <span>{t('This customer has no free account of this product yet. It arrives with the daily data.')}</span>
          )}
        </label>
      )}
      {error && <div role="alert" style={{ color: '#d6293e', marginBottom: '12px' }}>{error}</div>}
      <button style={{ ...control, cursor: ready ? 'pointer' : 'default' }} disabled={!ready} onClick={submit}>
        {busy ? t('Moving…') : t('Move stage')}
      </button>
    </div>
  );
};

export default defineFrontComponent({
  universalIdentifier: MOVE_STAGE_FRONT_COMPONENT_UNIVERSAL_IDENTIFIER,
  name: 'move-stage-form',
  component: MoveStage,
} as any);
