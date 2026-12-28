import { defineNavigationMenuItem, NavigationMenuItemType } from 'twenty-sdk/define';
import { ROUTING_RULE_SETTINGS_VIEW_UNIVERSAL_IDENTIFIER } from '../views/routing-rule-settings.view';
import { SETTINGS_FOLDER_UNIVERSAL_IDENTIFIER } from './settings.navigation-menu-item';

export default defineNavigationMenuItem({
  universalIdentifier: '55ff7e3d-a12b-4b52-92eb-03dda7640058',
  type: NavigationMenuItemType.VIEW,
  name: 'Routing rules',
  icon: 'IconRoute',
  position: 2,
  folderUniversalIdentifier: SETTINGS_FOLDER_UNIVERSAL_IDENTIFIER,
  viewUniversalIdentifier: ROUTING_RULE_SETTINGS_VIEW_UNIVERSAL_IDENTIFIER,
});
