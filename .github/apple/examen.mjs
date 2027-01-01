// Envoie la version 28 à l'examen bêta d'Apple (accord donné le 31/12/2026 à 11:07).
// Relancé plus tard : n'envoie rien une 2e fois ; si Apple a accepté, active le lien d'invitation.
import { publicEncrypt, createPrivateKey, sign } from 'node:crypto';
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
const build = (await api('GET', `builds?filter[app]=${APP}&filter[version]=28&limit=1`)).data[0];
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
  // Dépôt public : l'adresse n'est écrite que chiffrée (clé publique ci-dessous).
  const pub = `-----BEGIN PUBLIC KEY-----
MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAun7oAmymfRwZBZ1bJiXn
KU9Yukwfk4V4UYXispz6Av4jN7Y3HMxC33rsqicLBMk80sAR6D/EfCQiwZRBBHJm
AxG1eeBdGGn2TLqNnnHB92mG9XQwB1G7CafpKuUafNw/xWQFeWwzIHTv7N85gaet
mnnOihdzVV1sjLN/uBVJM6ex8O05Lyti2ZEaAcYc7SgFlAt5vIXBSTW2ba/5x0IS
PZnyRPFbseFfKRgAytXQV8KL4qjxlvsmnQX6adtrRLylIVGu8gZKW5JXmP8j+4VS
DpVwO1hnQnKFHSseTZXDUiHWywV0i/UCvS2mruc+L3H/S8Fl09oETmg6wzy33vfG
hQIDAQAB
-----END PUBLIC KEY-----`;
  console.log('Lien chiffré :', publicEncrypt(pub, Buffer.from(p.attributes.publicLink ?? '')).toString('base64'));
  console.log('Lien : actif', p.attributes.publicLinkEnabled, 'limite', p.attributes.publicLinkLimit);
}
