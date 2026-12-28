import { defineNavigationMenuItem, NavigationMenuItemType } from 'twenty-sdk/define';
import { MISSING_DATA_VIEW_UNIVERSAL_IDENTIFIER } from '../views/missing-data.view';
import { TEAM_FOLDER_UNIVERSAL_IDENTIFIER } from './team-folder.navigation-menu-item';

// Shows "Missing data" in the sidebar (spike S2).
export default defineNavigationMenuItem({
  universalIdentifier: '90675a12-81e4-4267-8afc-307cb08b838d',
  type: NavigationMenuItemType.VIEW,
  name: 'Missing data',
  icon: 'IconAlertTriangle',
  position: 5,
  folderUniversalIdentifier: TEAM_FOLDER_UNIVERSAL_IDENTIFIER,
  viewUniversalIdentifier: MISSING_DATA_VIEW_UNIVERSAL_IDENTIFIER,
});
