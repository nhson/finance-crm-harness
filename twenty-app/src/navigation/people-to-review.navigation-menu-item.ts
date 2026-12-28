import { defineNavigationMenuItem, NavigationMenuItemType } from 'twenty-sdk/define';
import { PEOPLE_TO_REVIEW_VIEW_UNIVERSAL_IDENTIFIER } from '../views/people-to-review.view';
import { RECORDS_FOLDER_UNIVERSAL_IDENTIFIER } from './records.navigation-menu-item';

// Shows "People to review" in the sidebar: an App's view needs a menu item to appear (spike S2).
export default defineNavigationMenuItem({
  universalIdentifier: '4f727529-b7d6-45b0-a703-e5fefa897a45',
  type: NavigationMenuItemType.VIEW,
  name: 'People to review',
  icon: 'IconUserExclamation',
  position: 0,
  folderUniversalIdentifier: RECORDS_FOLDER_UNIVERSAL_IDENTIFIER,
  viewUniversalIdentifier: PEOPLE_TO_REVIEW_VIEW_UNIVERSAL_IDENTIFIER,
});
