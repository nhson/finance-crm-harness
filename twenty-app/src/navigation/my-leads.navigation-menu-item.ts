import { defineNavigationMenuItem, NavigationMenuItemType } from 'twenty-sdk/define';
import { MY_LEADS_VIEW_UNIVERSAL_IDENTIFIER } from '../views/my-leads.view';
import { SALES_FOLDER_UNIVERSAL_IDENTIFIER } from './sales.navigation-menu-item';

// Shows "My leads" in the sidebar (spike S2).
export default defineNavigationMenuItem({
  universalIdentifier: '36c66903-b302-455b-9fb8-7adfd7dcd7cc',
  type: NavigationMenuItemType.VIEW,
  name: 'My leads',
  icon: 'IconUserCheck',
  position: 3,
  folderUniversalIdentifier: SALES_FOLDER_UNIVERSAL_IDENTIFIER,
  viewUniversalIdentifier: MY_LEADS_VIEW_UNIVERSAL_IDENTIFIER,
});
