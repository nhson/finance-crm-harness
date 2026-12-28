import { defineView, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS as STD, ViewType } from 'twenty-sdk/define';
import checklistCompleteField from '../../fields/opportunity/checklist-complete.field';
import { OPPORTUNITY_FINANCIAL_ACCOUNT_FIELD_UNIVERSAL_IDENTIFIER } from '../../fields/opportunity/financial-account.field';
import lostReasonField from '../../fields/opportunity/lost-reason.field';
import noteField from '../../fields/opportunity/note.field';
import productNameField from '../../fields/opportunity/product-name.field';
import productTypeField from '../../fields/opportunity/product-type.field';
import reassignedOnceField from '../../fields/opportunity/reassigned-once.field';
import { OPPORTUNITY_REFERRAL_REASON_FIELD_UNIVERSAL_IDENTIFIER } from '../../fields/opportunity/referral-reason.field';
import { OPPORTUNITY_REFERRED_BY_FIELD_UNIVERSAL_IDENTIFIER } from '../../fields/opportunity/referred-by.field';
import sourceField from '../../fields/opportunity/source.field';
import { columns } from '../view-filters';

export const OPPORTUNITY_DETAILS_VIEW_UNIVERSAL_IDENTIFIER = '50b55a27-ecfc-458e-afc5-2229568ec86f';

// Opportunity page, Deal: what is being sold (design 3.2).
export default defineView({
  universalIdentifier: OPPORTUNITY_DETAILS_VIEW_UNIVERSAL_IDENTIFIER,
  name: 'Opportunity: Deal',
  objectUniversalIdentifier: STD.opportunity.universalIdentifier,
  type: ViewType.FIELDS_WIDGET,
  icon: 'IconFileText',
  fields: columns([
    ['39440870-0057-4f47-ac8a-02c3a5114e65', productTypeField.config.universalIdentifier],
    ['2ba44736-d0f8-41c9-9e9a-0fe68b5daed4', productNameField.config.universalIdentifier],
    ['66c34e1f-5291-4570-8b43-bfc6de8f1509', STD.opportunity.fields.amount.universalIdentifier],
    ['dae0913e-9166-4c0f-b382-4572a679574f', sourceField.config.universalIdentifier],
    ['b0746391-324e-4c3a-84f5-2ae971e9b9ae', lostReasonField.config.universalIdentifier],
    ['7ba57567-037c-43c4-a60a-74cdfc1fda4e', noteField.config.universalIdentifier],
    ['69a42f44-c19a-4b64-bf13-03172b4f27c6', checklistCompleteField.config.universalIdentifier],
    ['2ba9cfd4-f405-47ba-b808-21c1622ce8a8', reassignedOnceField.config.universalIdentifier],
    ['f8dbdb88-0a2a-419c-9e15-38524c9b6917', OPPORTUNITY_REFERRED_BY_FIELD_UNIVERSAL_IDENTIFIER],
    ['2da61fc0-d75f-4e03-8f54-ea4f4153a8fc', OPPORTUNITY_REFERRAL_REASON_FIELD_UNIVERSAL_IDENTIFIER],
    ['d0004c14-c47c-405e-b413-1d48731c9582', OPPORTUNITY_FINANCIAL_ACCOUNT_FIELD_UNIVERSAL_IDENTIFIER],
  ]),
});
