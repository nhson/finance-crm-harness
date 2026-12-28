import { defineNavigationMenuItem, NavigationMenuItemType } from 'twenty-sdk/define';
import { COMPLAINTS_REGISTER_VIEW_UNIVERSAL_IDENTIFIER } from '../views/complaints-register.view';
import { TEAM_FOLDER_UNIVERSAL_IDENTIFIER } from './team-folder.navigation-menu-item';

// Shows "Complaints register" in the sidebar.
export default defineNavigationMenuItem({
  universalIdentifier: '865ab910-f6c4-419c-a28c-b7225168fd60',
  type: NavigationMenuItemType.VIEW,
  name: 'Complaints register',
  icon: 'IconMessageReport',
  position: 11,
  folderUniversalIdentifier: TEAM_FOLDER_UNIVERSAL_IDENTIFIER,
  viewUniversalIdentifier: COMPLAINTS_REGISTER_VIEW_UNIVERSAL_IDENTIFIER,
});
