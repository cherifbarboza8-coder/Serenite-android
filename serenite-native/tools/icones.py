# Fabrique src/ui/iconPaths.ts et les images de la barre d'onglets à partir de Phosphor (licence MIT).
# Usage : npm pack @phosphor-icons/core ; python3 tools/icones.py <dossier package/assets>
import re, sys, os, json, subprocess, tempfile
A = sys.argv[1]; here = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
# Contenu : version pleine (petite taille) et deux tons (grande taille).
FULL = dict(route='person-simple-walk', map='map-trifold', sos='siren', phone='phone', phoneDown='phone-disconnect', message='chat-circle-text', share='share-network', location='navigation-arrow',
  pin='map-pin', flag='flag-checkered', check='check-circle', stop='stop-circle', warning='warning', person='user-circle', shield='shield-check', police='shield-star', health='first-aid-kit', shop='storefront',
  train='train', eye='eye', harass='chat-circle-dots', follow='footprints', dark='lightbulb-filament', more='dots-three-circle', trash='trash', lock='lock-simple', walk='person-simple-walk', bike='bicycle', car='car',
  taxi='taxi', child='baby', woman='gender-female', care='hand-heart', hand='hand-palm', fist='hand-fist', moon='moon-stars', bed='bed', translate='translate', bag='tote', handbag='handbag', locate='crosshair-simple',
  megaphone='megaphone', lifebuoy='lifebuoy', bell='bell-ringing', users='users-three', calendar='calendar-dots', home='house-line', heart='heart', note='note-pencil', navigate='navigation-arrow',
  globe='globe-hemisphere-west', exit='sign-out', sad='smiley-nervous', embassy='bank', wallet='wallet', bus='bus', tram='tram', subway='subway', mask='mask-happy', fight='boxing-glove', block='prohibit',
  hidden='eye-slash', crash='car-profile', spy='binoculars', edit='pencil-simple', backpack='backpack', door='door-open', toilet='toilet', suitcase='suitcase', device='device-mobile', send='paper-plane-tilt', card='credit-card', copy='copy', incoming='phone-incoming', key='key')
# Commandes : trait gras, une seule version.
BOLD = dict(search='magnifying-glass', close='x', chevron='caret-right', chevronDown='caret-down', plus='plus', sliders='sliders-horizontal', logout='sign-out', arrow='arrow-right')
TABS = dict(carte='map-trifold', signaler='megaphone', trajet='navigation-arrow', ensemble='users-three', aide='lifebuoy')
def paths(w, n):
    s = open(f'{A}/{w}/{n}-{w}.svg' if w != 'regular' else f'{A}/regular/{n}.svg', encoding='utf8').read()
    assert 'viewBox="0 0 256 256"' in s and not re.search(r'<(circle|rect|line|poly|ellipse|g)\b', s), (w, n)
    return s, re.findall(r'<path\b([^>]*)/?>', s)
d = lambda a: re.search(r'\bd="([^"]+)"', a).group(1)
out = {}
for k, n in FULL.items():
    _, f = paths('fill', n); _, two = paths('duotone', n)
    back = ''.join(d(a) for a in two if 'opacity' in a); line = ''.join(d(a) for a in two if 'opacity' not in a)
    assert back and line, n
    if k in ('woman', 'locate'): f = paths('bold', n)[1]  # la version pleine est illisible en petit
    out[k] = [''.join(map(d, f)), line, back]
for k, n in BOLD.items(): out[k] = [''.join(map(d, paths('bold', n)[1]))]
open(f'{here}/src/ui/iconPaths.ts', 'w', encoding='utf8').write(
  "// Généré par tools/icones.py depuis Phosphor Icons (licence MIT, phosphoricons.com). Ne pas modifier à la main.\n"
  "// [plein, trait, fond en transparence], dans un carré de 256.\nexport const PATHS = {\n" + ''.join(f"  {k}: {json.dumps(v)},\n" for k, v in out.items()) + "} as const;\n")
for k, n in TABS.items():
    for sel, w in (('', 'bold'), ('-on', 'fill')):
        s = paths(w, n)[0].replace('fill="currentColor"', 'fill="#ffffff"')
        with tempfile.NamedTemporaryFile('w', suffix='.svg') as t:
            t.write(s); t.flush()
            for x in (1, 2, 3, 4):
                subprocess.check_call(['rsvg-convert', '-w', str(24*x), '-h', str(24*x), t.name, '-o', f"{here}/assets/tabs/{k}{sel}{'' if x == 1 else f'@{x}x'}.png"])
print(len(out), os.path.getsize(f'{here}/src/ui/iconPaths.ts'))
