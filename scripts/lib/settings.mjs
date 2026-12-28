// Creates the placeholder settings (lib/placeholder-settings.mjs) in a workspace where a settings
// object has no records yet. An object a manager has filled is left alone, so `make apply` never
// overwrites a real value; deleting every record of an object brings its placeholders back. Teams go
// by kind: a kind no Team has gets its placeholder Teams, so a workspace set up before a kind existed
// gets them too.
import { PLACEHOLDER_SETTINGS } from './placeholder-settings.mjs';
import { records } from './twenty.mjs';

const capital = (s) => s[0].toUpperCase() + s.slice(1);
const plural = (object) => (/[^aeiou]y$/.test(object) ? `${object.slice(0, -1)}ies` : `${object}s`);

/** The placeholders still to create, given what the workspace has. */
export function missingRecords(object, rows, existing) {
  if (object !== 'team') return existing.length ? [] : rows;
  const kinds = new Set(existing.map((t) => t.kind));
  return rows.filter((row) => !kinds.has(row.kind));
}

/** A placeholder ready to create: each Team it names, under `team` or a key ending in `Team`, becomes that Team's id. */
export function withTeamIds(object, row, teamIds) {
  return Object.fromEntries(
    Object.entries(row).map(([key, value]) => {
      if (key !== 'team' && !key.endsWith('Team')) return [key, value];
      if (!teamIds.has(value)) throw new Error(`Placeholder ${object} "${row.name}" names Team "${value}", which does not exist`);
      return [`${key}Id`, teamIds.get(value)];
    }),
  );
}

export async function ensurePlaceholderSettings(adminKey) {
  const teamIds = new Map();
  const created = [];
  for (const { object, records: rows } of PLACEHOLDER_SETTINGS) {
    const many = plural(object);
    const existing = await records(`read ${many}`, `{ ${many}(first: 200) { totalCount edges { node { id name ${object === 'team' ? 'kind' : ''} } } } }`, {}, adminKey);
    if (object === 'team') for (const { node } of existing[many].edges) teamIds.set(node.name, node.id);
    const wanted = missingRecords(object, rows, existing[many].edges.map((e) => e.node));
    if (!wanted.length) continue;

    const data = wanted.map((row) => withTeamIds(object, row, teamIds));
    const answer = await records(
      `create ${many}`,
      `mutation($data:[${capital(object)}CreateInput!]!){ create${capital(many)}(data:$data){ id name } }`,
      { data },
      adminKey,
    );
    if (object === 'team') for (const { id, name } of answer[`create${capital(many)}`]) teamIds.set(name, id);
    created.push(`${data.length} ${many}`);
  }
  return created.length ? `Placeholder settings created: ${created.join(', ')}.` : 'Settings already present.';
}
