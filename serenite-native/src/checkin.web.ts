import { t } from './i18n';
// Version web du rappel « Bien arrivé·e ? » : notification du navigateur tant que la page reste ouverte.
let timer: ReturnType<typeof setTimeout> | null = null;

export async function scheduleCheckin(minutes: number) {
  if (typeof Notification === 'undefined') return false;
  const perm = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
  if (perm !== 'granted') return false;
  await cancelCheckin();
  timer = setTimeout(() => {
    new Notification(t('Bien arrivé·e ?'), { body: t('Confirme ton arrivée dans Sérénité : ton proche sera rassuré.') });
  }, minutes * 60 * 1000);
  return true;
}

export async function cancelCheckin() {
  if (timer) clearTimeout(timer);
  timer = null;
}
