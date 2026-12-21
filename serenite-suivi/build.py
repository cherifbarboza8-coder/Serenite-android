# Construit index.html (illustrations de l'appli intégrées) et copie l'appli web dans app/.
import json, re, os, shutil, subprocess, sys

def fix_node_modules(out):
    # Vercel ne publie jamais un dossier nommé node_modules : on renomme les polices et images de l'appli.
    src = os.path.join(out, 'assets', 'node_modules')
    if not os.path.isdir(src): return
    os.rename(src, os.path.join(out, 'assets', 'nm'))
    for root, _, files in os.walk(os.path.join(out, '_expo')):
        for f in files:
            if f.endswith('.js'):
                p = os.path.join(root, f); t = open(p, encoding='utf8').read()
                if '/assets/node_modules/' in t:
                    open(p, 'w', encoding='utf8').write(t.replace('/assets/node_modules/', '/assets/nm/'))
here = os.path.dirname(os.path.abspath(__file__))
native = os.path.join(here, '..', 'serenite-native')
ill = json.loads(subprocess.check_output(['node', '-e', """
const fs=require('fs');const s=fs.readFileSync(process.argv[1],'utf8');const o={};
for(const m of s.matchAll(/export const (\\w+) = `([\\s\\S]*?)`;/g)) o[m[1]]=m[2];
process.stdout.write(JSON.stringify(o));""", os.path.join(native, 'src/ui/illustrations.ts')]))
html = open(os.path.join(here, 'index.template.html'), encoding='utf8').read()
for k, svg in ill.items():
    p = k.lower() + '-'
    svg = re.sub(r'id="([^"]+)"', lambda m: f'id="{p}{m.group(1)}"', svg)
    svg = re.sub(r'url\(#([^)]+)\)', lambda m: f'url(#{p}{m.group(1)})', svg)
    svg = svg.replace('<svg ', '<svg role="img" aria-hidden="true" ', 1)
    html = html.replace('{{' + k + '}}', svg)
assert '{{' not in html, re.findall(r'\{\{\w+\}\}', html)
open(os.path.join(here, 'index.html'), 'w', encoding='utf8').write(html)
if '--app' in sys.argv:
    out = os.path.join(here, 'app')
    shutil.rmtree(out, ignore_errors=True)
    env = dict(os.environ, EXPO_OFFLINE='1', CI='1')
    subprocess.check_call(['npx', 'expo', 'export', '-p', 'web', '--output-dir', out], cwd=native, env=env, stdout=subprocess.DEVNULL)
fix_node_modules(os.path.join(here, 'app'))
print('ok')
