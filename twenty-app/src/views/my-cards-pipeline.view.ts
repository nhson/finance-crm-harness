import { defineView } from 'twenty-sdk/define';
import { opportunityBoard } from './opportunity-board';

export const MY_CARDS_PIPELINE_VIEW_UNIVERSAL_IDENTIFIER = '4d82778b-2c39-4bff-b938-4e6e59900d60';

// The viewer's own Cards Opportunities by stage: My pipeline (spec 6).
export default defineView(
  opportunityBoard('My pipeline: Cards', 'IconLayoutKanban', 'CARD', {
  view: MY_CARDS_PIPELINE_VIEW_UNIVERSAL_IDENTIFIER,
  filter: '4aa426d2-d8b8-496f-bb63-516398acd7fd',
  mine: '332b52e9-1e51-402d-abba-855347441ca6',
  columns: {
    name: '0403db8f-a4a7-4f37-ad54-6718e76359ff',
    person: 'a2103a37-da6c-40c7-a11c-6437280f2805',
    amount: '7ba826db-2c8e-49a0-bcad-b92d9fedb4fa',
    nextActionAt: 'c408e583-3a16-4c13-9a47-effd736b74f7',
    owner: '1afcb3ef-eafa-43d3-b08e-0a0d0e5c5bce',
  },
  groups: [
    'd5de0ade-3e05-40b4-b3f6-6c60ba836153',
    '87db4ecf-513f-4f39-afb8-a2042fd668ea',
    '00f98e68-5d6a-4c4e-aa09-819786b9a048',
    'eaf9f3c1-f059-4afd-a72e-9c3becf026ff',
    '1e932980-c583-4087-9d1e-f5d6be853402',
    'ca1f58b9-7d4e-4b61-8ecd-a69e572de1ba',
    '92e2e861-8e12-4046-95ee-d3751f316d15',
    '498e34f6-771f-46ed-905f-e7637ce9b6ec',
    'dc408b71-86fc-47c7-9e82-0a49d12c894c',
  ],
}),
);
