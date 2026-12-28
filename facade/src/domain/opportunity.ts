// Opportunity select values the facade writes (spec 4.2). They must match the options declared
// in twenty-app/src/fields/opportunity/ (product-type.field.ts, source.field.ts).
export const PRODUCT_TYPES = ['LOAN', 'CARD'] as const;
export type ProductType = (typeof PRODUCT_TYPES)[number];

/** The stages of a deal still being worked (scripts/lib/standard-settings.mjs has them all). */
export const OPEN_STAGES = ['NEW', 'CONTACTED', 'QUALIFIED', 'APPLICATION', 'IN_ASSESSMENT', 'APPROVED'] as const;

export const PRODUCT_LABEL: Record<ProductType, string> = { LOAN: 'Khoản vay', CARD: 'Thẻ' };

export const LEAD_SOURCES = ['WEB_FORM', 'HOTLINE', 'REFERRAL', 'PARTNER', 'WALK_IN'] as const;
export type LeadSource = (typeof LEAD_SOURCES)[number];
