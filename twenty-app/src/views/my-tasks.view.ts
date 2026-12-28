import { defineView, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS as STD, ViewSortDirection, ViewType } from 'twenty-sdk/define';
import createdByWorkflow from '../fields/task/created-by-workflow.field';
import { columns, isMe, isNoneOf } from './view-filters';

export const MY_TASKS_VIEW_UNIVERSAL_IDENTIFIER = 'bbc13542-63bd-4154-aaf2-3e9c5cc24b6b';

const task = STD.task.fields;

// The viewer's Tasks still to do, soonest first, with the notices workflows sent marked (spec 6, ADR 0013).
export default defineView({
  universalIdentifier: MY_TASKS_VIEW_UNIVERSAL_IDENTIFIER,
  name: 'My tasks',
  objectUniversalIdentifier: STD.task.universalIdentifier,
  type: ViewType.TABLE,
  icon: 'IconCheckbox',
  fields: columns([
    ['7a30ce2a-9306-4c15-93c0-0d636f180f26', task.title.universalIdentifier],
    ['bf7bd85b-3a90-4354-b17b-83895b75254d', task.dueAt.universalIdentifier],
    ['4a12ee6a-b437-432d-8000-e6e640560df5', task.status.universalIdentifier],
    ['139990fa-0aa7-45b1-bc62-af84a6d878b1', createdByWorkflow.config.universalIdentifier],
    ['7475b08e-3adf-43b6-9b9d-41e82839c122', task.taskTargets.universalIdentifier],
    ['789cd44c-6cd0-4a83-a53a-ef2d03a0d9d9', task.createdAt.universalIdentifier],
  ]),
  filters: [
    isMe({ universalIdentifier: 'c677a212-f0bf-4caf-8820-48433fd5723c' }, task.assignee.universalIdentifier),
    isNoneOf({ universalIdentifier: 'c471cc94-39d5-4bbc-9c84-95e01cf090ab' }, task.status.universalIdentifier, ['DONE']),
  ],
  sorts: [{ universalIdentifier: '6fa70651-7df1-47c5-a318-b7cbb63986fb', fieldMetadataUniversalIdentifier: task.dueAt.universalIdentifier, direction: ViewSortDirection.ASC }],
});
