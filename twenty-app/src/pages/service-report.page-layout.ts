import { definePageLayout, PageLayoutType } from 'twenty-sdk/define';
import { SERVICE_REPORT_FRONT_COMPONENT_UNIVERSAL_IDENTIFIER } from './service-report.front-component';

export const SERVICE_REPORT_PAGE_UNIVERSAL_IDENTIFIER = '8a44617c-4c7c-4b3d-bd2a-f5b0260e854c';

// The Service report (Phase 1b spec 5.8): a page of its own, holding one front component.
export default definePageLayout({
  universalIdentifier: SERVICE_REPORT_PAGE_UNIVERSAL_IDENTIFIER,
  name: 'Service report',
  type: PageLayoutType.STANDALONE_PAGE,
  tabs: [
    {
      universalIdentifier: 'e749fcce-5e1e-4063-849d-9851be514f8f',
      title: 'Service report',
      position: 0,
      layoutMode: 'CANVAS',
      widgets: [
        {
          universalIdentifier: '852979ec-25c3-4828-8360-2818b97957cb',
          title: 'Service report',
          type: 'FRONT_COMPONENT',
          position: { layoutMode: 'CANVAS' },
          configuration: { configurationType: 'FRONT_COMPONENT', frontComponentUniversalIdentifier: SERVICE_REPORT_FRONT_COMPONENT_UNIVERSAL_IDENTIFIER },
        },
      ],
    },
  ],
} as any);
