import { defineNavigationMenuItem, NavigationMenuItemType } from 'twenty-sdk/define';
import { SERVICE_REPORT_PAGE_UNIVERSAL_IDENTIFIER } from '../pages/service-report.page-layout';
import { TEAM_FOLDER_UNIVERSAL_IDENTIFIER } from './team-folder.navigation-menu-item';

// Opens the Service report. Twenty cannot hide a page from a role, so the page says who may use it.
export default defineNavigationMenuItem({
  universalIdentifier: '5a8e9589-0112-48fd-9f5d-cbb755afc4c7',
  type: NavigationMenuItemType.PAGE_LAYOUT,
  name: 'Service report',
  icon: 'IconChartDots',
  position: 10,
  folderUniversalIdentifier: TEAM_FOLDER_UNIVERSAL_IDENTIFIER,
  pageLayoutUniversalIdentifier: SERVICE_REPORT_PAGE_UNIVERSAL_IDENTIFIER,
} as any);
