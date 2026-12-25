"""Fabrique la liste des stations embarquée dans l'appli, à partir des données ouvertes officielles.
Île-de-France Mobilités (Licence Ouverte 2.0 ; lignes : ODbL) et RATP (toilettes : ODbL)."""
import gzip, json, math, os, re, sys, unicodedata, urllib.request
from collections import Counter, defaultdict
IDFM, RATP = 'https://data.iledefrance-mobilites.fr', 'https://data.ratp.fr'
def export(base, ds):
    req = urllib.request.Request(f'{base}/api/explore/v2.1/catalog/datasets/{ds}/exports/json', headers={'User-Agent': 'Serenite (cabholding@pm.me)'})
    with urllib.request.urlopen(req, timeout=180) as r: raw = r.read()
    if raw[:2] == b'\x1f\x8b': raw = gzip.decompress(raw)
    return json.loads(raw)
plain = lambda s: re.sub(r'[^a-z0-9]+', ' ', unicodedata.normalize('NFD', s.lower().replace('œ', 'oe')).encode('ascii', 'ignore').decode()).strip()
def dist(a, b):
    k = math.cos(math.radians(a[0])); return math.hypot((a[0]-b[0])*111320, (a[1]-b[1])*111320*k)
gares = export(IDFM, 'emplacement-des-gares-idf'); acces = {a['accid']: a for a in export(IDFM, 'acces')}
rel = defaultdict(set)
for r in export(IDFM, 'relations-acces'): rel[str(r['zdaid'])].add(r['accid'])
towns = {str(z['zdcid']): z['zdctown'] for z in export(IDFM, 'zones-de-correspondance')}
ref = {l['id_line']: l for l in export(IDFM, 'referentiel-des-lignes')}
wc = export(RATP, 'sanitaires-reseau-ratp')
print('modes', Counter(g['mode'] for g in gares)); print('lignes', sorted({g['res_com'] for g in gares}))
KIND = lambda m: 'metro' if 'METRO' in m.upper() else 'tram' if 'TRAM' in m.upper() else 'train'
def label(g):
    r = g['res_com']; m = re.match(r'(METRO|TRAM|RER|TRAIN)\s+(.+)', r, re.I)
    if r.startswith('TER'): return 'TER', 'TER'
    if not m: return {'CABLE 1': ('Câble C1', 'C1'), 'CDGVAL': ('CDGVAL', 'CDGVAL'), 'ORLYVAL': ('Orlyval', 'Orlyval'), 'FUNICULAIRE MONTMARTRE': ('Funiculaire', 'Funiculaire')}.get(r, (r.title(), r.title()[:12]))
    k, n = m.group(1).upper(), m.group(2).strip()
    if k == 'METRO': n = n.lower().replace('bis', 'bis'); return f'Métro {n}', n
    if k == 'TRAM': n = n.upper().replace('A', 'a').replace('B', 'b'); return f'Tram T{n}', f'T{n}'
    return (f'RER {n}' if k == 'RER' else f'Train {n}'), n
lines, idx = [], {}
def line(g):
    full, short = label(g)
    if full not in idx:
        l = ref.get(g['idrefligc']) or {}
        idx[full] = len(lines); lines.append([full, short, KIND(g['mode'] + ' ' + g['res_com']), l.get('colourweb_hexa') or '55645F', l.get('textcolourweb_hexa') or 'FFFFFF'])
    return idx[full]
groups = defaultdict(list)
for g in gares: groups[(g['id_ref_zdc'], plain(g['nom_gares']))].append(g)
ABR = [(r'\br\.\s*', 'rue '), (r'\bpl\.\s*', 'place '), (r'\bav\.\s*', 'avenue '), (r'\b(bd|bld|bvd|boul)\b\.?\s*', 'boulevard '), (r'\bsq\.\s*', 'square '), (r'\ball\.\s*', 'allée '), (r'\bimp\.\s*', 'impasse '), (r'\bpass\.\s*', 'passage '), (r'\bch\.\s*', 'chemin '), (r'\brte\b\.?\s*', 'route '), (r'\bFbg\b\.?', 'Faubourg'), (r'\bPte\b\.?', 'Porte'), (r'\bGal\b\.?', 'Général'), (r'\bMal\b\.?', 'Maréchal')]
def full(n):
    for a, b in ABR: n = re.sub(a, b, n)
    n = re.sub(r'\s+', ' ', n).strip(); return n[:1].upper() + n[1:]
