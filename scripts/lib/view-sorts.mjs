// Keeps the sorts of a view in the order the App means. Twenty 2.65 stores no order: it goes by
// creation time, then by random id, and applying the App creates all of a view's sorts at the same
// moment, so which one leads is chance. A second sort that leads is deleted here; applying the App
// again then creates it later than the first, which puts it second for good.
import { gql } from './twenty.mjs';

// Every view of the App with two sorts (its identifier in twenty-app/src/views), and the field of
// the sort that comes second.
export const SECOND_SORTS = [
  { name: 'My call list', view: '6aafc357-7acb-4dfe-9348-0eb536774e4b', field: 'createdAt' },
  { name: 'Person: Deals', view: '9a48d068-4b5a-42c9-ac03-633a47838417', field: 'createdAt' },
  { name: 'Person: Cases', view: 'b8e5b45c-7947-482d-85f8-530e0af7b663', field: 'openedAt' },
  { name: 'Person: Products', view: '70e9b0e2-494c-4037-b8f5-b738cb9e910c', field: 'nextDueDate' },
  { name: 'Opportunity: Products', view: 'ff62e2c3-fd94-43fd-9bb4-b7d46eeee594', field: 'nextDueDate' },
];

/** Deletes each second sort that Twenty put first. True if any was, so the App must be applied again. */
export async function removeMisplacedSorts(adminKey) {
  const { getViews } = await gql(
    'read view sorts',
    '{ getViews { id universalIdentifier objectMetadataId viewSorts { id fieldMetadataId } } }',
    {},
    adminKey,
  );
  const { objects } = await gql(
    'read fields',
    '{ objects(paging:{first:200}) { edges { node { id fields(paging:{first:300}) { edges { node { id name } } } } } } }',
    {},
    adminKey,
  );
  const removed = [];
  for (const second of SECOND_SORTS) {
    const view = getViews.find((v) => v.universalIdentifier === second.view);
    if (!view) throw new Error(`View "${second.name}" is missing after applying the App`);
    const object = objects.edges.find(({ node }) => node.id === view.objectMetadataId).node;
    const fieldMetadataId = object.fields.edges.find(({ node }) => node.name === second.field).node.id;
    const [first] = view.viewSorts;
    if (view.viewSorts.length < 2 || first.fieldMetadataId !== fieldMetadataId) continue;
    await gql('destroyViewSort', 'mutation($input:DestroyViewSortInput!){ destroyViewSort(input:$input) }', { input: { id: first.id } }, adminKey);
    removed.push(second.name);
  }
  if (removed.length) console.log(`View sorts in the wrong order: ${removed.join(', ')}. Applying the App again to put them right.`);
  return removed.length > 0;
}
