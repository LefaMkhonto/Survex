// Free, keyless OSM Nominatim reverse geocoding — fine at current volume.
// Coordinates are used transiently for this single lookup and are never
// stored or sent anywhere else.

export type ResolvedLocation = { city: string; suburb: string };

export async function reverseGeocode(
  latitude: number,
  longitude: number,
): Promise<ResolvedLocation | null> {
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${latitude}&lon=${longitude}&zoom=14&addressdetails=1`,
      {
        headers: { Accept: "application/json" },
      },
    );

    if (!res.ok) {
      return null;
    }

    const json = await res.json();
    const address = json?.address ?? {};

    const suburb =
      address.suburb ||
      address.neighbourhood ||
      address.city_district ||
      "";
    const city =
      address.city ||
      address.town ||
      address.village ||
      address.municipality ||
      address.county ||
      "";

    if (!suburb && !city) {
      return null;
    }

    return { city, suburb };
  } catch {
    return null;
  }
}