def cut(t, m):
    t = re.sub(r'\s+', ' ', t).strip(' .'); t = t if len(t) <= m else t[:m].rsplit(' ', 1)[0] + '…'; return t[:1].upper() + t[1:]
def rank(i): l = lines[i]; return ({'metro': 0, 'train': 1, 'tram': 2}[l[2]], [int(x) if x.isdigit() else x for x in re.split(r'(\d+)', l[1]) if x] and [(0, int(x), '') if x.isdigit() else (1, 0, x) for x in re.split(r'(\d+)', l[1]) if x])
st = []
for (zdc, _), gs in groups.items():
    p = (sum(g['geo_point_2d']['lat'] for g in gs)/len(gs), sum(g['geo_point_2d']['lon'] for g in gs)/len(gs))
    ex = {}
    for zda in {str(g['id_ref_zda']) for g in gs}:
        for a in rel.get(zda, ()):
            a = acces.get(a)
            if not a or a.get('accisexit') == 'false': continue
            n = (a['accname'] or '').strip(); num = str(a['accshortname'] or '').strip()
            if num in ('0', 'None'): num = ''
            if re.fullmatch(r'(entr[ée]e|sortie|acc[èe]s)?[\s/\-]*(entr[ée]e|sortie|acc[èe]s)?', n, re.I): n = ''
            if n: n = full(n); ex[(num, plain(n))] = [num, n[:70]]
    ex = sorted(ex.values(), key=lambda e: (e[0] == '', int(e[0]) if e[0].isdigit() else 999, e[0], e[1]))
    st.append({'n': gs[0]['nom_gares'], 'c': towns.get(str(zdc)) or '', 'p': p, 'l': sorted({line(g) for g in gs}, key=lambda i: 0), 'e': ex})
# Même nom, tout près, deux pôles différents : une seule fiche.
out = []
for s in st:
    same = next((o for o in out if plain(o['n']) == plain(s['n']) and dist(o['p'], s['p']) < 350), None)
    if same: same['l'] = list({*same['l'], *s['l']}); same['e'] += [e for e in s['e'] if e not in same['e']]
    else: out.append(s)
miss = []
for t in wc:
    if t['accessible_au_public'] != 'oui': continue
    g = t.get('geolocalisation'); name = plain(t['station'])
    c = [o for o in out if plain(o['n']) == name] or [o for o in out if g and dist(o['p'], (g['lat'], g['lon'])) < 300 and (name in plain(o['n']) or plain(o['n']) in name)]
    if not c: miss.append(t['station']); continue
    o = min(c, key=lambda o: dist(o['p'], (g['lat'], g['lon']))) if g else c[0]
    loc = (t.get('localisation') or '').strip(); o.setdefault('w', []).append([cut(loc, 140), (t.get('tarif_gratuit_payant') or '').lower(), 1 if t.get('accessibilite_pmr_totale') == 'oui' else 0])
for o in out: o['l'].sort(key=rank)
out.sort(key=lambda o: plain(o['n']))
rows = [[o['n'], o['c'], round(o['p'][0], 5), round(o['p'][1], 5), o['l'], o['e']] + ([o['w']] if o.get('w') else []) for o in out]
os.makedirs('sortie', exist_ok=True)
json.dump({'maj': __import__('datetime').date.today().isoformat(), 'lignes': lines, 'stations': rows}, open('sortie/idf.json', 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
print('stations', len(rows), 'octets', os.path.getsize('sortie/idf.json'), 'avec sorties', sum(bool(r[5]) for r in rows), 'toilettes', sum(len(r) > 6 for r in rows), 'non rattachées', miss)
print('abréviations restantes', sorted({e[1] for r in rows for e in r[5] if re.search(r'\b\w{1,4}\.', e[1])})[:60])
print('sans ville', [r[0] for r in rows if not r[1]][:20]); print('lignes', [l[0] + ' ' + l[3] + '/' + l[4] for l in lines])
for n in ('République', 'Châtelet', 'Porte de Vincennes', 'Auber', 'Gare du Nord'): print([r for r in rows if r[0] == n])
assert len(rows) > 900 and any(r[0] == 'République' and [lines[i][1] for i in r[4]] == ['3', '5', '8', '9', '11'] for r in rows)
