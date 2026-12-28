// What `make apply` deletes. Applying the App never deletes from the workspace Custom application
// (spike S12), so anything the App or Twenty put in a workspace that should no longer be there is
// listed here and deleted by name, every time, which is a no-op once it is gone.
//
// So far: Twenty's two demo workflows (Phase 1a spec 5.8), and views with their menu items. When the
// App drops a logic function, front component, command-menu item or page tab, add a kind here with
// the call that deletes it (docs/plans/spike-results.md, S12).
import { gql, records } from './twenty.mjs';

// By universal identifier, so a view someone made on screen with the same name is never touched.
export const RETIRED_VIEWS = {
  // Closing asks for both since the Change status button (ADR 0018), so nothing could appear here.
  'Cases missing close data': '07b04aa3-e466-4821-a1cc-02c3ba2767c5',
};

/** Deletes the views the App has dropped, and the menu items that open them. */
export async function deleteRetiredViews(adminKey) {
  const { getViews, navigationMenuItems } = await gql('retiredViews', '{ getViews { id name universalIdentifier } navigationMenuItems { id viewId } }', {}, adminKey);
  const views = getViews.filter((v) => Object.values(RETIRED_VIEWS).includes(v.universalIdentifier));
  for (const view of views) {
    for (const item of navigationMenuItems.filter((i) => i.viewId === view.id)) {
      await gql('deleteNavigationMenuItem', 'mutation($id: UUID!) { deleteNavigationMenuItem(id: $id) { id } }', { id: item.id }, adminKey);
    }
    await gql('destroyView', 'mutation($id: String!) { destroyView(id: $id) }', { id: view.id }, adminKey);
  }
  return views.length ? `Retired views deleted: ${views.map((v) => v.name).join(', ')}.` : 'No retired views left.';
}

export const RETIRED_WORKFLOWS = ['Quick Lead', 'Create company when adding a new person'];

// Workflows are only reachable with a signed-in user's token (API keys are refused). Their runs are
// records named "#<n> - <workflow name>" that no longer point at the workflow, so they are deleted
// by name with the admin key.
export async function deleteRetiredWorkflows({ userToken, adminKey }) {
  const { coreWorkflows } = await records('coreWorkflows', '{ coreWorkflows { edges { node { id name } } } }', {}, userToken);
  const retired = coreWorkflows.edges.map((e) => e.node).filter((w) => RETIRED_WORKFLOWS.includes(w.name));
  if (retired.length) {
    await records(
      'deleteCoreWorkflows',
      'mutation($input:DeleteCoreWorkflowsInput!){ deleteCoreWorkflows(input: $input){ id } }',
      { input: { coreWorkflowIds: retired.map((w) => w.id) } },
      userToken,
    );
  }
  let runs = 0;
  for (const name of RETIRED_WORKFLOWS) {
    for (const filter of ['{ name: { like: $name } }', '{ name: { like: $name }, deletedAt: { is: NOT_NULL } }']) {
      const answer = await records(
        'destroyWorkflowRuns',
        `mutation($name:String!){ destroyWorkflowRuns(filter: ${filter}){ id } }`,
        { name: `% - ${name}` },
        adminKey,
      );
      runs += answer.destroyWorkflowRuns.length;
    }
  }
  return retired.length || runs
    ? `Retired workflows deleted: ${retired.map((w) => w.name).join(', ') || 'none'}, and ${runs} of their runs.`
    : 'No retired workflows left.';
}
