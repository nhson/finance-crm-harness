import { defineView } from 'twenty-sdk/define';
import { opportunityBoard } from './opportunity-board';

export const LOANS_BOARD_VIEW_UNIVERSAL_IDENTIFIER = '4b6f4044-0b13-4fab-a369-2f865349c373';

// Loan Opportunities by stage, every owner: the Team pipeline (spec 6).
export default defineView(
  opportunityBoard('Team pipeline: Loans', 'IconLayoutKanban', 'LOAN', {
  view: LOANS_BOARD_VIEW_UNIVERSAL_IDENTIFIER,
  filter: '72028db8-c96c-425f-b643-4700bc523475',
  columns: {
    name: '2f910079-3eb1-405c-b21e-62a6d555ef5d',
    person: 'd350b1ac-d8ca-46b4-92f2-fe77c86a08de',
    amount: '3bead52f-c65d-4696-9dd1-c3fb816390fa',
    nextActionAt: '988d796f-d741-4e1e-a96e-205450d82eb5',
    owner: 'f899944a-b804-4405-84fb-00cacfbe158e',
  },
  groups: [
    '89208228-4d0d-4419-a052-1c864106b7a1',
    '969099af-8c94-40fe-89f7-9314a69a2973',
    '7bd07782-b7c7-480b-b614-a06b2c75cf40',
    '833bae2d-1804-42ea-b8f2-843943d4655e',
    '7b968491-e450-4815-a86b-f34af19e5e8a',
    '937392ce-c0bc-463a-bf3e-66b82871f97a',
    'bbd326c3-a395-4729-b198-1c93c3d6a9a9',
    'bcbc2b71-1374-42d7-91a7-ad3e1eebcbfe',
    '1ec63119-515c-4c3b-be9f-176deaa587c4',
  ],
}),
);
