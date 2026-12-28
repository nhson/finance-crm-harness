import { defineNavigationMenuItem, NavigationMenuItemType } from 'twenty-sdk/define';
import { DEADLINE_POLICY_SETTINGS_VIEW_UNIVERSAL_IDENTIFIER } from '../views/deadline-policy-settings.view';
import { SETTINGS_FOLDER_UNIVERSAL_IDENTIFIER } from './settings.navigation-menu-item';

export default defineNavigationMenuItem({
  universalIdentifier: '1ea70dec-6497-490e-9e3b-c6ce49ec38e0',
  type: NavigationMenuItemType.VIEW,
  name: 'Deadline policies',
  icon: 'IconHourglass',
  position: 4,
  folderUniversalIdentifier: SETTINGS_FOLDER_UNIVERSAL_IDENTIFIER,
  viewUniversalIdentifier: DEADLINE_POLICY_SETTINGS_VIEW_UNIVERSAL_IDENTIFIER,
});
