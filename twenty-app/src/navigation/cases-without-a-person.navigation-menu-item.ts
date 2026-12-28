import { defineNavigationMenuItem, NavigationMenuItemType } from 'twenty-sdk/define';
import { CASES_WITHOUT_A_PERSON_VIEW_UNIVERSAL_IDENTIFIER } from '../views/cases-without-a-person.view';
import { RECORDS_FOLDER_UNIVERSAL_IDENTIFIER } from './records.navigation-menu-item';

// Shows "Cases without a Person" in the sidebar (spike S2).
export default defineNavigationMenuItem({
  universalIdentifier: '60dc5da5-3b99-4b7f-8305-2e6785672b2e',
  type: NavigationMenuItemType.VIEW,
  name: 'Cases without a Person',
  icon: 'IconUserOff',
  position: 1,
  folderUniversalIdentifier: RECORDS_FOLDER_UNIVERSAL_IDENTIFIER,
  viewUniversalIdentifier: CASES_WITHOUT_A_PERSON_VIEW_UNIVERSAL_IDENTIFIER,
});
