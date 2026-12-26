// « Raconter avec mes mots » : comprend un texte libre sur le téléphone, sans rien envoyer.
// Ce sont des règles, pas une IA : elles proposent, la personne vérifie toujours avant de publier.
import { distanceM, LatLng } from './geo';
import { KEYS, LINES, plain, Station, STATIONS } from './stations';

export type Understood = {
  urgent: boolean;
  cats: string[]; // du plus probable au moins probable, trois au plus
  station: Station | null;
  line: string;
  spot: string;
  detail: string; // texte nettoyé des informations privées
  removed: boolean; // quelque chose de privé a été retiré
  looks: boolean; // le texte parle de l'origine ou de l'apparence
  past: boolean; // les faits ne sont pas d'aujourd'hui
};

// Texte sans accent ni ponctuation. Chaque règle : type, motif, poids.
const RULES: [string, RegExp, number][] = [
  ['pickpocket', /\bpick ?pockets?|\btire laine/, 5],
  ['pickpocket', /\b(vol\w*|pris|pique|tire|chourr?\w*|taxe|faucher?|rackett?\w*|depouill\w*|stole|stolen)\b.{0,30}\b(telephones?|portables?|phone|iphone|portefeuilles?|porte monnaie|wallet|cartes?|sac|sacoche|argent|billets?)\b/, 4],
  ['pickpocket', /\b(main|mains|fouill\w+)\b.{0,20}\b(sacs?|poches?|sacoches?)\b|\bbag\w* open|\bvoleurs?\b|\bvoleuses?\b/, 4],
  ['arrache', /\barrach\w*|\bsnatch\w*/, 6],
  ['arnaque', /\barnaqu\w*|\bescro\w*|\bscam\w*|\bbonneteau\b|\b(faux|fausses?) (agents?|controleu\w+|policiers?|sondages?|petitions?|billets?|tickets?|associations?|quetes?)|\bpetitions?\b|\bfake (officer|agent|ticket|petition)s?/, 6],
  ['suivi', /\b(me|nous|la|le|les) (suit|suivent|suivait|suivaient|poursui\w+)\b|\b(suit|suivent) (un|une|la|le|les|l|des|cette|ce|quelqu)\b|\b(suivie?s?|suivre)\b|\bfollow(s|ed|ing)?\b/, 5],
  ['frotteur', /\bfrott\w*|\battouch\w*|\bpelot\w*|\bgrop\w*|\bse colle\w*|\bmains? aux (fesses|cul)|\b(touch\w*|caress\w*|palp\w*)\b.{0,25}\b(fesses?|seins?|cuisses?|cul|entrejambe|corps)\b/, 7],
  ['exhibition', /\bexhib\w*|\bmasturb\w*|\bse (branl\w*|touche)\b|\b(sexe|penis|bite|zizi)\b.{0,15}\b(air|sorti|dehors|montr\w*)|\b(montr\w*|sort\w*)\b.{0,12}\b(sexe|penis|bite|zizi)\b|\bexpos\w+ himself/, 7],
  ['insultes', /\binsult\w*|\binjuri\w*|\bmenac\w*|\bthreat\w*|\bcri\w* (sur|dessus)|\bhurl\w* (sur|dessus)|\btrait\w+ de\b/, 5],
  ['bagarre', /\bbagarr\w*|\bbast?on\b|\brixe\b|\bse (battent|battaient|tapent|tapaient|frappent|frappaient|bastonn\w+)|\bfight\w*/, 6],
  ['agression', /\bagress\w*|\bfrapp\w*|\btabass\w*|\bpoignard\w*|\betrangl\w*|\bgifl\w*|\bcoups?\b|\bcogn\w*|\bviole?e?\b|\bviolente?s?\b|\bassault\w*|\battack\w*|\bcouteaux?\b|\bknife\b|\bpistolets?\b|\bgun\b|\bmachettes?\b/, 5],
  ['agression', /\bcouteaux?\b|\bknife\b|\bpistolets?\b|\bgun\b|\bmachettes?\b|\barmee?s?\b/, 3],
  ['harcelement', /\bharcel\w*|\bharass\w*|\bdragu\w*|\blourds?\b|\binsist\w*|\bsiffl\w*|\blach\w* pas\b|\bimportun\w*|\bemmerd\w*|\bembet\w*/, 5],
  ['eclairage', /\b(mal|pas|peu|plus) eclaire\w*|\beclairage\b|\blampadaires?\b|\blumieres?\b.{0,15}\b(panne|etein\w+|marche)|\b(plus|pas) de lumieres?\b|\bdans le noir\b|\btres sombre|\btrop sombre|\bpoorly lit|\bno lights?\b/, 5],
  ['accident', /\baccidents?\b|\bmalaise\b|\brenvers\w+|\bcollision\b|\btombee? (sur|dans) (les |la )?(voies?|rails?|escaliers?)|\bevanoui\w*|\binconscient\w*|\bcollapsed\b/, 6],
  ['suspect', /\bsuspecte?s?\b|\blouches?\b|\bbizarres?\b|\brod\w+ autour|\b(colis|sac|bagage|valise) abandonne\w*|\bsuspicious\b|\bweird\b/, 3],
  ['insecurite', /\bpas (tres )?rassur\w*|\bglauques?\b|\binsecur\w*|\bpas en securite\b|\bfait peur\b|\bflipp\w*|\bunsafe\b|\bscary\b/, 3],
  ['vol', /\bvol(e|er|es|ee|ees|ent)?\b|\bstole\w*|\btheft\b/, 2],
];
// À gravité égale, le plus grave passe devant.
const ORDER = ['agression', 'frotteur', 'exhibition', 'arrache', 'bagarre', 'accident', 'suivi', 'insultes', 'harcelement', 'pickpocket', 'arnaque', 'vol', 'eclairage', 'suspect', 'insecurite'];

