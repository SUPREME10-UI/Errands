const reverseGeocodeCache = new Map();
let reverseGeocodeQueue = Promise.resolve();
let lastReverseGeocodeAt = 0;

export function lookupOpenStreetMapLocation(latitude, longitude) {
  const cacheKey = `${latitude.toFixed(5)},${longitude.toFixed(5)}`;
  if (reverseGeocodeCache.has(cacheKey)) {
    return Promise.resolve(reverseGeocodeCache.get(cacheKey));
  }

  const lookup = reverseGeocodeQueue.then(async () => {
    if (reverseGeocodeCache.has(cacheKey)) return reverseGeocodeCache.get(cacheKey);

    const wait = Math.max(0, 1000 - (Date.now() - lastReverseGeocodeAt));
    if (wait) await new Promise(resolve => setTimeout(resolve, wait));
    lastReverseGeocodeAt = Date.now();

    const query = new URLSearchParams({
      format: 'jsonv2',
      lat: String(latitude),
      lon: String(longitude),
      zoom: '18',
      addressdetails: '1'
    });
    const response = await fetch(`https://nominatim.openstreetmap.org/reverse?${query}`, {
      headers: {
        Accept: 'application/json',
        'Accept-Language': 'en',
        'User-Agent': 'RunMyErrand/1.0 (location lookup)'
      },
      signal: AbortSignal.timeout(10000)
    });
    if (!response.ok) {
      throw new Error(`OpenStreetMap location lookup failed with status ${response.status}.`);
    }

    const result = await response.json();
    if (typeof result.display_name !== 'string' || !result.display_name.trim()) {
      throw new Error('No nearby place name was found.');
    }

    const displayName = result.display_name.trim();
    if (reverseGeocodeCache.size >= 500) {
      reverseGeocodeCache.delete(reverseGeocodeCache.keys().next().value);
    }
    reverseGeocodeCache.set(cacheKey, displayName);
    return displayName;
  });
  reverseGeocodeQueue = lookup.catch(() => undefined);
  return lookup;
}
