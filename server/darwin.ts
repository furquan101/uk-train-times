// Client for National Rail's Live Departure Boards service (OpenLDBWS).
// It speaks SOAP, so this builds the request and turns the XML into plain JSON.

const ENDPOINT = 'https://lite.realtime.nationalrail.co.uk/OpenLDBWS/ldb12.asmx';
const TIMEOUT_MS = 8000;

export type BoardType = 'departures' | 'arrivals';

export type Stop = {
  name: string;
  code: string;
  scheduled: string;
  /** "On time", "Delayed", "Cancelled" or a new time such as "14:05". */
  expected: string;
};

export type Service = {
  id: string;
  kind: 'train' | 'bus';
  scheduled: string;
  expected: string;
  platform: string | null;
  operator: string;
  origin: string;
  destination: string;
  cancelled: boolean;
  /** Why the service is late or cancelled, when National Rail says. */
  reason: string | null;
  /** Later stops for departures, earlier stops for arrivals. */
  stops: Stop[];
};

export type Board = {
  code: string;
  station: string;
  type: BoardType;
  services: Service[];
};

export class UnknownStationError extends Error {}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

function decode(text: string) {
  return text.replace(/&(#x?[\da-f]+|\w+);/gi, (whole, name: string) => {
    if (name[0] !== '#') return ENTITIES[name] ?? whole;
    const isHex = name[1]?.toLowerCase() === 'x';
    const point = parseInt(name.slice(isHex ? 2 : 1), isHex ? 16 : 10);
    return point >= 0 && point <= 0x10ffff ? String.fromCodePoint(point) : whole;
  });
}

/** Contents of every <tag>, whatever its namespace prefix (lt4:, lt8: ...). */
function blocks(xml: string, tag: string): string[] {
  const pattern = new RegExp(`<(?:\\w+:)?${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</(?:\\w+:)?${tag}>`, 'g');
  return Array.from(xml.matchAll(pattern), match => match[1]);
}

function text(xml: string, tag: string): string {
  const [inner = ''] = blocks(xml, tag);
  // Reasons can contain markup, so drop any tags left inside.
  return decode(inner.replace(/<[^>]*>/g, '')).trim();
}

const placeNames = (xml: string) => blocks(xml, 'location').map(place => text(place, 'locationName')).join(' & ');

function parseService(xml: string, kind: Service['kind'], type: BoardType): Service {
  const isDeparture = type === 'departures';
  const expected = text(xml, isDeparture ? 'etd' : 'eta');
  const cancelled = text(xml, 'isCancelled') === 'true' || expected === 'Cancelled';
  const [stopsXml = ''] = blocks(xml, isDeparture ? 'subsequentCallingPoints' : 'previousCallingPoints');
  // Read the service's own fields without its stops, which reuse some tag names.
  const own = stopsXml ? xml.replace(stopsXml, '') : xml;

  return {
    id: text(own, 'serviceID'),
    kind,
    scheduled: text(own, isDeparture ? 'std' : 'sta'),
    expected,
    platform: text(own, 'platform') || null,
    operator: text(own, 'operator'),
    origin: placeNames(blocks(own, 'origin')[0] ?? ''),
    destination: placeNames(blocks(own, 'destination')[0] ?? ''),
    cancelled,
    reason: text(own, 'cancelReason') || text(own, 'delayReason') || null,
    stops: blocks(stopsXml, 'callingPoint').map(stop => ({
      name: text(stop, 'locationName'),
      code: text(stop, 'crs'),
      scheduled: text(stop, 'st'),
      expected: text(stop, 'at') || text(stop, 'et'),
    })),
  };
}

export function parseBoard(xml: string, code: string, type: BoardType): Board {
  const read = (container: string, kind: Service['kind']) =>
    blocks(blocks(xml, container)[0] ?? '', 'service').map(service => parseService(service, kind, type));
  return {
    code,
    // The board's own name is the first locationName in the response.
    station: text(xml, 'locationName') || code,
    type,
    services: [...read('trainServices', 'train'), ...read('busServices', 'bus')],
  };
}

function buildRequest(apiKey: string, code: string, type: BoardType, rows: number) {
  const request = type === 'departures' ? 'GetDepBoardWithDetailsRequest' : 'GetArrBoardWithDetailsRequest';
  const token = apiKey.replace(/[<&]/g, char => (char === '<' ? '&lt;' : '&amp;'));
  return `<?xml version="1.0"?>
<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/" xmlns:ldb="http://thalesgroup.com/RTTI/2021-11-01/ldb/" xmlns:tok="http://thalesgroup.com/RTTI/2013-11-28/Token/types">
  <soap:Header><tok:AccessToken><tok:TokenValue>${token}</tok:TokenValue></tok:AccessToken></soap:Header>
  <soap:Body><ldb:${request}><ldb:numRows>${rows}</ldb:numRows><ldb:crs>${code}</ldb:crs></ldb:${request}></soap:Body>
</soap:Envelope>`;
}

export async function fetchBoard(apiKey: string, code: string, type: BoardType, rows = 10): Promise<Board> {
  const response = await fetch(ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'text/xml; charset=utf-8' },
    body: buildRequest(apiKey, code, type, rows),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const xml = await response.text();
  if (!response.ok) {
    if (/invalid crs/i.test(xml)) throw new UnknownStationError(code);
    throw new Error(`National Rail returned HTTP ${response.status}`);
  }
  return parseBoard(xml, code, type);
}
