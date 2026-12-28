import { defineView } from 'twenty-sdk/define';
import { opportunityBoard } from './opportunity-board';

export const CARDS_BOARD_VIEW_UNIVERSAL_IDENTIFIER = 'a47aa3ac-d627-4ecf-94c1-36c9f466693d';

// Card Opportunities by stage, every owner: the Team pipeline (spec 6).
export default defineView(
  opportunityBoard('Team pipeline: Cards', 'IconLayoutKanban', 'CARD', {
  view: CARDS_BOARD_VIEW_UNIVERSAL_IDENTIFIER,
  filter: 'e8abf705-64cf-46ac-aee0-1e777cf36b44',
  columns: {
    name: 'b32983b7-83dd-46a7-8848-fa5515c013c1',
    person: '69829830-df3f-45a0-8f9c-40803ca7ee65',
    amount: '3a3fd3d1-88f4-4f53-a044-117d25fac842',
    nextActionAt: '5f041357-fdf4-4669-9404-6d0a90273031',
    owner: 'b96f4dde-d55e-4c31-bf38-9f42119352ab',
  },
  groups: [
    '96f243bc-8881-4776-b913-3a9d60e4630c',
    '245fe23a-3c48-48bf-99ec-10392f4eb576',
    '0c27b571-2700-4128-bffc-f639c7891901',
    '1925e9ff-cef6-4590-b2d8-5c3ff07c5374',
    '1900bd14-8f39-4865-b5bb-aef9a9dafe0c',
    '5be5de82-76c5-441a-8202-4fdf20442442',
    'c7558801-2d76-49e0-81f7-769489501a1c',
    'db13ce04-1434-44c6-90b4-b48668c3942b',
    '5f1693ef-c6c0-41a2-8fbf-c70474129679',
  ],
}),
);
