import { defineNavigationMenuItem, NavigationMenuItemType } from 'twenty-sdk/define';
import { SALES_REPORT_PAGE_UNIVERSAL_IDENTIFIER } from '../pages/sales-report.page-layout';
import { TEAM_FOLDER_UNIVERSAL_IDENTIFIER } from './team-folder.navigation-menu-item';

// Opens the Sales report. Twenty cannot hide a page from a role, so the page says who may use it.
export default defineNavigationMenuItem({
  universalIdentifier: '8347e054-2a8a-482d-b1ae-8015c76239cf',
  type: NavigationMenuItemType.PAGE_LAYOUT,
  name: 'Sales report',
  icon: 'IconChartBar',
  position: 9,
  folderUniversalIdentifier: TEAM_FOLDER_UNIVERSAL_IDENTIFIER,
  pageLayoutUniversalIdentifier: SALES_REPORT_PAGE_UNIVERSAL_IDENTIFIER,
} as any);
