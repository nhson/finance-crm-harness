import { defineNavigationMenuItem, NavigationMenuItemType } from 'twenty-sdk/define';
import { SERVICE_SETTING_SETTINGS_VIEW_UNIVERSAL_IDENTIFIER } from '../views/service-setting-settings.view';
import { SETTINGS_FOLDER_UNIVERSAL_IDENTIFIER } from './settings.navigation-menu-item';

export default defineNavigationMenuItem({
  universalIdentifier: '6526cc86-68ba-4fe6-9bf4-8f687c95b0a5',
  type: NavigationMenuItemType.VIEW,
  name: 'Service setting',
  icon: 'IconAdjustments',
  position: 9,
  folderUniversalIdentifier: SETTINGS_FOLDER_UNIVERSAL_IDENTIFIER,
  viewUniversalIdentifier: SERVICE_SETTING_SETTINGS_VIEW_UNIVERSAL_IDENTIFIER,
});
