// Sur le web, Alert.alert de React Native ne fait rien : on le remplace par les boîtes du navigateur.
import { Alert, AlertButton, Platform } from 'react-native';

if (Platform.OS === 'web' && typeof window !== 'undefined') {
  Alert.alert = (title: string, message?: string, buttons?: AlertButton[]) => {
    const text = [title, message].filter(Boolean).join('\n\n');
    const list = buttons ?? [];
    if (list.length <= 1) {
      window.alert(text);
      list[0]?.onPress?.();
      return;
    }
    const cancel = list.find((b) => b.style === 'cancel');
    const actions = list.filter((b) => b !== cancel);
    if (actions.length === 1) {
      if (window.confirm(text)) actions[0].onPress?.();
      else cancel?.onPress?.();
      return;
    }
    // Plusieurs choix : on les numérote.
    const answer = window.prompt(`${text}\n\n${actions.map((b, i) => `${i + 1}. ${b.text}`).join('\n')}\n\nTapez le numéro de votre choix :`);
    const pick = actions[Number(answer) - 1];
    if (pick) pick.onPress?.();
    else cancel?.onPress?.();
  };
}

// Lien d'invitation Ensemble (…/app/ensemble?code=XXXX-XXXX) : on garde le code le temps de se connecter.
if (Platform.OS === 'web' && typeof window !== 'undefined' && window.location.pathname.endsWith('/ensemble')) {
  const code = new URLSearchParams(window.location.search).get('code');
  if (code && /^[0-9a-z-]{8,12}$/i.test(code)) try { window.localStorage.setItem('serenite.parrainage', code.toUpperCase()); } catch {}
}
