import { defineNavigationMenuItem, NavigationMenuItemType } from 'twenty-sdk/define';
import { UNASSIGNED_CASES_VIEW_UNIVERSAL_IDENTIFIER } from '../views/unassigned-cases.view';
import { SERVICE_FOLDER_UNIVERSAL_IDENTIFIER } from './service.navigation-menu-item';

// Shows "Unassigned cases" in the sidebar (spike S2).
export default defineNavigationMenuItem({
  universalIdentifier: '7958dc19-e048-4801-b589-7fd2f9983dca',
  type: NavigationMenuItemType.VIEW,
  name: 'Unassigned cases',
  icon: 'IconInboxOff',
  position: 1,
  folderUniversalIdentifier: SERVICE_FOLDER_UNIVERSAL_IDENTIFIER,
  viewUniversalIdentifier: UNASSIGNED_CASES_VIEW_UNIVERSAL_IDENTIFIER,
});
