import { defineNavigationMenuItem, NavigationMenuItemType } from 'twenty-sdk/define';
import { IMPORT_LEADS_PAGE_UNIVERSAL_IDENTIFIER } from '../pages/import-leads.page-layout';
import { TEAM_FOLDER_UNIVERSAL_IDENTIFIER } from './team-folder.navigation-menu-item';

// Opens the Import leads page. Twenty cannot hide a page from a role, so the page says who may use it.
export default defineNavigationMenuItem({
  universalIdentifier: 'd22c2ce9-7c27-4027-b65c-969d34669f55',
  type: NavigationMenuItemType.PAGE_LAYOUT,
  name: 'Import leads',
  icon: 'IconFileImport',
  position: 7,
  folderUniversalIdentifier: TEAM_FOLDER_UNIVERSAL_IDENTIFIER,
  pageLayoutUniversalIdentifier: IMPORT_LEADS_PAGE_UNIVERSAL_IDENTIFIER,
} as any);
