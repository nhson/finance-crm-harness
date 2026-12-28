import { defineNavigationMenuItem, NavigationMenuItemType } from 'twenty-sdk/define';
import { HOLIDAY_SETTINGS_VIEW_UNIVERSAL_IDENTIFIER } from '../views/holiday-settings.view';
import { SETTINGS_FOLDER_UNIVERSAL_IDENTIFIER } from './settings.navigation-menu-item';

export default defineNavigationMenuItem({
  universalIdentifier: 'e1d9086f-1ed2-4266-a415-5d2e0591830f',
  type: NavigationMenuItemType.VIEW,
  name: 'Holidays',
  icon: 'IconBeach',
  position: 6,
  folderUniversalIdentifier: SETTINGS_FOLDER_UNIVERSAL_IDENTIFIER,
  viewUniversalIdentifier: HOLIDAY_SETTINGS_VIEW_UNIVERSAL_IDENTIFIER,
});
