// Remplit la fiche TestFlight (textes seulement) et crée le groupe « Testeurs iPhone ».
// Ne touche ni au contact, ni au compte de test, et n'envoie rien à l'examen d'Apple.
import { createPrivateKey, sign } from 'node:crypto';
const { ID, ISS, P8 } = process.env;
const b = (o) => Buffer.from(JSON.stringify(o)).toString('base64url'), t = Math.floor(Date.now() / 1000);
const h = b({ alg: 'ES256', kid: ID.trim(), typ: 'JWT' }) + '.' + b({ iss: ISS.trim(), iat: t, exp: t + 600, aud: 'appstoreconnect-v1' });
const jwt = h + '.' + sign('sha256', Buffer.from(h), { key: createPrivateKey(P8), dsaEncoding: 'ieee-p1363' }).toString('base64url');
const api = async (method, path, data) => {
  const r = await fetch('https://api.appstoreconnect.apple.com/v1/' + path, { method, headers: { authorization: 'Bearer ' + jwt, 'content-type': 'application/json' }, body: data && JSON.stringify({ data }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`${method} ${path.split('?')[0]} ${r.status} ${j.errors?.map((e) => e.code + ' ' + e.detail).join(' ; ')}`);
  return j;
};
const APP = '6853336233';
const description = `Sérénité aide à se déplacer l’esprit plus tranquille : partager son trajet avec un proche, signaler ce qui se passe dans les transports et trouver le bon numéro d’urgence.

À essayer :
• Créer un compte et partager un trajet avec un proche, puis verrouiller l’écran.
• Faire une recherche d’adresse et toucher « Revenir à ma position » sur la carte.
• Ouvrir la fiche d’une station de métro ou de RER.
• Regarder les numéros d’urgence sur l’écran d’accueil, sans compte.

Merci de ne pas publier de faux signalement : ils sont visibles par les autres utilisateurs.

Sérénité n’est pas un service d’urgence. En danger immédiat, appelez le 112 ou le numéro d’urgence local. Les alertes sur iPhone ne sont pas encore actives.`;
const whatsNew = `Première version pour iPhone. Corrigé dans la version 28 : écran de connexion, écran « Proposer un départ », fenêtres d’urgence et lieux sûrs. Dites-nous surtout si le partage de trajet continue écran verrouillé, si les boutons sont faciles à toucher et si quelque chose se bloque.`;
const notes = `New in build 28, after your message about build 27 (Guideline 2.1): the demo account password has been corrected in Beta App Review Information, and the Sign in button now stays visible above the keyboard. Thank you for your time.

Sérénité helps people travel with peace of mind. A user shares a live trip with a trusted person through a private link; sharing starts and stops only when the user decides.

Background location: used only during a trip the user has started, so that the trusted person can keep following with the screen locked. It stops on arrival or when the user stops the trip. To test: tab "Trajet", choose a destination, tap "Démarrer et envoyer le lien", then lock the device.

Not an emergency service: the app does not dispatch or contact police or rescue services. Emergency buttons open the Phone or Messages app with the local number. Emergency numbers are available without an account from the welcome screen.

User-generated content: reports are shown without the author's name for 30 days. Offensive words are masked, reports and members can be reported, members can be blocked, and we review reports. Terms must be accepted at sign-up.

Users aged 13 to 17 need a parent's approval from the parent's own account. They have a separate space with no public content and no contact with strangers.

Account deletion is available in the app: Mon compte > Supprimer mon compte.
Push alerts are not active yet on iPhone.`;
const app = { data: { type: 'apps', id: APP } };

const locs = (await api('GET', `apps/${APP}/betaAppLocalizations`)).data;
const attr = { description, feedbackEmail: 'cabholding@pm.me', marketingUrl: 'https://sereniteapp.com', privacyPolicyUrl: 'https://sereniteapp.com/confidentialite' };
const fr = locs.find((l) => l.attributes.locale.startsWith('fr'));
if (fr) await api('PATCH', `betaAppLocalizations/${fr.id}`, { type: 'betaAppLocalizations', id: fr.id, attributes: attr });
else await api('POST', 'betaAppLocalizations', { type: 'betaAppLocalizations', attributes: { locale: 'fr-FR', ...attr }, relationships: { app } });
console.log('Description et adresses : OK');

const rev = (await api('GET', `apps/${APP}/betaAppReviewDetail`)).data;
// Apple exige le contact d'abord : il est saisi à la main, car ce dépôt est public.
if (rev.attributes.contactPhone) {
  await api('PATCH', `betaAppReviewDetails/${rev.id}`, { type: 'betaAppReviewDetails', id: rev.id, attributes: { notes } });
  console.log('Explications pour Apple : OK');
} else console.log('Explications pour Apple : en attente du contact, OK');

const build = (await api('GET', `builds?filter[app]=${APP}&filter[version]=28&limit=1`)).data[0];
const bl = (await api('GET', `builds/${build.id}/betaBuildLocalizations`)).data, bfr = bl.find((l) => l.attributes.locale.startsWith('fr'));
if (bfr) await api('PATCH', `betaBuildLocalizations/${bfr.id}`, { type: 'betaBuildLocalizations', id: bfr.id, attributes: { whatsNew } });
else await api('POST', 'betaBuildLocalizations', { type: 'betaBuildLocalizations', attributes: { locale: 'fr-FR', whatsNew }, relationships: { build: { data: { type: 'builds', id: build.id } } } });
console.log('Ce qu’il faut tester : OK');

const NOM = 'Testeurs iPhone';
let g = (await api('GET', `betaGroups?filter[app]=${APP}`)).data.find((x) => x.attributes.name === NOM);
if (!g) g = (await api('POST', 'betaGroups', { type: 'betaGroups', attributes: { name: NOM, isInternalGroup: false, publicLinkEnabled: false, feedbackEnabled: true }, relationships: { app } })).data;
console.log('Groupe :', g.attributes.name, 'interne :', g.attributes.isInternalGroup, 'lien public :', g.attributes.publicLinkEnabled);

// Contrôle, sans afficher les valeurs.
const f = (await api('GET', `apps/${APP}/betaAppReviewDetail`)).data.attributes;
for (const k of ['contactFirstName', 'contactLastName', 'contactPhone', 'contactEmail', 'demoAccountName', 'demoAccountPassword', 'notes']) console.log('Fiche', k, ':', f[k] ? 'rempli' : 'VIDE');
console.log('Fiche connexion demandée :', f.demoAccountRequired);
