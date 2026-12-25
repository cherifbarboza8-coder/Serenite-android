"""Décrit les jeux de données officiels (champs, licence, nombre de lignes, exemple)."""
import json, urllib.request, urllib.parse
def get(u):
    with urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'Serenite (cabholding@pm.me)'}), timeout=90) as r: return json.load(r)
IDFM, RATP = 'https://data.iledefrance-mobilites.fr', 'https://data.ratp.fr'
for base, ids in ((IDFM, ['emplacement-des-gares-idf', 'acces', 'relations-acces', 'relations', 'referentiel-des-lignes', 'zones-de-correspondance', 'zones-d-arrets', 'etat-des-ascenseurs', 'sanitaires', 'defibrillateurs']),
                  (RATP, ['sanitaires-reseau-ratp', 'defibrillateurs-du-reseau-ratp'])):
    for i in ids:
        try:
            m = get(f'{base}/api/explore/v2.1/catalog/datasets/{i}')
            d = m['metas']['default']
            print('\n=====', i, '| licence:', d.get('license'), d.get('license_url'), '| lignes:', d.get('records_count'), '| maj:', d.get('data_processed') or d.get('modified'))
            print([f['name'] for f in m['fields']])
            print(json.dumps(get(f'{base}/api/explore/v2.1/catalog/datasets/{i}/records?limit=2')['results'], ensure_ascii=False)[:1800])
        except Exception as e: print('\n=====', i, 'ERREUR', e)
for q in ('toilettes', 'sanitaire', 'ascenseur', 'défibrillateur', 'accès', 'accessibilité gare'):
    for base in (IDFM, RATP):
        try: print(q, base[-12:], [(r['dataset_id'], r['metas']['default'].get('license')) for r in get(f'{base}/api/explore/v2.1/catalog/datasets?limit=15&where=' + urllib.parse.quote(f'search("{q}")'))['results']])
        except Exception as e: print(q, base, 'ERREUR', e)
