// Remplit la fiche App Store (accord du 01/01/2027, 16:11). N'ENVOIE RIEN à l'examen. Peut être relancé sans dégât.
import { readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { api, APP } from './api.mjs';
const T = JSON.parse(readFileSync(new URL('./textes.json', import.meta.url)));
let echecs = 0;
const faire = async (n, f) => { try { console.log(n, 'OK', (await f()) ?? ''); } catch (e) { echecs++; console.log(n, 'ERREUR', e.message); } };
const patch = (type, id, attributes, relationships) => api('PATCH', `${type}/${id}`, { data: { type, id, attributes, relationships } });
const lien = (type, id) => ({ data: { type, id } });

const info = (await api('GET', `apps/${APP}/appInfos`)).data.find((x) => x.attributes.state === 'PREPARE_FOR_SUBMISSION');
const ver = (await api('GET', `apps/${APP}/appStoreVersions`)).data.find((x) => x.attributes.appVersionState === 'PREPARE_FOR_SUBMISSION');
const contact = (await api('GET', `apps/${APP}/betaAppReviewDetail`)).data.attributes;
const site = 'https://sereniteapp.com';

await faire('NOM-SOUS-TITRE', async () => { const l = (await api('GET', `appInfos/${info.id}/appInfoLocalizations`)).data[0]; await patch('appInfoLocalizations', l.id, { subtitle: T.soustitre, privacyPolicyUrl: site + '/confidentialite' }); });
await faire('CATEGORIES', () => patch('appInfos', info.id, undefined, { primaryCategory: lien('appCategories', 'TRAVEL'), secondaryCategory: lien('appCategories', 'LIFESTYLE') }).then(() => ''));
await faire('DROITS', () => patch('apps', APP, { contentRightsDeclaration: 'USES_THIRD_PARTY_CONTENT' }).then(() => ''));
await faire('VERSION', () => patch('appStoreVersions', ver.id, { versionString: '6.2.1', copyright: `2027 ${contact.contactFirstName} ${contact.contactLastName}` }).then(() => ''));
const build = (await api('GET', `builds?filter[app]=${APP}&filter[version]=28&limit=1`)).data[0];
await faire('BUILD', () => patch('appStoreVersions', ver.id, undefined, { build: lien('builds', build.id) }).then(() => ''));
const loc = (await api('GET', `appStoreVersions/${ver.id}/appStoreVersionLocalizations`)).data[0];
await faire('TEXTES', () => patch('appStoreVersionLocalizations', loc.id, { description: T.description, keywords: T.cles, promotionalText: T.promo, supportUrl: site, marketingUrl: site }).then(() => ''));
await faire('AGE', async () => {
  await patch('ageRatingDeclarations', info.id, {
    advertising: false, ageAssurance: false, parentalControls: true, userGeneratedContent: true, messagingAndChat: true, sharedLocation: true,
    socialMedia: false, socialMediaAgeRestricted: false, datingAndRelationships: false, unrestrictedWebAccess: false, gambling: false, lootBox: false, healthOrWellnessTopics: false,
    matureOrSuggestiveThemes: 'INFREQUENT_OR_MILD',
    alcoholTobaccoOrDrugUseOrReferences: 'NONE', contests: 'NONE', gamblingSimulated: 'NONE', gunsOrOtherWeapons: 'NONE', horrorOrFearThemes: 'NONE', medicalOrTreatmentInformation: 'NONE', profanityOrCrudeHumor: 'NONE',
    sexualContentGraphicAndNudity: 'NONE', sexualContentOrNudity: 'NONE', violenceCartoonOrFantasy: 'NONE', violenceRealistic: 'NONE', violenceRealisticProlongedGraphicOrSadistic: 'NONE',
    ageRatingOverrideV2: 'THIRTEEN_PLUS',
  });
  const a = (await api('GET', `appInfos/${info.id}`)).data.attributes; return JSON.stringify(a);
});
// Le mot de passe du compte de test reste à saisir par le propriétaire.
await faire('CONTACT-EXAMEN', async () => {
  const attributes = { contactFirstName: contact.contactFirstName, contactLastName: contact.contactLastName, contactPhone: contact.contactPhone, contactEmail: contact.contactEmail, notes: T.notes };
  const d = (await api('GET', `appStoreVersions/${ver.id}/appStoreReviewDetail`).catch(() => ({}))).data;
  if (d) await patch('appStoreReviewDetails', d.id, attributes);
  else await api('POST', 'appStoreReviewDetails', { data: { type: 'appStoreReviewDetails', attributes, relationships: { appStoreVersion: lien('appStoreVersions', ver.id) } } });
  return '';
});
await faire('PRIX', async () => {
  const p = (await api('GET', `apps/${APP}/appPricePoints?filter[territory]=FRA&limit=5`)).data.find((x) => Number(x.attributes.customerPrice) === 0);
  await api('POST', 'appPriceSchedules', { data: { type: 'appPriceSchedules', relationships: { app: lien('apps', APP), baseTerritory: lien('territories', 'FRA'), manualPrices: { data: [{ type: 'appPrices', id: '${p}' }] } } },
    included: [{ type: 'appPrices', id: '${p}', attributes: { startDate: null }, relationships: { appPricePoint: lien('appPricePoints', p.id) } }] });
  return 'gratuit';
});
await faire('PAYS', async () => {
  if ((await api('GET', `apps/${APP}/appAvailabilityV2`).catch(() => ({}))).data) return 'déjà réglé';
  const ids = (await api('GET', 'territories?limit=200')).data.map((x) => x.id);
  const included = ids.map((id) => ({ type: 'territoryAvailabilities', id: `\${${id}}`, attributes: { available: id !== 'CHN' }, relationships: { territory: lien('territories', id) } }));
  await api('POST', 'appAvailabilities', { data: { type: 'appAvailabilities', attributes: { availableInNewTerritories: false }, relationships: { app: lien('apps', APP), territoryAvailabilities: { data: included.map(({ type, id }) => ({ type, id })) } } }, included }, 'v2');
  return `${ids.length - 1} pays, sans la Chine`;
});
await faire('IMAGES', async () => {
  const sets = (await api('GET', `appStoreVersionLocalizations/${loc.id}/appScreenshotSets`)).data;
  const set = sets.find((x) => x.attributes.screenshotDisplayType === 'APP_IPHONE_67')
    ?? (await api('POST', 'appScreenshotSets', { data: { type: 'appScreenshotSets', attributes: { screenshotDisplayType: 'APP_IPHONE_67' }, relationships: { appStoreVersionLocalization: lien('appStoreVersionLocalizations', loc.id) } } })).data;
  const la = (await api('GET', `appScreenshotSets/${set.id}/appScreenshots`)).data.map((x) => x.attributes.fileName);
  const dir = new URL('./images/', import.meta.url);
  for (const fileName of readdirSync(dir).sort()) {
    if (la.includes(fileName)) continue;
    const buf = readFileSync(new URL(fileName, dir));
    const s = (await api('POST', 'appScreenshots', { data: { type: 'appScreenshots', attributes: { fileName, fileSize: buf.length }, relationships: { appScreenshotSet: lien('appScreenshotSets', set.id) } } })).data;
    for (const o of s.attributes.uploadOperations) {
      const r = await fetch(o.url, { method: o.method, headers: Object.fromEntries(o.requestHeaders.map((x) => [x.name, x.value])), body: buf.subarray(o.offset, o.offset + o.length) });
      if (!r.ok) throw new Error('envoi image ' + r.status);
    }
    await patch('appScreenshots', s.id, { uploaded: true, sourceFileChecksum: createHash('md5').update(buf).digest('hex') });
  }
  await new Promise((r) => setTimeout(r, 30000));
  return (await api('GET', `appScreenshotSets/${set.id}/appScreenshots`)).data.map((x) => x.attributes.fileName.slice(0, 8) + ' ' + x.attributes.assetDeliveryState?.state).join(', ');
});
console.log('BILAN', echecs, 'erreur(s)');
