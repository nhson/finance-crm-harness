// The Opportunity stages the views refer to. `make apply` sets these options on the stage field
// (scripts/lib/standard-settings.mjs, the same list in order), and applying the App refuses a view
// that names a stage which does not exist, so the two cannot drift silently.
export const STAGES = ['NEW', 'CONTACTED', 'QUALIFIED', 'APPLICATION', 'IN_ASSESSMENT', 'APPROVED', 'DECLINED', 'FUNDED', 'LOST'] as const;

/** A Lead: an Opportunity nobody has worked past first contact (GLOSSARY). */
export const LEAD_STAGES = ['NEW', 'CONTACTED'];

/** Being worked or decided: by now it has an amount and a product type. Lost can happen at any
 *  stage, so a Lost Opportunity is only asked for its reason. */
export const WORKED_STAGES = ['QUALIFIED', 'APPLICATION', 'IN_ASSESSMENT', 'APPROVED', 'DECLINED', 'FUNDED'];

/** From Application on, when the Checklist exists. Lost is included: the Opportunity may have been
 *  lost after its documents came in. */
export const CHECKLIST_STAGES = STAGES.slice(STAGES.indexOf('APPLICATION'));
