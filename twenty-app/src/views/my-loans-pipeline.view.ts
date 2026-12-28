import { defineView } from 'twenty-sdk/define';
import { opportunityBoard } from './opportunity-board';

export const MY_LOANS_PIPELINE_VIEW_UNIVERSAL_IDENTIFIER = 'c3733729-a154-435a-8df8-81d58f5dc4da';

// The viewer's own Loans Opportunities by stage: My pipeline (spec 6).
export default defineView(
  opportunityBoard('My pipeline: Loans', 'IconLayoutKanban', 'LOAN', {
  view: MY_LOANS_PIPELINE_VIEW_UNIVERSAL_IDENTIFIER,
  filter: 'd6805aed-5706-4a1f-b422-2bdae53dc4c3',
  mine: '42cc9724-4dab-410b-ac97-547e06270eee',
  columns: {
    name: 'c558303b-6293-4835-9220-51281f3df4cf',
    person: 'ea4b25df-1a63-4d44-a6b1-acdef73f242f',
    amount: '5c908fe2-f3d2-44d2-a7fd-76bd02cfc3f3',
    nextActionAt: 'a8b20eb4-3eca-4a4f-a9c7-0920552ab39d',
    owner: 'c16677ab-d71a-461a-8394-eb5fff0245df',
  },
  groups: [
    '92636377-2940-4577-aedc-ef7ccce26e9c',
    '0d44dbbc-9a74-4b62-8a50-94818bdeca9c',
    '24c2e8e9-e138-4840-b5f9-8e79e9df74c5',
    'ac74f8c8-74a6-47fa-888c-5746baa30147',
    '081286da-a2c7-46a2-85f7-6e68cf8721de',
    'eb7cc03e-cd4d-4cea-be61-07536967b4b7',
    '4dd3c769-2e58-4ab8-8a9a-0be47085390f',
    'd44c157f-b2fd-4a14-afab-9040ff39d322',
    'bae09f49-19f0-4676-83fa-341d2eb1c012',
  ],
}),
);
