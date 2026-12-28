import { defineNavigationMenuItem, NavigationMenuItemType } from 'twenty-sdk/define';
import { SALES_SETTING_SETTINGS_VIEW_UNIVERSAL_IDENTIFIER } from '../views/sales-setting-settings.view';
import { SETTINGS_FOLDER_UNIVERSAL_IDENTIFIER } from './settings.navigation-menu-item';

export default defineNavigationMenuItem({
  universalIdentifier: '8eceabc7-26d6-4c68-b82b-0c3da0730467',
  type: NavigationMenuItemType.VIEW,
  name: 'Sales setting',
  icon: 'IconAdjustments',
  position: 8,
  folderUniversalIdentifier: SETTINGS_FOLDER_UNIVERSAL_IDENTIFIER,
  viewUniversalIdentifier: SALES_SETTING_SETTINGS_VIEW_UNIVERSAL_IDENTIFIER,
});
