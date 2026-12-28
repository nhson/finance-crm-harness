import { definePageLayout, PageLayoutType } from 'twenty-sdk/define';
import { SALES_REPORT_FRONT_COMPONENT_UNIVERSAL_IDENTIFIER } from './sales-report.front-component';

export const SALES_REPORT_PAGE_UNIVERSAL_IDENTIFIER = 'c4df89be-a362-4dd0-acea-38b48efd36cf';

// The Sales report (Phase 1b spec 5.8): a page of its own, holding one front component.
export default definePageLayout({
  universalIdentifier: SALES_REPORT_PAGE_UNIVERSAL_IDENTIFIER,
  name: 'Sales report',
  type: PageLayoutType.STANDALONE_PAGE,
  tabs: [
    {
      universalIdentifier: 'ac50ae66-0e7a-4830-8aa6-f8f0f58f5488',
      title: 'Sales report',
      position: 0,
      layoutMode: 'CANVAS',
      widgets: [
        {
          universalIdentifier: 'e66190be-c44b-4b7c-894e-8958563d77e6',
          title: 'Sales report',
          type: 'FRONT_COMPONENT',
          position: { layoutMode: 'CANVAS' },
          configuration: { configurationType: 'FRONT_COMPONENT', frontComponentUniversalIdentifier: SALES_REPORT_FRONT_COMPONENT_UNIVERSAL_IDENTIFIER },
        },
      ],
    },
  ],
} as any);
