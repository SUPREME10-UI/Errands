const apiKey = import.meta.env.VITE_FIREBASE_API_KEY;

export const isDemoMode = !apiKey
  || apiKey.includes('YOUR_API_KEY')
  || apiKey.includes('demo-api-key-safe-placeholder');

export const isDemoUser = user => isDemoMode || Boolean(user?.uid?.startsWith('demo-'));
