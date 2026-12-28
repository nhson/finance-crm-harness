import { defineNavigationMenuItem, NavigationMenuItemType } from 'twenty-sdk/define';
import { OVERDUE_CASES_VIEW_UNIVERSAL_IDENTIFIER } from '../views/overdue-cases.view';
import { TEAM_FOLDER_UNIVERSAL_IDENTIFIER } from './team-folder.navigation-menu-item';

// Shows "Overdue cases" in the Team folder (spec 5.7).
export default defineNavigationMenuItem({
  universalIdentifier: 'ed47442b-ea86-4192-a045-e69014df47e6',
  type: NavigationMenuItemType.VIEW,
  name: 'Overdue cases',
  icon: 'IconAlarm',
  position: 1,
  folderUniversalIdentifier: TEAM_FOLDER_UNIVERSAL_IDENTIFIER,
  viewUniversalIdentifier: OVERDUE_CASES_VIEW_UNIVERSAL_IDENTIFIER,
});
