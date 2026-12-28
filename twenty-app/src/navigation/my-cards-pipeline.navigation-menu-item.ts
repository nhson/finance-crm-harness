import { defineNavigationMenuItem, NavigationMenuItemType } from 'twenty-sdk/define';
import { MY_CARDS_PIPELINE_VIEW_UNIVERSAL_IDENTIFIER } from '../views/my-cards-pipeline.view';
import { SALES_FOLDER_UNIVERSAL_IDENTIFIER } from './sales.navigation-menu-item';

// Shows "My pipeline: Cards" in the Sales folder (spec 6).
export default defineNavigationMenuItem({
  universalIdentifier: '12c5ad93-e398-4c58-8f06-cf9ff6d0b8e9',
  type: NavigationMenuItemType.VIEW,
  name: 'My pipeline: Cards',
  icon: 'IconLayoutKanban',
  position: 2,
  folderUniversalIdentifier: SALES_FOLDER_UNIVERSAL_IDENTIFIER,
  viewUniversalIdentifier: MY_CARDS_PIPELINE_VIEW_UNIVERSAL_IDENTIFIER,
});
