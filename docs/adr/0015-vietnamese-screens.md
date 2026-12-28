# Staff screens are in Vietnamese; values and Tasks have one wording for everyone

Staff work in Vietnamese (CM-07). Twenty v2.65 translates two things per user: its own screens, and an App's labels (menu, views, objects, fields, tabs, the Move stage form), from `twenty-app/locales/`. It cannot translate select options (stages, outcomes, case types), and the Tasks and Notes our workflows write are stored text. Those have one wording, and it is Vietnamese.

A new user starts in Vietnamese with day-first dates, a 24-hour clock and `1.000.000` numbers, and may switch in Settings, Experience.

## Considered Options

- **Options and Tasks in English, the rest translated.** Rejected: staff would read half of each screen in English.
- **Options in both languages ("Mới / New").** Rejected: tags and board columns are too narrow.
- **Vietnamese labels in the source, no catalog.** Rejected: an English reader would have no way back, and the source and the specs would no longer use the same words.

## Consequences

- An English reader sees English menus and fields with Vietnamese stages, outcomes, types and Tasks.
- Stored values (`NEW`, `CALL_BACK`) and the facade's contract do not change. Text the facade writes for staff (an Opportunity's name, a review note) is Vietnamese; its error messages, read by other systems, stay in English.
- Twenty derives an option's id from its label unless one is given, so every option we reword has a fixed id (`twenty-app/src/objects/option-ids.ts`).
- Records made before the change keep their text, and so do settings the managers own (Teams, policies, checklist documents).
- A few of Twenty's own translations are weak (for example "Điểm liên hệ" for Point of Contact). We do not patch them.
