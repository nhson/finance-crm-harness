// The ids of select options, by field. Without one, Twenty derives an option's id from its label, so
// a reworded label looks like a second option with the same value and `twenty app apply` refuses it.
// These are the ids the options were created with: never change one. A new option gets a new UUID v4.
const OPTION_IDS: Record<string, Record<string, string>> = {
  // case.caseType
  '2c95ed2d-4e99-42e6-9726-6feef94e6fa4': {
    ENQUIRY: '008a3d7c-4e35-5d2e-94de-c1b29befe51c',
    REQUEST: 'a749215d-5835-5391-9bfa-818f9cc28f6d',
    CARD_REQUEST: '3728d9b6-a162-52b2-a83c-70f4c7d81d71',
    COMPLAINT: '01cf7750-4dd6-53b0-9db5-ca67f7b02477',
    DISPUTE: '8134a403-18df-5dbf-95ec-dddbcadb3d84',
    HARDSHIP: '65c2b5a6-5264-53c7-bbfd-351c904d9205',
  },
  // case.cause
  'f786b6f4-4fc9-4163-a250-8fc5bd5c11d2': {
    CUSTOMER_QUESTION: 'a035ee7d-c916-57b3-9b04-5727f0a960b9',
    PROCESS_ERROR: '218a7f7d-60fa-5da8-ae5a-7d4b1d9a0487',
    SYSTEM_ERROR: '4e2e4330-3d47-5dce-a105-25a622385549',
    STAFF_BEHAVIOUR: '818aff2f-ac4b-54a1-93b3-ad4622a6c844',
    OTHER: '1f0a650f-08db-50e4-96bd-413cbb172b21',
  },
  // case.resolution
  'ff4c05dd-f663-4d46-bbe5-1a91cac65d2f': {
    ANSWERED: '07901b14-8cb6-58f7-8cde-18a5cdeb921a',
    FIXED: '58c85eaf-c251-580b-8ea8-8ac041378982',
    REFERRED_TO_BACK_OFFICE: '02628c63-8a15-5709-91a9-7dba74a17d2b',
    NO_ACTION_NEEDED: '50334d58-b649-5774-b069-8dc7abd87c1e',
  },
  // case.status
  '21f9a13c-2ffa-417a-bc08-b9c5f5f8969d': {
    OPEN: 'c417e5cd-9377-5d3e-8523-8f3dcfc4703e',
    IN_PROGRESS: 'e48430d0-2b24-5796-a1fb-fe7269a53042',
    WAITING_ON_CUSTOMER: 'adecac67-20f3-5818-a3bf-3c14d0e9c714',
    WAITING_ON_BACK_OFFICE: '9919c0e4-ad28-443f-a55e-0da63b9adf8d',
    CLOSED: 'd78e53d8-d491-5d2f-a524-e477f6c8d7ad',
  },
  // case.cardRequestReason
  '6faa959a-0fe9-4b91-94f7-7e9123be0dc6': {
    LOST: 'bf664820-8a39-4019-abed-72be09335259',
    STOLEN: '0f675e33-88ac-40ac-ab88-8cc4e7f523b9',
    OTHER: '56c595b4-950e-4b3b-8682-e74d42cdd01a',
  },
  // caseRouting.caseType
  '55608488-ce6e-4164-be78-7ec9a060f4c5': {
    ENQUIRY: '9126e8c3-d784-559b-90dc-1064587c45cb',
    REQUEST: '8cf977f0-cc84-5bff-ae21-15b2fdbbee92',
    CARD_REQUEST: 'b312b0f6-9d6f-5a95-a3f7-d565211b1422',
    COMPLAINT: 'e16f36fb-7bb6-58e1-be31-3ad490a0bd85',
    DISPUTE: '58154be4-719f-5a48-803a-0542f1533a3e',
    HARDSHIP: '2fda3719-e700-593a-bfdd-7261f6aba8a3',
  },
  // checklistTemplate.productType
  'c8909ef8-6eaf-4695-a2f4-9deb33f84a2b': {
    LOAN: '6de53bc9-f22c-5964-a6ab-9c62d0efb3fd',
    CARD: 'a1daec37-909b-5005-afe1-97327c44b28d',
  },
  // contactAttempt.outcome
  '3235e1d1-3235-49c5-a460-0b31471155f5': {
    NO_ANSWER: '3cd7e64f-0452-5702-9fe3-4997fd23b997',
    CALL_BACK: '7f3b15fb-2a38-52af-8f05-11426891a071',
    NOT_INTERESTED: '25ddc7fa-5837-58b8-b57e-57fc6449347c',
    QUALIFIED: 'a499fa06-0d43-5a79-afa3-3c6be167f53f',
    WRONG_NUMBER: '7a47c71c-c6f1-5c9a-801c-ae4ac97800b4',
  },
  // deadlinePolicy.appliesTo
  '023b9133-574a-480d-8559-ac7fe531d030': {
    LEAD_SOURCE: 'e38993f0-583a-5626-a64f-7c1ca6292885',
    CASE_TYPE: 'b6c3e66a-fd38-5ff5-a688-fd820e273c66',
  },
  // deadlinePolicy.caseType
  '3ecc7347-b8b3-4b5b-8c82-7e0520720f8e': {
    ENQUIRY: '4a53d78e-c102-5cc1-b7cf-6b5030a9caae',
    REQUEST: '294370ab-8c18-5730-a6f6-c47dc108eb76',
    CARD_REQUEST: 'f977bf22-df9b-55d7-8eb8-020e6db35768',
    COMPLAINT: '3ffb4e4f-c796-5a08-9066-ac9500a1c294',
    DISPUTE: '0f91e70a-36e1-5c19-a22d-1fbadda8392b',
    HARDSHIP: '928d8c5e-255e-5916-b25a-abc6e2874f18',
  },
  // deadlinePolicy.source
  'dadcec1b-c506-4057-bde1-7cf4292d5c33': {
    WEB_FORM: '674898f8-43e8-5933-a042-2c696d3e16d6',
    HOTLINE: '46205090-f9ce-5450-8371-6d3bd437cba3',
    REFERRAL: 'd67aa3bd-fb6b-5753-9b2b-5dd109b4d08e',
    PARTNER: 'f789fe9a-022e-5fc9-be1c-dc97a6294da1',
    WALK_IN: '0b11f808-024a-5c59-ba0c-7fc4a033ddea',
  },
  // financialAccount.productType
  'ac30fd0a-e014-4241-be03-b8e10a6e9542': {
    LOAN: 'ab64f09e-3416-51a0-bca1-e5cff7944d81',
    CARD: '35d2eb01-1116-5306-a450-7693a8356c54',
  },
  // financialAccount.status
  'dc9510b9-73c1-474d-b0e6-f5a62a03db80': {
    ACTIVE: '15553ce2-c66d-5d1f-8a0d-e0f83ba0b602',
    CLOSED: 'd8298b36-c700-5b32-a9ae-f719ee3edeea',
    WRITTEN_OFF: '8d9e2aaf-3633-5522-9856-0fda48b322d0',
  },
  // leadImport.status
  '252970bb-b919-444a-b243-b792ff1484b6': {
    WAITING: '3a98c42f-55c8-4d04-823d-9b3903094d81',
    RUNNING: 'e3c7bf43-eae6-47c7-992a-5284354ea5d1',
    DONE: '29472b51-6a64-4b8e-aeb6-37f6cd1d3b2e',
    FAILED: 'd3414777-7d58-43a8-8b68-89685a24a4bc',
  },
  // routingRule.productType
  '0bcf1f36-5d04-40ad-806c-7809de969f8c': {
    LOAN: '17577706-f649-54db-b006-465722c57663',
    CARD: '54dc7ab2-00e6-5521-8097-cad082c968df',
  },
  // routingRule.source
  'd8a96f92-0304-47d7-8d75-502426658b6a': {
    WEB_FORM: '9b4cf615-1c56-5cae-b0ed-4bd3d065035a',
    HOTLINE: 'b9d47c92-6163-5739-accd-b205a3005f64',
    REFERRAL: 'a92ccfab-8855-50ce-b46e-ba4e19cb9f41',
    PARTNER: 'baa22ead-9e89-5570-a671-7617207b65af',
    WALK_IN: '1de1b290-521e-532a-94a6-dc2d857bb68c',
  },
  // team.kind
  '76982186-fac0-4c98-b05a-cf1fb19aac65': {
    SALES: '41da31e1-52bc-54f3-9998-53ea7a060d6f',
    SERVICE: '85f35d20-e732-56d9-be71-45191116cd13',
    BACK_OFFICE: '1a977726-ca9b-4dcd-a07c-e51f819cf756',
    CARD_OPERATIONS: '95cdb24b-2837-4c2d-9081-dd1eac0f4c7d',
  },
  // workOrder.status
  'c18362c6-e555-4d2b-bace-5c45ba5c9af7': {
    OPEN: '05fc553a-5f7d-4976-83ba-1b389e969fb9',
    IN_PROGRESS: 'e178d823-cd3a-4a2a-953b-4ac979551159',
    DONE: '850a5ac8-7de7-402f-901e-682a214b73bc',
    CANCELLED: '2db55d41-5718-4166-a84f-ae861e1e2e33',
  },
  // workOrder.workType
  '547b7a07-7a4b-4a2c-8e2d-77afa25d9bf3': {
    SYSTEM_CHANGE: 'a65aa196-d2ae-4849-84e0-dec1395894b0',
    BLOCK_CARD: 'fdb1e640-b7b5-4328-bd55-dfbc7d2d7604',
  },
};

/** The options of the field `fieldId`, each with its fixed id. */
export const pinned = <T extends { value: string }>(fieldId: string, options: T[]): (T & { id: string })[] =>
  options.map((option) => {
    const id = OPTION_IDS[fieldId]?.[option.value];
    if (!id) throw new Error(`No option id for ${option.value} of field ${fieldId}: add one to option-ids.ts`);
    return { id, ...option };
  });
