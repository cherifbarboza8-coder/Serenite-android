import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { AppState } from 'react-native';
import { SUPABASE_KEY, SUPABASE_URL } from './config';

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

// Rafraîchit la session seulement quand l'appli est au premier plan.
AppState.addEventListener('change', (state) => {
  if (state === 'active') supabase.auth.startAutoRefresh();
  else supabase.auth.stopAutoRefresh();
});

export type Trip = {
  id: string;
  share_token: string;
  traveler_name: string | null;
  contact_name: string | null;
  destination_label: string | null;
  dest_lat: number | null;
  dest_lng: number | null;
  status: 'active' | 'arrived' | 'stopped';
  transport?: string;
  started_at: string;
  ended_at: string | null;
  last_lat: number | null;
  last_lng: number | null;
  last_at: string | null;
};

export type Incident = {
  id: string;
  category: string;
  description: string | null;
  line?: string | null;
  station?: string | null;
  lat: number;
  lng: number;
  created_at: string;
};
