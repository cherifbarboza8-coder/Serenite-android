// Récit en cours, entre « Raconter » et « Publier ». Gardé en mémoire seulement : jamais dans l'adresse ni sur le disque.
export type Draft = { sid?: number; line: string; spot: string; detail: string };
let draft: Draft | null = null;
export const setDraft = (d: Draft | null) => { draft = d; };
export const getDraft = () => draft;
