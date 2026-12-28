// The top of the menu (docs/design/phase-1a-ui.md sections 4.1 and 9). Twenty sorts
// these together with its own object links, which start at 0 (Companies, hidden) and 1 (People), so
// ours sit between the two and stay above them. Service comes before Sales because Twenty opens on
// the first view a user may read: Service then lands on My cases, and Sales, who cannot read Cases,
// on My call list.
export const MENU_POSITION = { service: 0.1, sales: 0.2, team: 0.3, myTasks: 0.4, records: 0.5, settings: 0.6 } as const;
