import { defineNavigationMenuItem, NavigationMenuItemType } from 'twenty-sdk/define';
import { MENU_POSITION } from './menu-position';

export const RECORDS_FOLDER_UNIVERSAL_IDENTIFIER = '258f8643-b5eb-4fd8-8b19-41e06318f160';

// Records that need putting right. Design 4.1.
export default defineNavigationMenuItem({
  universalIdentifier: RECORDS_FOLDER_UNIVERSAL_IDENTIFIER,
  type: NavigationMenuItemType.FOLDER,
  name: 'Records',
  icon: 'IconDatabase',
  position: MENU_POSITION.records,
});
