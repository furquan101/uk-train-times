export type Station = { code: string; name: string };

const simplify = (value: string) => value.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9 ]/g, '').trim();

/** Exact codes first, then names that start with the query, then any word that does. */
export function searchStations(stations: Station[], input: string, limit = 8): Station[] {
  const query = simplify(input);
  if (!query) return [];
  const score = ({ code, name }: Station) => {
    const plain = simplify(name);
    if (code.toLowerCase() === query) return 0;
    if (plain.startsWith(query)) return 1;
    if (plain.includes(` ${query}`)) return 2;
    return plain.includes(query) ? 3 : -1;
  };
  return stations
    .map(station => ({ station, rank: score(station) }))
    .filter(({ rank }) => rank >= 0)
    .sort((a, b) => a.rank - b.rank || a.station.name.localeCompare(b.station.name))
    .slice(0, limit)
    .map(({ station }) => station);
}
