import { defineField, FieldType, STANDARD_OBJECT_UNIVERSAL_IDENTIFIERS as STD } from 'twenty-sdk/define';

// Marks a Task that a workflow created as a notice (ADR 0013), so My tasks can show it apart.
export default defineField({
  universalIdentifier: 'fc29c359-c5c8-4c3a-833b-aa771a37a89c',
  objectUniversalIdentifier: STD.task.universalIdentifier,
  name: 'createdByWorkflow',
  label: 'From workflow',
  type: FieldType.BOOLEAN,
  icon: 'IconRobot',
  defaultValue: false,
});
