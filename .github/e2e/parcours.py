# Parcours réel sur émulateur : position GPS, recherche d'adresse, choix sur la carte. Captures dans ./captures
import re, subprocess, time, os, sys
import xml.etree.ElementTree as ET
os.makedirs('captures', exist_ok=True)
def adb(*a, out=False): 
    r = subprocess.run(['adb', *a], capture_output=True); return r.stdout if out else r
n = 0
def shot(name):
    global n; n += 1
    open(f'captures/{n:02d}-{name}.png', 'wb').write(adb('exec-out', 'screencap', '-p', out=True))
def nodes():
    for _ in range(4):
        adb('shell', 'uiautomator', 'dump', '/sdcard/u.xml')
        x = adb('exec-out', 'cat', '/sdcard/u.xml', out=True)
        try: return list(ET.fromstring(x).iter('node'))
        except ET.ParseError: time.sleep(1)
    return []
def find(txt):
    for e in nodes():
        if txt.lower() in (e.get('text') or '').lower() or txt.lower() in (e.get('content-desc') or '').lower():
            return [int(v) for v in re.findall(r'\d+', e.get('bounds'))]
fails = []
def check(txt, label, wait=12):
    end = time.time() + wait
    while time.time() < end:
        if find(txt): print('OK   ', label, flush=True); return True
        time.sleep(1)
    print('ECHEC', label, '| visible :', [e.get('text') for e in nodes() if e.get('text')][:40], flush=True); fails.append(label); return False
