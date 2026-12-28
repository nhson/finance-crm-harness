import { defineNavigationMenuItem, NavigationMenuItemType } from 'twenty-sdk/define';
import { LEADS_PAST_FIRST_CONTACT_VIEW_UNIVERSAL_IDENTIFIER } from '../views/leads-past-first-contact.view';
import { TEAM_FOLDER_UNIVERSAL_IDENTIFIER } from './team-folder.navigation-menu-item';

// Shows "Leads past first contact" in the sidebar (spike S2).
export default defineNavigationMenuItem({
  universalIdentifier: '17e501b1-7140-446d-b189-f13772754cfd',
  type: NavigationMenuItemType.VIEW,
  name: 'Leads past first contact',
  icon: 'IconClockExclamation',
  position: 0,
  folderUniversalIdentifier: TEAM_FOLDER_UNIVERSAL_IDENTIFIER,
  viewUniversalIdentifier: LEADS_PAST_FIRST_CONTACT_VIEW_UNIVERSAL_IDENTIFIER,
});
