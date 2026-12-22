/** Départ Ensemble affiché à l'écran en ce moment (son alerte est alors inutile). */
export const viewed: { url: string | null } = { url: null };

/** Une alerte ne peut ouvrir que l'onglet Ensemble ou un départ. */
export const safeUrl = (u: unknown): string | null => (typeof u === 'string' && /^\/ensemble(\/[0-9a-f-]{36})?$/.test(u) ? u : null);

/** install : iPhone, le site doit d'abord être ajouté à l'écran d'accueil. */
export type PushStatus = 'on' | 'off' | 'denied' | 'install' | 'unsupported';
