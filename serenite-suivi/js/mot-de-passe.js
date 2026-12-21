// Réinitialisation du mot de passe : le lien reçu par e-mail ouvre une session temporaire, puis on enregistre le nouveau mot de passe.
(() => {
  const sb = window.supabase.createClient('https://rnrfenhyrxppzfuaptaj.supabase.co', 'sb_publishable_Ztl-xmkSiIF7KrEtHm_3tA_WoMnHvex', {
    auth: { detectSessionInUrl: true, persistSession: false, flowType: 'implicit' },
  });
  const $ = (id) => document.getElementById(id);
  const fail = (msg) => {
    $('intro').textContent = msg;
    $('form').hidden = true;
  };

  const hash = new URLSearchParams(location.hash.slice(1));
  if (hash.get('error')) return fail('Ce lien n’est plus valable (il expire au bout d’une heure). Redemandez un lien depuis l’appli : « Mot de passe oublié ? ».');

  sb.auth.getSession().then(({ data }) => {
    if (!data.session) return fail('Ouvrez cette page depuis le lien reçu par e-mail. Pour en recevoir un, touchez « Mot de passe oublié ? » dans l’appli.');
    history.replaceState(null, '', location.pathname); // retire le jeton de l’adresse
    $('form').hidden = false;
    $('p1').focus();
  });

  $('form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const p1 = $('p1').value, p2 = $('p2').value;
    $('err').textContent = '';
    if (p1.length < 8) return ($('err').textContent = 'Au moins 8 caractères.');
    if (p1 !== p2) return ($('err').textContent = 'Les deux mots de passe ne sont pas identiques.');
    $('go').disabled = true;
    const { error } = await sb.auth.updateUser({ password: p1 });
    $('go').disabled = false;
    if (error) return ($('err').textContent = /weak|pwned|leaked/i.test(error.message) ? 'Mot de passe trop faible ou déjà divulgué ailleurs. Choisissez-en un autre.' : 'Impossible d’enregistrer. Redemandez un lien depuis l’appli.');
    await sb.auth.signOut();
    $('box').innerHTML = '<div class="mark" aria-hidden="true">✓</div><h1>C’est fait</h1><p>Votre mot de passe est changé. Connectez-vous dans l’appli avec le nouveau.</p><a class="btn" href="/app/">Ouvrir Sérénité</a>';
  });
})();
