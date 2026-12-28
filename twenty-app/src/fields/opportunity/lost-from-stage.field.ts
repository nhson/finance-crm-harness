import { defineField, FieldType, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS as STD } from 'twenty-sdk/define';
import { STAGE_LABELS } from '../../logic/labels';

// The stage the deal was at when it was last lost (Phase 1b spec 4.2, 5.8), beside its lostReason.
export const OPPORTUNITY_LOST_FROM_STAGE_FIELD_UNIVERSAL_IDENTIFIER = 'ba2dc174-bb6b-4880-8a5a-59f884e94680';

export default defineField({
  universalIdentifier: OPPORTUNITY_LOST_FROM_STAGE_FIELD_UNIVERSAL_IDENTIFIER,
  objectUniversalIdentifier: STD.opportunity.universalIdentifier,
  name: 'lostFromStage',
  label: 'Lost from stage',
  type: FieldType.SELECT,
  icon: 'IconArrowBackUp',
  isNullable: true,
  options: [
    { id: '42e2f451-5101-4952-911d-de5607482659', value: 'NEW', label: STAGE_LABELS.NEW!, position: 0, color: 'gray' },
    { id: '950f3c7e-07e7-4b67-9ccd-fb163ed8e22a', value: 'CONTACTED', label: STAGE_LABELS.CONTACTED!, position: 1, color: 'gray' },
    { id: '99f82fb9-f069-4865-9cc2-89a954ccbeca', value: 'QUALIFIED', label: STAGE_LABELS.QUALIFIED!, position: 2, color: 'gray' },
    { id: '121d70f9-c8be-4b98-92d5-13aeac13ec4c', value: 'APPLICATION', label: STAGE_LABELS.APPLICATION!, position: 3, color: 'gray' },
    { id: '7d1a56d4-5ad8-4dac-ab3a-8371695d2dc5', value: 'IN_ASSESSMENT', label: STAGE_LABELS.IN_ASSESSMENT!, position: 4, color: 'gray' },
    { id: '908e1c7f-196f-44a0-921a-31a1b2dc93a4', value: 'APPROVED', label: STAGE_LABELS.APPROVED!, position: 5, color: 'gray' },
    { id: 'd8c32335-5cfb-4584-b8bf-e5b399d95392', value: 'DECLINED', label: STAGE_LABELS.DECLINED!, position: 6, color: 'gray' },
    { id: '69ec5244-5910-4fb2-a2d8-1e80fac660a3', value: 'FUNDED', label: STAGE_LABELS.FUNDED!, position: 7, color: 'gray' },
  ],
});
