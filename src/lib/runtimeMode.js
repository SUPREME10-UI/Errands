const apiKey = import.meta.env.VITE_FIREBASE_API_KEY;
const hasPlaceholderKey = !apiKey
  || apiKey.includes('YOUR_API_KEY')
  || apiKey.includes('demo-api-key-safe-placeholder');

// Fail closed in production builds unless demo mode is explicitly opted into.
const demoAllowedInBuild = !import.meta.env.PROD || import.meta.env.VITE_ENABLE_DEMO_MODE === 'true';

export const isDemoMode = demoAllowedInBuild && hasPlaceholderKey;

export const isDemoUser = user => isDemoMode || Boolean(user?.uid?.startsWith('demo-'));