// Dans le doute, on propose l'appel.
const URGENT = /\b(maintenant|en ce moment|a l instant|en train de|tout de suite|la la)\b|\b(au secours|a l aide|aidez|aide moi|sauvez|help|sos|right now|happening)\b|\b(me|nous) (suit|suivent)\b|\bfollowing me\b|\bj ai (tres |trop )?peur\b|\bi m scared\b|\b(couteaux?|pistolets?|armes?|armee?s?|machettes?|knife|gun|weapon)\b|\b(saign\w*|sang|blesse\w*|inconscient\w*|evanoui\w*|ne respire\w*|bleeding|unconscious)\b|\bviol(e|ee|er|ent)?\b|\brape\w*|\b(enferme\w*|bloque\w*|coince\w*) (avec|par)\b|\b(se battent|se tapent|la frappe|le frappe|me frappe|les frappe|l agresse|m agresse)\b/;
const NOT_URGENT = /\b(hier|avant hier|la semaine derniere|le mois dernier|yesterday|last (week|month|night))\b/;
const LOOKS = /\b(arabes?|maghrebin\w*|africain\w*|asiatiques?|chinois\w*|roms?|roumain\w*|gitans?|gitanes?|tziganes?|juifs?|juives?|musulman\w*|voilee?s?|blacks?|renois?|rebeus?|noirs|blancs|gypsy|gypsies|muslims?|jews?|etrangers?|immigre\w*|migrants?)\b|\b(un|une|homme|hommes|femme|femmes|type|types|mec|mecs|gars|jeune|jeunes|man|men|guys?) (de couleur|noire?s?|blanche?s?|black|white|typee?s?)\b/;

const SPOTS: [string, RegExp][] = [
  ['quai', /\bquais?\b|\bplatform\b/],
  ['couloir', /\bcouloirs?\b|\bcorrespondance\b|\bescaliers?\b|\bescalators?\b|\bcorridor\b|\bstairs\b/],
  ['à bord', /\b(dans|on|in) (le|la|un|une|mon|ma|l|the|a) (metro|rer|train|tram|tramway|bus|rame|wagon|voiture|subway)\b|\b(rame|wagon)\b|\ba bord\b|\bon board\b/],
  ['sortie', /\b(a|la|une|l|sortie|devant|vers) sortie\b|\bsortie (du|de|numero|n|\d)|\bportiques?\b|\bexit\b/],
];

function findLine(t: string): { line: string; station: RegExp | null } {
  const has = (n: string) => LINES.find((l) => l.name.toLowerCase() === n.toLowerCase())?.name;
  let m = t.match(/\brer ([a-e])\b/) ?? t.match(/\bligne ([a-e]) du rer\b/);
  if (m) return { line: has(`RER ${m[1]}`) ?? '', station: m[0] ? new RegExp(m[0]) : null };
  m = t.match(/\b(?:tram(?:way)?|ligne) t ?(\d{1,2}[ab]?)\b/) ?? t.match(/\bt(\d{1,2}[ab]?)\b/) ?? t.match(/\btram(?:way)? (\d{1,2}[ab]?)\b/);
  if (m && has(`Tram T${m[1]}`)) return { line: has(`Tram T${m[1]}`)!, station: null };
  m = t.match(/\bbus (\d{2,3}|n\d{2,3})\b/) ?? t.match(/\b(n\d{2,3})\b/);
  if (m) return { line: `Bus ${m[1].toUpperCase()}`, station: null };
  m = t.match(/\b(?:transilien|train|ligne) ([hjklnpruv])\b/);
  if (m && has(`Train ${m[1]}`)) return { line: has(`Train ${m[1]}`)!, station: null };
  m = t.match(/\b(?:lignes?|metro|m|line)(?: ligne| numero| n)? ?(\d{1,2}(?: ?bis)?)\b/);
  if (m) { const n = m[1].replace(/ ?bis/, 'bis'); return { line: has(`Métro ${n}`) ?? '', station: null }; }
  return { line: '', station: null };
}

