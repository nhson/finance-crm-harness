import { defineNavigationMenuItem, NavigationMenuItemType } from 'twenty-sdk/define';
import { PIPELINE_LIST_VIEW_UNIVERSAL_IDENTIFIER } from '../views/pipeline-list.view';
import { SALES_FOLDER_UNIVERSAL_IDENTIFIER } from './sales.navigation-menu-item';

// Shows "Pipeline list" in the Sales folder (spec 6).
export default defineNavigationMenuItem({
  universalIdentifier: '65eb5658-8e2b-405e-91f0-dec8c9e8c316',
  type: NavigationMenuItemType.VIEW,
  name: 'Pipeline list',
  icon: 'IconList',
  position: 4,
  folderUniversalIdentifier: SALES_FOLDER_UNIVERSAL_IDENTIFIER,
  viewUniversalIdentifier: PIPELINE_LIST_VIEW_UNIVERSAL_IDENTIFIER,
});
