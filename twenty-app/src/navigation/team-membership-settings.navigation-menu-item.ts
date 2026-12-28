import { defineNavigationMenuItem, NavigationMenuItemType } from 'twenty-sdk/define';
import { TEAM_MEMBERSHIP_SETTINGS_VIEW_UNIVERSAL_IDENTIFIER } from '../views/team-membership-settings.view';
import { SETTINGS_FOLDER_UNIVERSAL_IDENTIFIER } from './settings.navigation-menu-item';

export default defineNavigationMenuItem({
  universalIdentifier: '691bc651-dfad-4586-99bf-02350d2024f7',
  type: NavigationMenuItemType.VIEW,
  name: 'Team memberships',
  icon: 'IconUserPlus',
  position: 1,
  folderUniversalIdentifier: SETTINGS_FOLDER_UNIVERSAL_IDENTIFIER,
  viewUniversalIdentifier: TEAM_MEMBERSHIP_SETTINGS_VIEW_UNIVERSAL_IDENTIFIER,
});
