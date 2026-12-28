// What an Opportunity needs before it may move to a stage (Phase 1a spec 5.4, ADR 0012). Pure, no
// imports, so its tests run on Node directly. The same list as views/opportunity-stages.ts.

export const STAGE_ORDER = ['NEW', 'CONTACTED', 'QUALIFIED', 'APPLICATION', 'IN_ASSESSMENT', 'APPROVED', 'DECLINED', 'FUNDED', 'LOST'] as const;

/** Being worked or decided: by now a deal has a product and an amount. */
const WORKED = ['QUALIFIED', 'APPLICATION', 'IN_ASSESSMENT', 'APPROVED', 'DECLINED', 'FUNDED'];

export type StageFacts = { productType: string | null; amountMicros: number | null; lostReason: string | null };
export type RequiredField = 'productType' | 'amount' | 'lostReason';

/** The fields still missing for a move to `stage`, in the order the form asks for them; empty when it may move. */
export function missingForStage(stage: string, deal: StageFacts): RequiredField[] {
  if (!(STAGE_ORDER as readonly string[]).includes(stage)) throw new Error(`Unknown stage "${stage}"`);
  if (stage === 'LOST') return deal.lostReason ? [] : ['lostReason'];
  if (!WORKED.includes(stage)) return [];
  const missing: RequiredField[] = [];
  if (!deal.productType) missing.push('productType');
  if (!deal.amountMicros) missing.push('amount');
  return missing;
}
