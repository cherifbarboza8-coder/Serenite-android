// Prépare l'envoi à l'examen (ajoute la version). N'envoie que si ENVOYER=oui. Accord de l'utilisateur le 1/1/2027 à 16:45.
import { api, APP } from './api.mjs';
const v = (await api('GET', `apps/${APP}/appStoreVersions?limit=1`)).data[0];
const etats = async () => (await api('GET', `apps/${APP}/reviewSubmissions?filter[platform]=IOS&limit=10`)).data;
let s = (await etats()).find((x) => ['READY_FOR_REVIEW', 'UNRESOLVED_ISSUES', 'WAITING_FOR_REVIEW', 'IN_REVIEW'].includes(x.attributes.state));
if (!s) s = (await api('POST', 'reviewSubmissions', { data: { type: 'reviewSubmissions', attributes: { platform: 'IOS' }, relationships: { app: { data: { type: 'apps', id: APP } } } } })).data;
console.log('DOSSIER', s.attributes.state);
if (s.attributes.state === 'READY_FOR_REVIEW') {
  const n = (await api('GET', `reviewSubmissions/${s.id}/items`)).data.length;
  if (!n) {
    try {
      await api('POST', 'reviewSubmissionItems', { data: { type: 'reviewSubmissionItems', relationships: { reviewSubmission: { data: { type: 'reviewSubmissions', id: s.id } }, appStoreVersion: { data: { type: 'appStoreVersions', id: v.id } } } } });
      console.log('AJOUT OK');
    } catch (e) { console.log('AJOUT REFUS', e.message, JSON.stringify(e.details ?? '')); }
  } else console.log('AJOUT deja fait');
  const pret = (await api('GET', `reviewSubmissions/${s.id}/items`)).data.length;
  if (process.env.ENVOYER === 'oui' && pret) {
    await api('PATCH', `reviewSubmissions/${s.id}`, { data: { type: 'reviewSubmissions', id: s.id, attributes: { submitted: true } } });
    console.log('ENVOI OK');
  }
}
for (const x of await etats()) console.log('ETAT', x.attributes.state, x.attributes.submittedDate ?? '');
console.log('VERSION', (await api('GET', `appStoreVersions/${v.id}`)).data.attributes.appStoreState);
