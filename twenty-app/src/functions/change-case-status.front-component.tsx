// The Change status form (Phase 1b spec 5.5), in the side panel from a Case. It offers the moves
// allowed from the current status and asks for what the chosen one needs; the change-case-status
// route checks again.
import { useEffect, useState } from 'react';
import { defineFrontComponent } from 'twenty-sdk/define';
import { closeSidePanel, enqueueSnackbar, useSelectedRecordIds, useTranslate } from 'twenty-sdk/front-component';
import { CoreApiClient } from 'twenty-client-sdk/core';
import { RestApiClient } from 'twenty-client-sdk/rest';
import { CASE_MOVES, neededFor, type CaseStatus } from '../logic/case-status';
import { CASE_CAUSE_LABELS, CASE_RESOLUTION_LABELS, CASE_STATUS_LABELS } from '../logic/labels';
import { control, panel, problem, row } from './form-parts';

export const CHANGE_CASE_STATUS_FRONT_COMPONENT_UNIVERSAL_IDENTIFIER = '6d72b31c-6850-4dee-899f-4b649f524d85';

type Case = { id: string; subject: string | null; status: CaseStatus };

const ChangeCaseStatus = () => {
  const { t } = useTranslate();
  const ids = useSelectedRecordIds();
  const id = ids.length === 1 ? ids[0] : null;
  const [found, setFound] = useState<Case | null>(null);
  const [status, setStatus] = useState('');
  const [resolution, setResolution] = useState('');
  const [cause, setCause] = useState('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!id) return;
    (new CoreApiClient() as any)
      .executeMutationOrThrow({ query: 'query($id: UUID!) { cases(filter: { id: { eq: $id } }) { edges { node { id subject status } } } }', variables: { id } })
      .then((answer: any) => {
        const c: Case | undefined = answer.cases.edges[0]?.node;
        setFound(c ?? null);
        // Reopening is the only move from Closed.
        if (c && CASE_MOVES[c.status].length === 1) setStatus(CASE_MOVES[c.status][0]!);
      })
      .catch(() => setError(t('This case could not be read.')));
  }, [id]);

  if (!id) return <div style={panel}>{t('Select one case to change.')}</div>;
  if (!found) return <div style={panel}>{error || t('Loading…')}</div>;

  const needed = status ? neededFor(found.status, status) : [];
  const given = { resolution, cause, reason: reason.trim() };
  const ready = !!status && needed.every((f) => given[f]) && !busy;
  const name = (s: CaseStatus) => (found.status === 'CLOSED' ? t('Reopen') : CASE_STATUS_LABELS[s]);

  const submit = async () => {
    setBusy(true);
    setError('');
    try {
      await new RestApiClient().post('/s/change-case-status', { caseId: found.id, status, ...Object.fromEntries(needed.map((f) => [f, given[f]])) });
      enqueueSnackbar({ message: t('Case status: {status}', { status: CASE_STATUS_LABELS[status as CaseStatus] }), variant: 'success' } as any);
      await closeSidePanel();
    } catch (e: any) {
      setError(e?.body?.error ?? t('The status was not changed. Try again.'));
      setBusy(false);
    }
  };

  return (
    <div style={panel}>
      <div style={{ marginBottom: '12px' }}>{t('{case}: now {status}', { case: found.subject ?? '', status: CASE_STATUS_LABELS[found.status] })}</div>
      <label style={row}>
        {t('Change to')}
        <select style={control} value={status} onChange={(e: any) => setStatus(e.target.value)}>
          <option value="">{t('Choose')}</option>
          {CASE_MOVES[found.status].map((s) => <option key={s} value={s}>{name(s)}</option>)}
        </select>
      </label>
      {found.status === 'WAITING_ON_BACK_OFFICE' && <div style={{ marginBottom: '12px' }}>{t('It returns to in progress by itself when its last work order is finished.')}</div>}
      {status === 'WAITING_ON_CUSTOMER' && <div style={{ marginBottom: '12px' }}>{t('The deadline stands still until you change the status again.')}</div>}
      {needed.includes('resolution') && (
        <label style={row}>
          {t('How was it resolved?')}
          <select style={control} value={resolution} onChange={(e: any) => setResolution(e.target.value)}>
            <option value="">{t('Choose')}</option>
            {Object.entries(CASE_RESOLUTION_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </label>
      )}
      {needed.includes('cause') && (
        <label style={row}>
          {t('What caused it?')}
          <select style={control} value={cause} onChange={(e: any) => setCause(e.target.value)}>
            <option value="">{t('Choose')}</option>
            {Object.entries(CASE_CAUSE_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </label>
      )}
      {needed.includes('reason') && (
        <label style={row}>
          {t('Why is it reopened?')}
          <textarea style={control} rows={3} maxLength={500} value={reason} onChange={(e: any) => setReason(e.target.value)} />
        </label>
      )}
      {error && <div role="alert" style={problem}>{error}</div>}
      <button style={{ ...control, cursor: ready ? 'pointer' : 'default' }} disabled={!ready} onClick={submit}>
        {busy ? t('Saving…') : t('Change status')}
      </button>
    </div>
  );
};

export default defineFrontComponent({
  universalIdentifier: CHANGE_CASE_STATUS_FRONT_COMPONENT_UNIVERSAL_IDENTIFIER,
  name: 'change-case-status-form',
  component: ChangeCaseStatus,
} as any);
