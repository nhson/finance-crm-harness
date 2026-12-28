// Vietnamese phone numbers (spec 5.2). Mobiles are 0 + 9 digits starting 3, 5, 7, 8 or 9;
// landlines are 0 + 2 + a 2-digit area code + 7 digits. Spaces, dots, dashes and brackets are
// ignored, and +84 or 84 stands for the leading 0.
const MOBILE = /^0[35789]\d{8}$/;
const LANDLINE = /^02\d{9}$/;

/** The number in E.164 form (`+84…`), or undefined if it is not a valid Vietnamese number. */
export function normalisePhone(input: string): string | undefined {
  const compact = input.replace(/[\s.\-()]/g, '');
  const international = /^\+?84(\d+)$/.exec(compact);
  if (international && international[1]!.startsWith('0')) return undefined;
  const national = international ? `0${international[1]}` : compact;
  if (!MOBILE.test(national) && !LANDLINE.test(national)) return undefined;
  return `+84${national.slice(1)}`;
}
