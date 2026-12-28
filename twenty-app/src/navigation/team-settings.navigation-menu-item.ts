import { defineNavigationMenuItem, NavigationMenuItemType } from 'twenty-sdk/define';
import { TEAM_SETTINGS_VIEW_UNIVERSAL_IDENTIFIER } from '../views/team-settings.view';
import { SETTINGS_FOLDER_UNIVERSAL_IDENTIFIER } from './settings.navigation-menu-item';

export default defineNavigationMenuItem({
  universalIdentifier: 'ccd5342c-e21e-4e55-9ee1-c2834585370a',
  type: NavigationMenuItemType.VIEW,
  name: 'Teams',
  icon: 'IconUsers',
  position: 0,
  folderUniversalIdentifier: SETTINGS_FOLDER_UNIVERSAL_IDENTIFIER,
  viewUniversalIdentifier: TEAM_SETTINGS_VIEW_UNIVERSAL_IDENTIFIER,
});
