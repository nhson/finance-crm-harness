import { defineNavigationMenuItem, NavigationMenuItemType } from 'twenty-sdk/define';
import { IMPORT_POOL_VIEW_UNIVERSAL_IDENTIFIER } from '../views/import-pool.view';
import { TEAM_FOLDER_UNIVERSAL_IDENTIFIER } from './team-folder.navigation-menu-item';

// Shows "Import pool" in the sidebar.
export default defineNavigationMenuItem({
  universalIdentifier: '03b996f8-6789-4b9d-aafc-3fa0e1549ada',
  type: NavigationMenuItemType.VIEW,
  name: 'Import pool',
  icon: 'IconInbox',
  position: 6,
  folderUniversalIdentifier: TEAM_FOLDER_UNIVERSAL_IDENTIFIER,
  viewUniversalIdentifier: IMPORT_POOL_VIEW_UNIVERSAL_IDENTIFIER,
});
