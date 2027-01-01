// Lecture seule : ce qu'Apple a en mémoire. N'affiche jamais le mot de passe ni les coordonnées.
import { api, APP } from './api.mjs';
const v = (await api('GET', `apps/${APP}/appStoreVersions?limit=5`)).data;
for (const x of v) console.log('VERSION', x.attributes.versionString, x.attributes.appStoreState ?? x.attributes.appVersionState, 'sortie=' + x.attributes.releaseType);
const id = v[0].id;
const d = (await api('GET', `appStoreVersions/${id}/appStoreReviewDetail`)).data.attributes;
console.log('EXAMEN requis=' + d.demoAccountRequired, 'identifiant=' + (d.demoAccountName ? 'rempli' : 'vide'), 'motdepasse=' + (d.demoAccountPassword ? 'rempli' : 'vide'), 'notes=' + (d.notes?.length ?? 0), 'contact=' + !!(d.contactPhone && d.contactEmail && d.contactFirstName));
const b = (await api('GET', `appStoreVersions/${id}/build`)).data;
console.log('BUILD', b?.attributes.version, b?.attributes.processingState, 'chiffrement=' + b?.attributes.usesNonExemptEncryption);
for (const l of (await api('GET', `appStoreVersions/${id}/appStoreVersionLocalizations`)).data) {
  const a = l.attributes; console.log('TEXTES', a.locale, 'description=' + a.description?.length, 'motscles=' + a.keywords?.length, 'aide=' + !!a.supportUrl);
  for (const s of (await api('GET', `appStoreVersionLocalizations/${l.id}/appScreenshotSets?include=appScreenshots`)).included ?? []) console.log('IMAGE', s.attributes.fileName, s.attributes.assetDeliveryState?.state);
}
const r = (await api('GET', `apps/${APP}/reviewSubmissions?limit=5`)).data;
console.log('ENVOIS', r.length, r.map((x) => x.attributes.state).join(','));
console.log('OK fin de lecture');
