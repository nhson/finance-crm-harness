import { defineNavigationMenuItem, NavigationMenuItemType } from 'twenty-sdk/define';
import { MY_CASES_VIEW_UNIVERSAL_IDENTIFIER } from '../views/my-cases.view';
import { SERVICE_FOLDER_UNIVERSAL_IDENTIFIER } from './service.navigation-menu-item';

// Shows "My cases" in the sidebar (spike S2).
export default defineNavigationMenuItem({
  universalIdentifier: '34f336da-da7f-4f1f-9e2f-c1e0e200e4b7',
  type: NavigationMenuItemType.VIEW,
  name: 'My cases',
  icon: 'IconInbox',
  position: 0,
  folderUniversalIdentifier: SERVICE_FOLDER_UNIVERSAL_IDENTIFIER,
  viewUniversalIdentifier: MY_CASES_VIEW_UNIVERSAL_IDENTIFIER,
});
