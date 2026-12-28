import { defineNavigationMenuItem, NavigationMenuItemType } from 'twenty-sdk/define';
import { MENU_POSITION } from './menu-position';

export const SERVICE_FOLDER_UNIVERSAL_IDENTIFIER = 'b70f9199-c055-487f-9c01-818153090b82';

// The service agent's own Cases and the queue. Design 4.1.
export default defineNavigationMenuItem({
  universalIdentifier: SERVICE_FOLDER_UNIVERSAL_IDENTIFIER,
  type: NavigationMenuItemType.FOLDER,
  name: 'Service',
  icon: 'IconLifebuoy',
  position: MENU_POSITION.service,
});
