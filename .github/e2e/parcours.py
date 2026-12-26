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
def exact(txt):
    for e in nodes():
        if (e.get('text') or '').strip().lower() == txt.lower():
            b = [int(v) for v in re.findall(r'\d+', e.get('bounds'))]; adb('shell', 'input', 'tap', str((b[0]+b[2])//2), str((b[1]+b[3])//2)); return
    print('ECHEC introuvable', txt, flush=True); fails.append(txt)
P = 'app.serenite.france'
for x in ('ACCESS_FINE_LOCATION', 'ACCESS_COARSE_LOCATION', 'POST_NOTIFICATIONS'): adb('shell', 'pm', 'grant', P, 'android.permission.' + x)
# Les fenêtres « ne répond pas » du téléphone virtuel (lanceur Google) ne doivent pas masquer l'appli.
adb('shell', 'settings', 'put', 'global', 'hide_error_dialogs', '1')
adb('emu', 'geo', 'fix', '1.9093', '47.9029')
# Appli en français et barre d'état propre : les captures servent aussi à la fiche du Play Store.
print('langue appli', adb('shell', 'cmd', 'locale', 'set-app-locales', P, '--locales', 'fr-FR'), flush=True)
adb('shell', 'settings', 'put', 'global', 'sysui_demo_allowed', '1')
for x in (['enter'], ['clock', '-e', 'hhmm', '2215'], ['battery', '-e', 'level', '100', '-e', 'plugged', 'false'], ['network', '-e', 'wifi', 'show', '-e', 'level', '4', '-e', 'mobile', 'hide'], ['notifications', '-e', 'visible', 'false']):
    adb('shell', 'am', 'broadcast', '-a', 'com.android.systemui.demo', '-e', 'command', *x)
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
time.sleep(6); shot('trajet'); check('Orl', 'Adresse de départ affichée', 30)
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
check(T('Dès qu’une membre est signalée', 'As soon as a member is reported'), 'Alertes : écran administrateur', 15); time.sleep(2)
switches = lambda: [e for e in nodes() if 'Switch' in (e.get('class') or '') or e.get('checkable') == 'true']
sw = switches()
print('interrupteurs', [(e.get('class'), e.get('bounds'), e.get('checked'), e.get('enabled')) for e in sw], flush=True)
adb('logcat', '-c')
if sw and sw[-1].get('checked') == 'false':
    v = [int(x) for x in re.findall(r'\d+', sw[-1].get('bounds'))]
    adb('shell', 'input', 'tap', str((v[0]+v[2])//2), str((v[1]+v[3])//2))
check(T('alerte de test', 'test alert'), 'Alertes : Firebase répond', 40); shot('alertes-firebase')
def openp(path, wait=4): adb('shell', 'am', 'start', '-a', 'android.intent.action.VIEW', '-d', f"'serenite:///{path}'", P); time.sleep(wait)
swipe = lambda: (adb('shell', 'input', 'swipe', '540', '1700', '540', '800', '400'), time.sleep(1))
# Signaler : une seule question, puis la victime est guidée selon son profil.
openp('signaler'); shot('signaler'); check(T('Je suis témoin', 'I’m a witness'), 'Signaler : la question de départ'); check('France', 'Pays reconnu')
tap(T('Ça m’arrive à moi', 'happening to me')); shot('profil'); check(T('Pour mieux t’aider', 'To help you better'), 'Profil demandé')
tap(T('Femme', 'Woman')); shot('victime'); check(T('Faux appel', 'Fake call'), 'Victime : aide immédiate'); check(T('On me suit', 'being followed'), 'Victime : choix adaptés')
tap(T('On me suit', 'being followed')); shot('publier'); check(T('Publier le signalement', 'Publish report'), 'Publier depuis ma position')
tap('Station'); check(T('Près de toi', 'Near you'), 'Stations proches', 25); shot('stations-proches')
tap(T('Nom de la station', 'Station or stop name')); adb('shell', 'input', 'text', 'republique'); time.sleep(5)
adb('shell', 'input', 'keyevent', '4'); time.sleep(1); shot('station-cherchee'); check('Paris 10', 'Station embarquée trouvée', 15)
tap('Paris 10'); time.sleep(2); check(T('Métro 11', 'Métro 11'), 'Lignes affichées tout de suite'); tap('Métro 9'); shot('station-choisie')
openp('signalement/temoin'); shot('temoin'); check('Pickpockets', 'Témoin : mode général')
openp('signalement/raconter'); adb('shell', 'input', 'text', 'pickpockets%squai%sligne%s9%sa%srepublique'); time.sleep(3)
adb('shell', 'input', 'keyevent', '4'); time.sleep(1); shot('raconter'); check('République', 'Récit : station comprise'); check(T('Ce que j’ai compris', 'What I understood'), 'Récit : type compris')
tap(T('Vérifier', 'Check')); time.sleep(2); shot('recit-verifie'); check('Métro 9', 'Récit : prêt à vérifier')
openp('stations'); shot('stations'); tap(T('Nom de la station', 'Station name')); adb('shell', 'input', 'text', 'republique'); time.sleep(2); adb('shell', 'input', 'keyevent', '4'); time.sleep(1)
tap('Paris 10'); time.sleep(3); shot('fiche-station'); check('3117', 'Fiche : 3117'); check(T('Sorties', 'Exits'), 'Fiche : sorties')
tap(T('Sorties', 'Exits')); time.sleep(2); shot('sorties'); check('Faubourg du Temple', 'Sorties avec leur rue')
openp('objet?mode=vole'); shot('objet-vole'); check('android.com/find', 'Objet volé : étapes')
openp('objet'); shot('objet-perdu')
openp('aide'); swipe(); shot('aide')
# Espace mineurs (données de démonstration).
openp('mineur'); shot('mineur'); check(T('Dire à Maman', 'Tell'), 'Mineur : accueil'); check(T('Viens me chercher', 'Come and get me'), 'Mineur : messages prédéfinis')
tap(T('Je vais être en retard', 'going to be late')); check(T('Envoyé', 'Sent'), 'Mineur : message envoyé')
tap(T('Je pars', 'leaving')); time.sleep(2); tap('Maison'); shot('mineur-trajet'); tap(T('Je pars : ', 'leaving: ')); time.sleep(4); shot('mineur-en-route'); check(T('En route', 'On the way'), 'Mineur : trajet lancé')
adb('shell', 'cmd', 'statusbar', 'expand-notifications'); time.sleep(3); shot('notification-trajet'); check(T('Trajet partagé en cours', 'Trip'), 'Suivi : notification visible'); adb('shell', 'cmd', 'statusbar', 'collapse'); time.sleep(2)
tap(T('j’y suis', 'I’m here')); time.sleep(2)
openp('mineur/aide'); shot('mineur-aide'); check(T('Prévenir Maman', 'Alert'), 'Mineur : aide')
openp('mineur/pense-bete'); tap(T('me suit', 'being followed')); shot('mineur-pense-bete')
openp('famille'); shot('famille'); check('Léa', 'Parent : son enfant')
# Vidéo demandée par Google : l'utilisateur lance lui-même le partage, la notification reste visible, puis il l'arrête.
film = subprocess.Popen(['adb', 'shell', 'screenrecord', '--time-limit', '100', '--bit-rate', '3000000', '--size', '720x1600', '/sdcard/partage.mp4'])
openp('trajet', 5); exact(T('Maison', 'Home')); time.sleep(3); swipe(); time.sleep(2)
tap(T('Démarrer et envoyer', 'Start and send')); time.sleep(6)
adb('shell', 'input', 'keyevent', '4'); time.sleep(3); shot('film-en-cours')
adb('shell', 'input', 'keyevent', '3'); time.sleep(3); adb('shell', 'cmd', 'statusbar', 'expand-notifications'); time.sleep(5); shot('film-notification'); adb('shell', 'cmd', 'statusbar', 'collapse'); time.sleep(2)
openp('trajet', 5); shot('film-retour'); tap(T('Arrêter le partage', 'Stop sharing')); time.sleep(2); exact(T('Arrêter', 'Stop')); time.sleep(4); shot('film-fin')
subprocess.run(['adb', 'shell', 'pkill', '-2', 'screenrecord']); film.wait(timeout=60); time.sleep(3)
adb('pull', '/sdcard/partage.mp4', 'captures/partage.mp4')
log = adb('logcat', '-d', out=True).decode(errors='ignore')
open('captures/journal.txt', 'w').write('\n'.join(l for l in log.splitlines() if re.search(r'FATAL|ReactNativeJS|Google Maps Android API|Authorization failure|Firebase|FirebaseMessaging|FIS_|expo.modules.notif|serenite', l) and 'AccessibilityNodeInfo' not in l)[-20000:])
if 'Process: ' + P in log: fails.append('plantage')
print('BILAN', fails or 'tout est bon'); sys.exit(1 if fails else 0)
