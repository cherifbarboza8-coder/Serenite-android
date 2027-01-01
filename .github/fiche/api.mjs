import { createPrivateKey, sign } from 'node:crypto';
const { ID, ISS, P8 } = process.env;
const b = (o) => Buffer.from(JSON.stringify(o)).toString('base64url'), t = Math.floor(Date.now() / 1000);
const h = b({ alg: 'ES256', kid: ID.trim(), typ: 'JWT' }) + '.' + b({ iss: ISS.trim(), iat: t, exp: t + 1100, aud: 'appstoreconnect-v1' });
const jwt = h + '.' + sign('sha256', Buffer.from(h), { key: createPrivateKey(P8), dsaEncoding: 'ieee-p1363' }).toString('base64url');
export const APP = '6853336233';
export const api = async (method, path, body, v = 'v1') => {
  const r = await fetch(`https://api.appstoreconnect.apple.com/${v}/` + path, { method, headers: { authorization: 'Bearer ' + jwt, 'content-type': 'application/json' }, body: body && JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(`${method} ${path.split('?')[0]} ${r.status} ${j.errors?.map((e) => e.code + ' ' + e.detail).join(' ; ')}`), { details: j.errors?.flatMap((e) => Object.values(e.meta?.associatedErrors ?? {}).flat().map((a) => a.code + ' ' + a.detail)) });
  return j;
};
