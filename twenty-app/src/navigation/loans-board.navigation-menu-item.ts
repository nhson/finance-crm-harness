import { defineNavigationMenuItem, NavigationMenuItemType } from 'twenty-sdk/define';
import { LOANS_BOARD_VIEW_UNIVERSAL_IDENTIFIER } from '../views/loans-board.view';
import { TEAM_FOLDER_UNIVERSAL_IDENTIFIER } from './team-folder.navigation-menu-item';

// Shows "Team pipeline: Loans" in the sidebar (spike S2).
export default defineNavigationMenuItem({
  universalIdentifier: '57932096-9905-4fe6-9cab-5f438dbd6ba7',
  type: NavigationMenuItemType.VIEW,
  name: 'Team pipeline: Loans',
  icon: 'IconLayoutKanban',
  position: 2,
  folderUniversalIdentifier: TEAM_FOLDER_UNIVERSAL_IDENTIFIER,
  viewUniversalIdentifier: LOANS_BOARD_VIEW_UNIVERSAL_IDENTIFIER,
});
