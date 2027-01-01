// Lit l'adresse d'invitation chez Apple au moment de l'essai : elle n'est jamais écrite dans ce dépôt public.
import { createPrivateKey, sign } from 'node:crypto';
import { writeFileSync } from 'node:fs';
const { ID, ISS, P8 } = process.env;
const b = (o) => Buffer.from(JSON.stringify(o)).toString('base64url'), t = Math.floor(Date.now() / 1000);
const h = b({ alg: 'ES256', kid: ID.trim(), typ: 'JWT' }) + '.' + b({ iss: ISS.trim(), iat: t, exp: t + 600, aud: 'appstoreconnect-v1' });
const jwt = h + '.' + sign('sha256', Buffer.from(h), { key: createPrivateKey(P8), dsaEncoding: 'ieee-p1363' }).toString('base64url');
const r = await fetch('https://api.appstoreconnect.apple.com/v1/betaGroups?filter[app]=6853336233', { headers: { authorization: 'Bearer ' + jwt } });
const lien = (await r.json()).data.find((x) => x.attributes.name === 'Testeurs iPhone').attributes.publicLink;
console.log('::add-mask::' + lien); console.log('::add-mask::' + lien.split('/').pop());
writeFileSync(process.env.RUNNER_TEMP + '/lien', lien);
