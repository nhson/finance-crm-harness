import { defineNavigationMenuItem, NavigationMenuItemType } from 'twenty-sdk/define';
import { MENU_POSITION } from './menu-position';

export const TEAM_FOLDER_UNIVERSAL_IDENTIFIER = 'acf96cb9-5b55-423a-8d1d-2df3868435b8';

// What a Manager watches: what is late, unowned or incomplete, and each product's pipeline. Design 4.1.
export default defineNavigationMenuItem({
  universalIdentifier: TEAM_FOLDER_UNIVERSAL_IDENTIFIER,
  type: NavigationMenuItemType.FOLDER,
  name: 'Team',
  icon: 'IconUsersGroup',
  position: MENU_POSITION.team,
});
