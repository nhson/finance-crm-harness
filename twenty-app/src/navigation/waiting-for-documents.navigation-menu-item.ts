import { defineNavigationMenuItem, NavigationMenuItemType } from 'twenty-sdk/define';
import { WAITING_FOR_DOCUMENTS_VIEW_UNIVERSAL_IDENTIFIER } from '../views/waiting-for-documents.view';
import { TEAM_FOLDER_UNIVERSAL_IDENTIFIER } from './team-folder.navigation-menu-item';

// Shows "Waiting for documents" in the sidebar.
export default defineNavigationMenuItem({
  universalIdentifier: '262d273f-ca21-499a-9af2-355d6fe359ce',
  type: NavigationMenuItemType.VIEW,
  name: 'Waiting for documents',
  icon: 'IconFileTime',
  position: 8,
  folderUniversalIdentifier: TEAM_FOLDER_UNIVERSAL_IDENTIFIER,
  viewUniversalIdentifier: WAITING_FOR_DOCUMENTS_VIEW_UNIVERSAL_IDENTIFIER,
});
