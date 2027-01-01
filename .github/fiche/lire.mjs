// Lecture seule : ce qu'Apple attend dans la fiche.
import { api, APP } from './api.mjs';
const voir = async (n, f) => { try { console.log(n, JSON.stringify(await f())); } catch (e) { console.log(n, 'ERREUR', e.message); } };
await voir('APP', async () => (await api('GET', `apps/${APP}`)).data.attributes);
const info = (await api('GET', `apps/${APP}/appInfos`)).data;
await voir('INFOS', async () => info.map((x) => [x.id, x.attributes]));
await voir('INFO-TEXTES', async () => (await api('GET', `appInfos/${info[0].id}/appInfoLocalizations`)).data.map((x) => [x.id, x.attributes]));
await voir('AGE', async () => (await api('GET', `appInfos/${info[0].id}/ageRatingDeclaration`)).data);
const ver = (await api('GET', `apps/${APP}/appStoreVersions`)).data;
await voir('VERSIONS', async () => ver.map((x) => [x.id, x.attributes]));
await voir('TEXTES', async () => (await api('GET', `appStoreVersions/${ver[0].id}/appStoreVersionLocalizations`)).data.map((x) => [x.id, x.attributes]));
await voir('EXAMEN', async () => Object.entries((await api('GET', `appStoreVersions/${ver[0].id}/appStoreReviewDetail`)).data?.attributes ?? {}).map(([k, v]) => [k, v ? 'rempli' : 'vide']));
await voir('CATEGORIES', async () => (await api('GET', 'appCategories?filter[platforms]=IOS&exists[parent]=false&limit=50')).data.map((x) => x.id));
await voir('PRIX', async () => (await api('GET', `apps/${APP}/appPriceSchedule`)).data?.id);
await voir('PAYS', async () => (await api('GET', `apps/${APP}/appAvailabilityV2`)).data);
