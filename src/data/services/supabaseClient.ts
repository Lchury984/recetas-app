import { createClient } from "@supabase/supabase-js";
import "react-native-url-polyfill/auto";
import AsyncStorage from '@react-native-async-storage/async-storage';

// Obtener credenciales de variables de entorno
const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

// Validar que las credenciales existan
if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
  throw new Error(
    "❌ ERROR: Faltan variables de entorno.\n\n" +
    "Asegúrate de tener un archivo .env con:\n" +
    "- EXPO_PUBLIC_SUPABASE_URL\n" +
    "- EXPO_PUBLIC_SUPABASE_ANON_KEY\n\n" +
    "Revisa .env.example para ver el formato correcto."
  );
}

/**
 * Custom storage adapter para AsyncStorage
 */
const asyncStorageAdapter = {
  getItem: (key: string) => {
    return AsyncStorage.getItem(key);
  },
  setItem: (key: string, value: string) => {
    return AsyncStorage.setItem(key, value);
  },
  removeItem: (key: string) => {
    return AsyncStorage.removeItem(key);
  },
};

/**
 * Crear cliente de Supabase con persistencia
 */
export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    storage: asyncStorageAdapter, // ✅ Usar AsyncStorage
    autoRefreshToken: true,
    persistSession: true, // ✅ Activar persistencia
    detectSessionInUrl: false,
  },
});