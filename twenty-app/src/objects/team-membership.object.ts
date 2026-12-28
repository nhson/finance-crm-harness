import { defineObject, FieldType, NumberDataType } from 'twenty-sdk/define';

// A Team membership (spec 4.1). lastAssignedAt is when routing last gave this member a record: the next pick goes to whoever has waited longest (spike S13).
export const TEAM_MEMBERSHIP_UNIVERSAL_IDENTIFIER = 'a32927b4-dcbe-4d39-b8d6-3d9fdb8fac6a';
export const TEAM_MEMBERSHIP_FIELDS = {
  name: 'eea184af-6d79-4167-ab26-63c656f2b159',
  limit: '8daf4722-89ed-4158-95cf-9311ae4b87d1',
  available: '48407340-5702-4511-88cf-185d85fef4b9',
  lastAssignedAt: 'b23e7b37-2482-4844-a3d0-fa84014935e1',
} as const;

export default defineObject({
  universalIdentifier: TEAM_MEMBERSHIP_UNIVERSAL_IDENTIFIER,
  nameSingular: 'teamMembership',
  namePlural: 'teamMemberships',
  labelSingular: 'Team membership',
  labelPlural: 'Team memberships',
  description: 'One member of a Team: how many open Leads or Cases they may hold, and whether they take new ones.',
  icon: 'IconUserPlus',
  labelIdentifierFieldMetadataUniversalIdentifier: TEAM_MEMBERSHIP_FIELDS.name,
  fields: [
    { universalIdentifier: TEAM_MEMBERSHIP_FIELDS.name, name: 'name', label: 'Name', type: FieldType.TEXT, icon: 'IconAbc' },
    { universalIdentifier: TEAM_MEMBERSHIP_FIELDS.limit, name: 'limit', label: 'Limit', type: FieldType.NUMBER, icon: 'IconNumber', defaultValue: 30, universalSettings: { dataType: NumberDataType.INT, decimals: 0 } },
    { universalIdentifier: TEAM_MEMBERSHIP_FIELDS.available, name: 'available', label: 'Available', type: FieldType.BOOLEAN, icon: 'IconCircleCheck', defaultValue: true },
    { universalIdentifier: TEAM_MEMBERSHIP_FIELDS.lastAssignedAt, name: 'lastAssignedAt', label: 'Last assigned at', type: FieldType.DATE_TIME, icon: 'IconClock', isNullable: true },
  ],
});
