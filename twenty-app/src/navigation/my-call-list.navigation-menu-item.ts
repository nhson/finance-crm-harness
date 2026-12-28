import { defineNavigationMenuItem, NavigationMenuItemType } from 'twenty-sdk/define';
import { MY_CALL_LIST_VIEW_UNIVERSAL_IDENTIFIER } from '../views/my-call-list.view';
import { SALES_FOLDER_UNIVERSAL_IDENTIFIER } from './sales.navigation-menu-item';

// The officer's first screen of the day (spec 5.3, 6).
export default defineNavigationMenuItem({
  universalIdentifier: '62d69354-f6d6-44d6-9777-23b460cdcb96',
  type: NavigationMenuItemType.VIEW,
  name: 'My call list',
  icon: 'IconPhoneCall',
  position: 0,
  folderUniversalIdentifier: SALES_FOLDER_UNIVERSAL_IDENTIFIER,
  viewUniversalIdentifier: MY_CALL_LIST_VIEW_UNIVERSAL_IDENTIFIER,
});
