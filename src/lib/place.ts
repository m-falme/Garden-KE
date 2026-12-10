const OUTSIDE_NAIROBI: Record<string, string> = {
  Machakos: "Machakos",
  Naivasha: "Nakuru",
  Nanyuki: "Laikipia",
};

/** Neighbourhoods stay "Karen, Nairobi". Towns outside Nairobi keep their county. */
export function formatPlace(area: string): string {
  if (area in OUTSIDE_NAIROBI) return area;
  return `${area}, Nairobi`;
}

export function placeRegion(area: string): string {
  return OUTSIDE_NAIROBI[area] ?? "Nairobi";
}
