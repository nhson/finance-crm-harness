import { defineNavigationMenuItem, NavigationMenuItemType } from 'twenty-sdk/define';
import { MENU_POSITION } from './menu-position';
import { MY_TASKS_VIEW_UNIVERSAL_IDENTIFIER } from '../views/my-tasks.view';

// Shows "My tasks" in the sidebar (spike S2).
export default defineNavigationMenuItem({
  universalIdentifier: '1612b9fe-0afb-45a9-b152-a9b721737ee3',
  type: NavigationMenuItemType.VIEW,
  name: 'My tasks',
  icon: 'IconCheckbox',
  position: MENU_POSITION.myTasks,
  viewUniversalIdentifier: MY_TASKS_VIEW_UNIVERSAL_IDENTIFIER,
});
