import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';

if (!supabaseUrl || !supabaseAnonKey) {
  // eslint-disable-next-line no-console
  console.warn(
    '[supabase] Missing EXPO_PUBLIC_SUPABASE_URL or EXPO_PUBLIC_SUPABASE_ANON_KEY. ' +
      'Copy .env.example to .env and fill in your project credentials.',
  );
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

export type Database = {
  profiles: {
    id: string;
    display_name: string | null;
    email: string | null;
    phone: string | null;
    created_at: string;
  };
  conversations: {
    id: string;
    created_at: string;
    created_by: string;
  };
  conversation_members: {
    conversation_id: string;
    user_id: string;
    joined_at: string;
  };
  messages: {
    id: string;
    conversation_id: string;
    sender_id: string;
    content: string;
    is_anonymous: boolean;
    created_at: string;
  };
};
