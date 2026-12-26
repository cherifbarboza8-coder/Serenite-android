import type { Session } from '@supabase/supabase-js';
import { createContext, ReactNode, useContext, useEffect, useState } from 'react';
import { openFamily } from './famille';
import { supabase } from './supabase';

type Ctx = { session: Session | null | undefined; name: string; setName: (n: string) => void };
const SessionContext = createContext<Ctx>({ session: undefined, name: '', setName: () => {} });

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [name, setName] = useState('');

  useEffect(() => {
    // Test automatique sur émulateur uniquement : session fictive, sans aucun droit sur la base.
    if (process.env.EXPO_PUBLIC_E2E === '1') {
      setSession({ user: { id: '00000000-0000-0000-0000-000000000001', email: 'test@test', user_metadata: { display_name: 'Test' } } } as unknown as Session);
      return;
    }
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => { if (session !== undefined) openFamily(session?.user); }, [session?.user.id, session === undefined]);

  useEffect(() => {
    if (!session) return;
    setName((session.user.user_metadata?.display_name as string) ?? '');
    supabase
      .from('profiles')
      .select('display_name')
      .eq('id', session.user.id)
      .maybeSingle()
      .then(({ data }) => data?.display_name && setName(data.display_name));
  }, [session?.user.id]);

  return <SessionContext.Provider value={{ session, name, setName }}>{children}</SessionContext.Provider>;
}

export const useSession = () => useContext(SessionContext);
