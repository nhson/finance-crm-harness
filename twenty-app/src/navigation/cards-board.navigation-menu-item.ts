import { defineNavigationMenuItem, NavigationMenuItemType } from 'twenty-sdk/define';
import { CARDS_BOARD_VIEW_UNIVERSAL_IDENTIFIER } from '../views/cards-board.view';
import { TEAM_FOLDER_UNIVERSAL_IDENTIFIER } from './team-folder.navigation-menu-item';

// Shows "Team pipeline: Cards" in the sidebar (spike S2).
export default defineNavigationMenuItem({
  universalIdentifier: '3429aa8f-9722-425a-905a-6b837f4d251f',
  type: NavigationMenuItemType.VIEW,
  name: 'Team pipeline: Cards',
  icon: 'IconLayoutKanban',
  position: 3,
  folderUniversalIdentifier: TEAM_FOLDER_UNIVERSAL_IDENTIFIER,
  viewUniversalIdentifier: CARDS_BOARD_VIEW_UNIVERSAL_IDENTIFIER,
});