def tap(txt):
    b = find(txt)
    if not b: print('ECHEC introuvable', txt, flush=True); fails.append(txt); return
    adb('shell', 'input', 'tap', str((b[0]+b[2])//2), str((b[1]+b[3])//2)); time.sleep(2)
P = 'app.serenite.france'
for x in ('ACCESS_FINE_LOCATION', 'ACCESS_COARSE_LOCATION', 'POST_NOTIFICATIONS'): adb('shell', 'pm', 'grant', P, 'android.permission.' + x)
# Les fenêtres « ne répond pas » du téléphone virtuel (lanceur Google) ne doivent pas masquer l'appli.
adb('shell', 'settings', 'put', 'global', 'hide_error_dialogs', '1')
adb('emu', 'geo', 'fix', '1.9093', '47.9029')
adb('shell', 'am', 'start', '-n', f'{P}/.MainActivity'); time.sleep(20)
adb('emu', 'geo', 'fix', '1.9093', '47.9029'); time.sleep(4); shot('carte')
EN = bool(find('Report') or find('Share my trip'))
T = (lambda fr, en: en if EN else fr)
print('langue', 'en' if EN else 'fr')
tap(T('Revenir à ma position', 'my location')); check(T('Vous êtes ici', 'You are here'), 'Ma position répond'); time.sleep(3); shot('ma-position')
check('Orl', 'Adresse de ma position'); tap(T('Fermer', 'Close'))
b = find(T('Quartier, adresse', 'address, city')) or find('address')
if b: adb('shell', 'input', 'tap', str((b[0]+b[2])//2), str((b[1]+b[3])//2)); time.sleep(1)
adb('shell', 'input', 'text', 'rue%sde%sbourgogne'); check('Rue de Bourgogne', 'Rue trouvée dans la recherche'); time.sleep(2); shot('recherche')
tap('45000 Orl'); time.sleep(2); shot('rue-choisie')
adb('shell', 'input', 'tap', '540', '2230'); time.sleep(5)
shot('trajet'); check('Orl', 'Adresse de départ affichée')
tap(T('point de départ', 'starting point')); time.sleep(5); shot('choisir-carte'); check(T('Choisir ce lieu', 'Choose this place'), 'Écran de choix ouvert')
adb('shell', 'input', 'swipe', '540', '1100', '700', '900', '600'); time.sleep(5); shot('carte-deplacee')
tap(T('ajouter à mes lieux', 'add to my places')); time.sleep(1); shot('nommer')
tap(T('Enregistrer ce lieu', 'Save this place')); time.sleep(2); shot('trajet-depart-choisi'); check(T('Maison', 'Home'), 'Lieu enregistré')
adb('shell', 'input', 'tap', '756', '2230'); time.sleep(4); shot('ensemble'); check(T('Vue administrateur', 'Administrator view'), 'Ensemble : vue administrateur')
tap('RER B'); time.sleep(3); tap(T('J’y vais aussi', 'going too')); check(T('Discussion', 'Chat'), 'Ensemble : rejoindre un départ'); shot('ensemble-depart')
tap(T('J’arrive dans 5 min', 'be there in 5 min')); time.sleep(2); shot('ensemble-message')
adb('shell', 'input', 'keyevent', '4'); time.sleep(3); tap(T('Proposer un départ', 'Suggest a departure')); time.sleep(3); shot('ensemble-nouveau'); check(T('Comment ?', 'How?'), 'Ensemble : proposer un départ')
adb('shell', 'input', 'keyevent', '4'); time.sleep(3)
# Alertes : l'écran d'une membre (aperçu), puis l'activation réelle auprès de Firebase (jeton non enregistré en test).
tap(T('Me prévenir des départs', 'Alert me about departures')); time.sleep(2); check(T('Quels départs', 'Which departures'), 'Alertes : réglages (aperçu)'); shot('alertes')
adb('shell', 'am', 'start', '-a', 'android.intent.action.VIEW', '-d', "'serenite:///ensemble/alertes?admin=1'", P); time.sleep(4)
sw = [e for e in nodes() if 'Switch' in (e.get('class') or '') or e.get('checkable') == 'true']
print('interrupteurs', [(e.get('class'), e.get('bounds'), e.get('checked'), e.get('enabled')) for e in sw], flush=True)
adb('logcat', '-c')
if sw:
    v = [int(x) for x in re.findall(r'\d+', sw[-1].get('bounds'))]
    adb('shell', 'input', 'tap', str((v[0]+v[2])//2), str((v[1]+v[3])//2))
time.sleep(1.5); shot('alertes-touche')
check(T('alerte de test', 'test alert'), 'Alertes : Firebase répond', 40); shot('alertes-firebase')
# Signaler : pickpockets, dans une station trouvée par son nom (vraies données officielles).
adb('shell', 'am', 'start', '-a', 'android.intent.action.VIEW', '-d', "'serenite:///signaler'", P); time.sleep(4)
tap('Pickpockets'); adb('shell', 'input', 'swipe', '540', '1700', '540', '700', '400'); time.sleep(1); shot('signaler')
tap('Station'); time.sleep(8); adb('shell', 'input', 'swipe', '540', '1700', '540', '1100', '400'); time.sleep(1); shot('stations-proches'); check(T('Près de toi', 'Near you'), 'Signaler : stations proches', 20)
tap(T('Nom de la station', 'Station or stop name')); adb('shell', 'input', 'text', 'chatelet'); check('telet', 'Signaler : station trouvée', 25); time.sleep(4); shot('station-cherchee')
adb('shell', 'input', 'keyevent', '4'); time.sleep(1); tap('Châtelet'); time.sleep(8); shot('station-choisie'); check(T('Quelle ligne', 'Which line'), 'Signaler : choix de la ligne')
log = adb('logcat', '-d', out=True).decode(errors='ignore')
open('captures/journal.txt', 'w').write('\n'.join(l for l in log.splitlines() if re.search(r'FATAL|ReactNativeJS|Google Maps Android API|Authorization failure|Firebase|FirebaseMessaging|FIS_|expo.modules.notif|serenite', l) and 'AccessibilityNodeInfo' not in l)[-20000:])
if 'Process: ' + P in log: fails.append('plantage')
print('BILAN', fails or 'tout est bon'); sys.exit(1 if fails else 0)
