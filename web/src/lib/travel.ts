export type Point = { lat: number; lng: number };

export function distanceKm(a: Point, b: Point) {
  const r = (d: number) => d * Math.PI / 180;
  const h = Math.sin(r(b.lat - a.lat) / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(r(b.lng - a.lng) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}
/**
 * Free travel estimate, worked out on our own server so addresses go to nobody else.
 * Straight-line distance x 1.35 for real roads, at typical city speeds, plus 5 minutes to set off.
 */
export function travelMinutes(from: Point, to: Point) {
  const km = distanceKm(from, to) * 1.35;
  const speed = km < 3 ? 15 : km < 10 ? 20 : 30;
  return Math.min(600, Math.max(5, Math.round(km / speed * 60) + 5));
}
