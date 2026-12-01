import { ROUEN } from "../geocode";

export const CENTER = ROUEN;
/** Rayon de suivi autour de Rouen (km). */
export const RADIUS_KM = 30;

/** Distance à vol d'oiseau (formule de haversine), en km. */
export function distanceKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat), dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.min(1, Math.sqrt(h)));
}

export const distanceFromCenter = (p: { lat: number; lng: number }) => Math.round(distanceKm({ lat: CENTER.lat, lng: CENTER.lon }, p) * 10) / 10;

/**
 * Lambert-93 (EPSG:2154, coordonnées fournies par Sirene) → latitude / longitude (WGS 84).
 * Projection conique conforme de Lambert, ellipsoïde GRS 80 (l'écart avec WGS 84 est de quelques millimètres).
 */
export function lambert93ToWgs84(x: number, y: number): { lat: number; lng: number } {
  const a = 6378137, f = 1 / 298.257222101, e = Math.sqrt(f * (2 - f));
  const phi0 = (46.5 * Math.PI) / 180, lam0 = (3 * Math.PI) / 180, phi1 = (44 * Math.PI) / 180, phi2 = (49 * Math.PI) / 180;
  const X0 = 700000, Y0 = 6600000;
  const m = (p: number) => Math.cos(p) / Math.sqrt(1 - e * e * Math.sin(p) ** 2);
  const t = (p: number) => Math.tan(Math.PI / 4 - p / 2) / Math.pow((1 - e * Math.sin(p)) / (1 + e * Math.sin(p)), e / 2);
  const n = (Math.log(m(phi1)) - Math.log(m(phi2))) / (Math.log(t(phi1)) - Math.log(t(phi2)));
  const F = m(phi1) / (n * Math.pow(t(phi1), n));
  const rho0 = a * F * Math.pow(t(phi0), n);
  const dx = x - X0, dy = rho0 - (y - Y0);
  const rho = Math.sign(n) * Math.sqrt(dx * dx + dy * dy);
  const theta = Math.atan2(Math.sign(n) * dx, Math.sign(n) * dy);
  const tt = Math.pow(rho / (a * F), 1 / n);
  let phi = Math.PI / 2 - 2 * Math.atan(tt);
  for (let i = 0; i < 12; i++) phi = Math.PI / 2 - 2 * Math.atan(tt * Math.pow((1 - e * Math.sin(phi)) / (1 + e * Math.sin(phi)), e / 2));
  return { lat: (phi * 180) / Math.PI, lng: ((theta / n + lam0) * 180) / Math.PI };
}
