import { defineNavigationMenuItem, NavigationMenuItemType } from 'twenty-sdk/define';
import { CHECKLIST_TEMPLATE_SETTINGS_VIEW_UNIVERSAL_IDENTIFIER } from '../views/checklist-template-settings.view';
import { SETTINGS_FOLDER_UNIVERSAL_IDENTIFIER } from './settings.navigation-menu-item';

export default defineNavigationMenuItem({
  universalIdentifier: 'cbdcacff-dfbd-48c6-a5e2-a600c2f0d31c',
  type: NavigationMenuItemType.VIEW,
  name: 'Checklist templates',
  icon: 'IconListDetails',
  position: 7,
  folderUniversalIdentifier: SETTINGS_FOLDER_UNIVERSAL_IDENTIFIER,
  viewUniversalIdentifier: CHECKLIST_TEMPLATE_SETTINGS_VIEW_UNIVERSAL_IDENTIFIER,
});
