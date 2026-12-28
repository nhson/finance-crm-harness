import { defineNavigationMenuItem, NavigationMenuItemType } from 'twenty-sdk/define';
import { WORKING_CALENDAR_SETTINGS_VIEW_UNIVERSAL_IDENTIFIER } from '../views/working-calendar-settings.view';
import { SETTINGS_FOLDER_UNIVERSAL_IDENTIFIER } from './settings.navigation-menu-item';

export default defineNavigationMenuItem({
  universalIdentifier: 'b028df03-ec96-4f44-9c4b-829d6ab7defa',
  type: NavigationMenuItemType.VIEW,
  name: 'Working calendar',
  icon: 'IconCalendarTime',
  position: 5,
  folderUniversalIdentifier: SETTINGS_FOLDER_UNIVERSAL_IDENTIFIER,
  viewUniversalIdentifier: WORKING_CALENDAR_SETTINGS_VIEW_UNIVERSAL_IDENTIFIER,
});
