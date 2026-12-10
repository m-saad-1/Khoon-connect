export const PESHAWAR_AREA_NAMES = [
  "Hayatabad",
  "University Town",
  "Saddar",
  "Gulbahar",
  "Warsak Road",
  "Ring Road",
  "Board Bazaar",
  "Tehkal",
  "Dalazak Road",
  "Charsadda Road",
] as const;

export type PeshawarArea = (typeof PESHAWAR_AREA_NAMES)[number];

export const PESHAWAR_AREA_COORDINATES: Record<
  PeshawarArea,
  { latitude: number; longitude: number }
> = {
  Hayatabad: { latitude: 33.994, longitude: 71.444 },
  "University Town": { latitude: 33.999, longitude: 71.491 },
  Saddar: { latitude: 34.002, longitude: 71.56 },
  Gulbahar: { latitude: 34.025, longitude: 71.57 },
  "Warsak Road": { latitude: 34.046, longitude: 71.523 },
  "Ring Road": { latitude: 33.997, longitude: 71.535 },
  "Board Bazaar": { latitude: 34.003, longitude: 71.469 },
  Tehkal: { latitude: 34.01, longitude: 71.489 },
  "Dalazak Road": { latitude: 34.02, longitude: 71.602 },
  "Charsadda Road": { latitude: 34.037, longitude: 71.544 },
};
