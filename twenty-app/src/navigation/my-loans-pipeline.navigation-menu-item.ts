import { defineNavigationMenuItem, NavigationMenuItemType } from 'twenty-sdk/define';
import { MY_LOANS_PIPELINE_VIEW_UNIVERSAL_IDENTIFIER } from '../views/my-loans-pipeline.view';
import { SALES_FOLDER_UNIVERSAL_IDENTIFIER } from './sales.navigation-menu-item';

// Shows "My pipeline: Loans" in the Sales folder (spec 6).
export default defineNavigationMenuItem({
  universalIdentifier: '06a0f3d9-0abc-400a-8601-ea2fe93bd090',
  type: NavigationMenuItemType.VIEW,
  name: 'My pipeline: Loans',
  icon: 'IconLayoutKanban',
  position: 1,
  folderUniversalIdentifier: SALES_FOLDER_UNIVERSAL_IDENTIFIER,
  viewUniversalIdentifier: MY_LOANS_PIPELINE_VIEW_UNIVERSAL_IDENTIFIER,
});
