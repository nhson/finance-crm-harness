// What the App's side-panel forms share: plain styles, and an id for each opened form, so pressing
// save twice is one request.
export const row = { display: 'flex', flexDirection: 'column' as const, gap: '4px', marginBottom: '12px' };
export const control = { padding: '6px 8px', fontSize: '14px', borderRadius: '4px', border: '1px solid #d6d6d6' };
export const panel = { padding: '16px', fontSize: '14px' };
export const problem = { color: '#d6293e', marginBottom: '12px' };

// Not crypto.randomUUID: it is missing where the page is not served over HTTPS.
export const newRequestId = () => [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
