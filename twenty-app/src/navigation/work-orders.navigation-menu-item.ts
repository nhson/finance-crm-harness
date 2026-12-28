import { defineNavigationMenuItem, NavigationMenuItemType } from 'twenty-sdk/define';
import { WORK_ORDERS_VIEW_UNIVERSAL_IDENTIFIER } from '../views/work-orders.view';
import { SERVICE_FOLDER_UNIVERSAL_IDENTIFIER } from './service.navigation-menu-item';

export default defineNavigationMenuItem({
  universalIdentifier: '7ea65996-d28b-4f2a-88a4-20aac560a268',
  type: NavigationMenuItemType.VIEW,
  name: 'Work orders',
  icon: 'IconTool',
  position: 2,
  folderUniversalIdentifier: SERVICE_FOLDER_UNIVERSAL_IDENTIFIER,
  viewUniversalIdentifier: WORK_ORDERS_VIEW_UNIVERSAL_IDENTIFIER,
});
