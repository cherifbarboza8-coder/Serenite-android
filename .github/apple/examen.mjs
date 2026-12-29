// Envoie la version 27 à l'examen bêta d'Apple (accord donné le 29/12/2026 à 14:09).
// Relancé plus tard : n'envoie rien une 2e fois ; si Apple a accepté, active le lien d'invitation.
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
const build = (await api('GET', `builds?filter[app]=${APP}&filter[version]=27&limit=1`)).data[0];
const g = (await api('GET', `betaGroups?filter[app]=${APP}`)).data.find((x) => x.attributes.name === 'Testeurs iPhone');
const f = (await api('GET', `apps/${APP}/betaAppReviewDetail`)).data.attributes;
const vides = ['contactFirstName', 'contactLastName', 'contactPhone', 'contactEmail', 'demoAccountName', 'demoAccountPassword', 'notes'].filter((k) => !f[k]);
if (build?.attributes.processingState !== 'VALID' || !g || vides.length) throw new Error('Pas prêt : ' + vides.join(', '));

const dans = (await api('GET', `betaGroups/${g.id}/relationships/builds`)).data.some((x) => x.id === build.id);
if (!dans) await api('POST', `betaGroups/${g.id}/relationships/builds`, [{ type: 'builds', id: build.id }]);
console.log('Version dans le groupe : OK');

const lire = async () => (await api('GET', `betaAppReviewSubmissions?filter[build]=${build.id}`)).data[0];
let s = await lire();
if (!s) {
  await api('POST', 'betaAppReviewSubmissions', { type: 'betaAppReviewSubmissions', relationships: { build: { data: { type: 'builds', id: build.id } } } });
  s = await lire();
}
console.log('Examen :', s?.attributes.betaReviewState, s?.attributes.submittedDate ?? '');
const d = (await api('GET', `builds/${build.id}/buildBetaDetail`)).data.attributes;
console.log('État pour les testeurs :', d.externalBuildState);

if (s?.attributes.betaReviewState === 'APPROVED') {
  const p = g.attributes.publicLinkEnabled ? g : (await api('PATCH', `betaGroups/${g.id}`, { type: 'betaGroups', id: g.id, attributes: { publicLinkEnabled: true, publicLinkLimitEnabled: true, publicLinkLimit: 100 } })).data;
  console.log('Lien : actif', p.attributes.publicLinkEnabled, 'limite', p.attributes.publicLinkLimit);
}
