import { defineNavigationMenuItem, NavigationMenuItemType } from 'twenty-sdk/define';
import { MENU_POSITION } from './menu-position';

export const SALES_FOLDER_UNIVERSAL_IDENTIFIER = 'a1ff52c0-992c-4fdd-8cac-d21bcc5a0fe7';

// The officer's own work, and the whole pipeline as a list. Design 4.1.
export default defineNavigationMenuItem({
  universalIdentifier: SALES_FOLDER_UNIVERSAL_IDENTIFIER,
  type: NavigationMenuItemType.FOLDER,
  name: 'Sales',
  icon: 'IconCoin',
  position: MENU_POSITION.sales,
});
