// Aperçu administrateur : départs et messages FICTIFS, gardés en mémoire. Rien n'est lu ni écrit dans la base.
import type { Departure, Message, NewDeparture, Person, State } from './ensemble';
import { t } from './i18n';

const PREFIX = 'exemple-';
export const isDemo = (id: string) => id.startsWith(PREFIX);
type Item = { d: Departure; people: Person[]; msgs: Message[] };
let items: Item[] | null = null;
let n = 100;

const inMin = (m: number) => new Date(Date.now() + m * 60000).toISOString();
const p = (name: string, state: State = 'going', is_me = false): Person => ({ user_id: `${PREFIX}${name}`, display_name: name, is_me, state });
const msg = (author: string, body: string, ago: number, is_me = false): Message => ({ id: n++, author, body, is_me, created_at: inMin(-ago) });

function seed(): Item[] {
  const base = { lat: null, lng: null, is_creator: false, joined: false, my_state: null } as const;
  return [
    {
      d: { ...base, id: `${PREFIX}1`, mode: 'metro', line: 'RER B', direction: 'Saint-Rémy-lès-Chevreuse', station: 'Châtelet – Les Halles', meeting_point: t('Sur le quai'), depart_at: inMin(12), car: 'tete', note: t('Je porte une veste jaune.'), creator_name: 'Léa', participants: 3 },
      people: [p('Léa', 'there'), p('Inès', 'going'), p('Awa', 'going')],
      msgs: [msg('Léa', t('Je suis en tête de quai, près de l’escalier.'), 4), msg('Inès', t('J’arrive dans 5 min !'), 2)],
    },
    {
      d: { ...base, id: `${PREFIX}2`, mode: 'bus', line: 'Bus 38', direction: 'Porte d’Orléans', station: 'Gare du Nord', meeting_point: t('À l’arrêt'), depart_at: inMin(35), car: null, note: null, creator_name: 'Sarah', participants: 1 },
      people: [p('Sarah')], msgs: [],
    },
    {
      d: { ...base, id: `${PREFIX}3`, mode: 'marche', line: t('À pied'), direction: 'Rue de Bourgogne', station: 'Gare d’Orléans', meeting_point: t('Devant l’entrée'), depart_at: inMin(75), car: null, note: null, creator_name: 'Nadia', participants: 2 },
      people: [p('Nadia'), p('Chloé')], msgs: [msg('Chloé', t('On s’attend devant la grande porte ?'), 10)],
    },
  ];
}
const all = () => (items ??= seed());
const find = (id: string) => all().find((x) => x.d.id === id);

export const demo = {
  list: async () => all().map((x) => ({ ...x.d, participants: x.people.length })).sort((a, b) => a.depart_at.localeCompare(b.depart_at)),
  get: async (id: string) => { const x = find(id); return x ? { ...x.d, participants: x.people.length } : null; },
  people: async (id: string) => (find(id)?.d.joined ? [...find(id)!.people] : []),
  messages: async (id: string) => (find(id)?.d.joined ? [...find(id)!.msgs] : []),
  join: async (id: string) => { const x = find(id); if (x && !x.d.joined) { x.d.joined = true; x.d.my_state = 'going'; x.people.push(p(t('Moi'), 'going', true)); } },
  leave: async (id: string) => { const x = find(id); if (x) { x.d.joined = false; x.d.my_state = null; x.people = x.people.filter((y) => !y.is_me); } },
  cancel: async (id: string) => { items = all().filter((x) => x.d.id !== id); },
  state: async (id: string, s: State) => { const x = find(id); if (x) { x.d.my_state = s; x.people = x.people.map((y) => (y.is_me ? { ...y, state: s } : y)); } },
  send: async (id: string, body: string) => { find(id)?.msgs.push(msg(t('Moi'), body, 0, true)); },
  create: async (g: NewDeparture) => {
    const id = `${PREFIX}${n++}`;
    all().push({
      d: { id, mode: g.mode, line: g.line, direction: g.direction || null, station: g.station, meeting_point: g.meeting_point, lat: g.lat, lng: g.lng, depart_at: g.depart_at.toISOString(), car: g.car, note: g.note || null, creator_name: t('Moi'), is_creator: true, joined: true, my_state: 'going', participants: 1 },
      people: [p(t('Moi'), 'going', true)], msgs: [],
    });
    return id;
  },
};
