// Page d'accueil : barre du haut, onglets « Pour qui », apparition au défilement.
(() => {
  // Liens reçus par e-mail (Supabase renvoie vers l'accueil) : on les envoie vers la bonne page.
  const h = new URLSearchParams(location.hash.slice(1));
  const kind = h.get('type');
  if (kind === 'recovery' || (h.get('error') && /recovery|expired/i.test(h.get('error_description') || ''))) return location.replace('/nouveau-mot-de-passe' + location.hash);
  if (kind === 'signup' || kind === 'email_change' || kind === 'invite') return location.replace('/compte-confirme');
const bar = document.getElementById('top');
  addEventListener('scroll', () => bar.classList.toggle('scrolled', scrollY > 4), { passive: true });
  document.querySelectorAll('.seg button').forEach((b) => b.addEventListener('click', () => {
    document.querySelectorAll('.seg button').forEach((x) => x.setAttribute('aria-selected', x === b));
    document.querySelectorAll('.panel').forEach((p) => p.classList.toggle('on', p.id === b.dataset.p));
  }));
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: .12 });
  document.querySelectorAll('.reveal').forEach((el) => io.observe(el));
})();
