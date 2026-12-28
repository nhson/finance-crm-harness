import { defineNavigationMenuItem, NavigationMenuItemType } from 'twenty-sdk/define';
import { CASE_ROUTING_SETTINGS_VIEW_UNIVERSAL_IDENTIFIER } from '../views/case-routing-settings.view';
import { SETTINGS_FOLDER_UNIVERSAL_IDENTIFIER } from './settings.navigation-menu-item';

export default defineNavigationMenuItem({
  universalIdentifier: 'ceb50bf1-162f-4838-b88e-5d410e998269',
  type: NavigationMenuItemType.VIEW,
  name: 'Case routing',
  icon: 'IconRoute2',
  position: 3,
  folderUniversalIdentifier: SETTINGS_FOLDER_UNIVERSAL_IDENTIFIER,
  viewUniversalIdentifier: CASE_ROUTING_SETTINGS_VIEW_UNIVERSAL_IDENTIFIER,
});