const BEFORE = new Set(['a', 'au', 'aux', 'station', 'metro', 'gare', 'arret', 'vers', 'entre', 'direction', 'at', 'near', 'tram', 'rer', 'quai', 'pres']);
const LINK = new Set(['de', 'du', 'des', 'd', 'la', 'le', 'les', 'l', 'the']);
function findStation(t: string, line: string, here: LatLng | null): Station | null {
  const text = ` ${t} `;
  let best: { len: number; list: Station[] } | null = null;
  KEYS.forEach((k, i) => {
    if (k.length < 4) return;
    const at = text.indexOf(` ${k} `);
    if (at < 0 || (best && k.length < best.len)) return;
    if (!k.includes(' ')) {
      // Un mot seul (« Nation », « Temple ») : il faut un contexte de lieu juste avant.
      const prev = text.slice(0, at).trim().split(' ');
      let j = prev.length - 1;
      while (j >= 0 && LINK.has(prev[j])) j--;
      if (!BEFORE.has(prev[j] ?? '') && !(line && STATIONS[i].lines.some((l) => l.name === line))) return;
    }
    if (best && k.length === best.len && plain(best.list[0].name) === k) best.list.push(STATIONS[i]);
    else best = { len: k.length, list: [STATIONS[i]] };
  });
  const list = (best as { list: Station[] } | null)?.list;
  if (!list) return null;
  const on = list.filter((s) => s.lines.some((l) => l.name === line));
  return (on.length ? on : list).slice().sort((a, b) => (here ? distanceM(here, a) - distanceM(here, b) : b.lines.length - a.lines.length))[0];
}

/** Retire e-mails, liens, comptes, téléphones, plaques et noms propres annoncés. */
export function clean(raw: string): { text: string; removed: boolean } {
  const cut = '…';
  const text = raw
    .replace(/https?:\/\/\S+|www\.\S+/gi, cut)
    .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, cut)
    .replace(/(^|\s)@[\w.]{2,}/g, `$1${cut}`)
    .replace(/(?:\+|00)?\d(?:[\s.\-]?\d){8,13}/g, cut)
    .replace(/\b[A-Z]{2}[-\s]?\d{3}[-\s]?[A-Z]{2}\b/gi, cut)
    .replace(/((?:s[’'\s]appell?e(?:nt)?|se nomme|nomm[ée]e?|appel[ée]e?|pr[ée]nom(?: est)?|named|called)\s+)\p{L}[\p{L}’'-]*(\s+\p{Lu}[\p{L}’'-]*)*/giu, `$1${cut}`)
    .replace(/\b(M\.|Mr\.?|Mme|Mlle|Monsieur|Madame)\s+\p{Lu}[\p{L}’'-]*(\s+\p{Lu}[\p{L}’'-]*)*/gu, `$1 ${cut}`)
    .replace(/\s+/g, ' ').trim();
  return { text: text.slice(0, 500), removed: text !== raw.replace(/\s+/g, ' ').trim() };
}

export function understand(raw: string, here: LatLng | null): Understood {
  const t = plain(raw);
  const score = new Map<string, number>();
  for (const [id, re, w] of RULES) if (re.test(t)) score.set(id, (score.get(id) ?? 0) + w);
  // Un vol précis efface le vol général ; un frotteur n'est pas « juste » du harcèlement.
  if (['pickpocket', 'arrache', 'arnaque'].some((x) => score.has(x))) score.delete('vol');
  if (score.has('arrache')) score.delete('pickpocket');
  const cats = [...score].sort((a, b) => b[1] - a[1] || ORDER.indexOf(a[0]) - ORDER.indexOf(b[0])).map((x) => x[0]).slice(0, 3);
  const { line } = findLine(t);
  const { text, removed } = clean(raw);
  const past = NOT_URGENT.test(t);
  return { urgent: URGENT.test(t) && !(past && !/\b(maintenant|en ce moment|j ai peur|au secours|help)\b/.test(t)), cats, station: findStation(t, line, here), line, spot: SPOTS.find(([, re]) => re.test(t))?.[0] ?? '', detail: text, removed, looks: LOOKS.test(t), past };
}
