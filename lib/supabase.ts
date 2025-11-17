import 'react-native-url-polyfill/auto';
import { createClient } from '@supabase/supabase-js';
import * as SecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY!;

// SecureStore has a 2048 byte limit. For larger values, we'll use AsyncStorage as fallback
const MAX_SECURE_STORE_SIZE = 2000; // Leave some margin

const getByteSize = (str: string): number => {
  // Calculate UTF-8 byte size
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(str).length;
  }
  if (typeof Buffer !== 'undefined') {
    return Buffer.byteLength(str, 'utf8');
  }
  // Fallback: approximate using string length (not perfect but works for most cases)
  // Most characters are 1-3 bytes in UTF-8, so we use a conservative estimate
  return str.length * 2; // Conservative estimate (assumes 2 bytes per char on average)
};

const ExpoSecureStoreAdapter = {
  getItem: async (key: string): Promise<string | null> => {
    try {
      // Try SecureStore first
      const secureValue = await SecureStore.getItemAsync(key);
      if (secureValue) return secureValue;
      
      // Fallback to AsyncStorage for large values
      const asyncValue = await AsyncStorage.getItem(`secure_${key}`);
      return asyncValue;
    } catch (error) {
      // If SecureStore fails, try AsyncStorage
      try {
        return await AsyncStorage.getItem(`secure_${key}`);
      } catch {
        return null;
      }
    }
  },
  
  setItem: async (key: string, value: string): Promise<void> => {
    const size = getByteSize(value);
    
    if (size <= MAX_SECURE_STORE_SIZE) {
      try {
        // Store in SecureStore if within size limit
        await SecureStore.setItemAsync(key, value);
        // Remove from AsyncStorage if it exists
        await AsyncStorage.removeItem(`secure_${key}`);
      } catch (error) {
        // If SecureStore fails, fallback to AsyncStorage
        console.warn('SecureStore failed, using AsyncStorage fallback:', error);
        await AsyncStorage.setItem(`secure_${key}`, value);
      }
    } else {
      // For large values, use AsyncStorage
      console.warn(`Value for key "${key}" is ${size} bytes, using AsyncStorage instead of SecureStore`);
      await AsyncStorage.setItem(`secure_${key}`, value);
      // Remove from SecureStore if it exists
      try {
        await SecureStore.deleteItemAsync(key);
      } catch {
        // Ignore errors when removing
      }
    }
  },
  
  removeItem: async (key: string): Promise<void> => {
    try {
      await SecureStore.deleteItemAsync(key);
    } catch {
      // Ignore errors
    }
    try {
      await AsyncStorage.removeItem(`secure_${key}`);
    } catch {
      // Ignore errors
    }
  },
};

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    ...(Platform.OS !== 'web' ? { storage: ExpoSecureStoreAdapter } : {}),
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});
