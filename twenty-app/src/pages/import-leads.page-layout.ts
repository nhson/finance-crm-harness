import { definePageLayout, PageLayoutType } from 'twenty-sdk/define';
import { IMPORT_LEADS_FRONT_COMPONENT_UNIVERSAL_IDENTIFIER } from './import-leads.front-component';

export const IMPORT_LEADS_PAGE_UNIVERSAL_IDENTIFIER = '347964ca-44f7-4e01-bc76-03acf15bd544';

// The Import leads page (Phase 1b spec 5.3): a page of its own, holding one front component.
export default definePageLayout({
  universalIdentifier: IMPORT_LEADS_PAGE_UNIVERSAL_IDENTIFIER,
  name: 'Import leads',
  type: PageLayoutType.STANDALONE_PAGE,
  tabs: [
    {
      universalIdentifier: '07355db7-2211-4157-b00a-ddd93845af3c',
      title: 'Import leads',
      position: 0,
      layoutMode: 'CANVAS',
      widgets: [
        {
          universalIdentifier: 'a49ac67f-7367-43bb-ab6e-4b8a29d05f51',
          title: 'Import leads',
          type: 'FRONT_COMPONENT',
          position: { layoutMode: 'CANVAS' },
          configuration: { configurationType: 'FRONT_COMPONENT', frontComponentUniversalIdentifier: IMPORT_LEADS_FRONT_COMPONENT_UNIVERSAL_IDENTIFIER },
        },
      ],
    },
  ],
} as any);
