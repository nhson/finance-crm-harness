import { defineObject, FieldType, NumberDataType } from 'twenty-sdk/define';
import { CASE_TYPE_OPTIONS, LEAD_SOURCE_OPTIONS } from './options';
import { pinned } from './option-ids';

// A Deadline policy (spec 4.1): for a Lead source when appliesTo is LEAD_SOURCE, for a Case type when CASE_TYPE. Two selects rather than one free-text value, so a manager cannot mistype one.
export const DEADLINE_POLICY_UNIVERSAL_IDENTIFIER = '61a2d16f-676e-473d-a750-baabbe65873c';
export const DEADLINE_POLICY_FIELDS = {
  name: 'a734b17f-939a-44ea-8755-becaf2c34cf6',
  appliesTo: '023b9133-574a-480d-8559-ac7fe531d030',
  source: 'dadcec1b-c506-4057-bde1-7cf4292d5c33',
  caseType: '3ecc7347-b8b3-4b5b-8c82-7e0520720f8e',
  workingHours: '6a65ac29-a804-45e1-a906-e73a4ee385a2',
  warnAtPercent: '2de2e080-ed70-45a7-8240-49f0d603c3ae',
} as const;

export default defineObject({
  universalIdentifier: DEADLINE_POLICY_UNIVERSAL_IDENTIFIER,
  nameSingular: 'deadlinePolicy',
  namePlural: 'deadlinePolicies',
  labelSingular: 'Deadline policy',
  labelPlural: 'Deadline policies',
  description: 'How many working hours a Lead (by source) or a Case (by type) has, and when a Case owner is warned.',
  icon: 'IconHourglass',
  labelIdentifierFieldMetadataUniversalIdentifier: DEADLINE_POLICY_FIELDS.name,
  fields: [
    { universalIdentifier: DEADLINE_POLICY_FIELDS.name, name: 'name', label: 'Name', type: FieldType.TEXT, icon: 'IconAbc' },
    { universalIdentifier: DEADLINE_POLICY_FIELDS.appliesTo, name: 'appliesTo', label: 'Applies to', type: FieldType.SELECT, icon: 'IconCategory', options: pinned(DEADLINE_POLICY_FIELDS.appliesTo, [
      { value: 'LEAD_SOURCE', label: 'Nguồn khách', position: 0, color: 'turquoise' },
      { value: 'CASE_TYPE', label: 'Loại phiếu', position: 1, color: 'brown' },
    ]) },
    { universalIdentifier: DEADLINE_POLICY_FIELDS.source, name: 'source', label: 'Lead source', type: FieldType.SELECT, icon: 'IconSourceCode', isNullable: true, options: pinned(DEADLINE_POLICY_FIELDS.source, LEAD_SOURCE_OPTIONS) },
    { universalIdentifier: DEADLINE_POLICY_FIELDS.caseType, name: 'caseType', label: 'Case type', type: FieldType.SELECT, icon: 'IconLifebuoy', isNullable: true, options: pinned(DEADLINE_POLICY_FIELDS.caseType, CASE_TYPE_OPTIONS) },
    { universalIdentifier: DEADLINE_POLICY_FIELDS.workingHours, name: 'workingHours', label: 'Working hours', type: FieldType.NUMBER, icon: 'IconHourglass', universalSettings: { dataType: NumberDataType.FLOAT, decimals: 2 } },
    { universalIdentifier: DEADLINE_POLICY_FIELDS.warnAtPercent, name: 'warnAtPercent', label: 'Warn at (%)', type: FieldType.NUMBER, icon: 'IconAlertTriangle', isNullable: true, universalSettings: { dataType: NumberDataType.INT, decimals: 0 } },
  ],
});
