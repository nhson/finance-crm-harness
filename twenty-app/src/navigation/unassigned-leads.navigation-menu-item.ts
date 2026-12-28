import { defineNavigationMenuItem, NavigationMenuItemType } from 'twenty-sdk/define';
import { UNASSIGNED_LEADS_VIEW_UNIVERSAL_IDENTIFIER } from '../views/unassigned-leads.view';
import { TEAM_FOLDER_UNIVERSAL_IDENTIFIER } from './team-folder.navigation-menu-item';

// Shows "Unassigned leads" in the sidebar (spike S2).
export default defineNavigationMenuItem({
  universalIdentifier: 'c3c7613d-96ac-4be7-9281-22808a021883',
  type: NavigationMenuItemType.VIEW,
  name: 'Unassigned leads',
  icon: 'IconUserQuestion',
  position: 4,
  folderUniversalIdentifier: TEAM_FOLDER_UNIVERSAL_IDENTIFIER,
  viewUniversalIdentifier: UNASSIGNED_LEADS_VIEW_UNIVERSAL_IDENTIFIER,
});
