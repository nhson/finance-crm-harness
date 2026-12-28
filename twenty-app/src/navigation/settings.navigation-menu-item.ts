import { defineNavigationMenuItem, NavigationMenuItemType } from 'twenty-sdk/define';
import { MENU_POSITION } from './menu-position';

export const SETTINGS_FOLDER_UNIVERSAL_IDENTIFIER = 'bf2f3a40-64ae-4777-ab76-ae794aaa1f18';

// The "Settings" folder: one view per settings object (spec 4.1, 6), for managers.
export default defineNavigationMenuItem({
  universalIdentifier: SETTINGS_FOLDER_UNIVERSAL_IDENTIFIER,
  type: NavigationMenuItemType.FOLDER,
  name: 'Settings',
  icon: 'IconSettings',
  position: MENU_POSITION.settings,
});
