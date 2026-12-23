import type { IncomingMessage, ServerResponse } from 'node:http';
import { fetchBoard, UnknownStationError, type Board, type BoardType } from '../server/darwin.ts';

// GET /api/board?station=PAD&type=departures
// Runs as a Vercel function in production and inside Vite in development.

const CACHE_MS = 30_000;
const cache = new Map<string, { board: Promise<Board>; expires: number }>();

function getBoard(apiKey: string, code: string, type: BoardType) {
  const key = `${code}:${type}`;
  const hit = cache.get(key);
  if (hit && hit.expires > Date.now()) return hit.board;
  const board = fetchBoard(apiKey, code, type);
  cache.set(key, { board, expires: Date.now() + CACHE_MS });
  // Don't keep a failure; the next request should try again.
  board.catch(() => cache.delete(key));
  return board;
}

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  const send = (status: number, body: unknown, cacheControl = 'no-store') => {
    res.statusCode = status;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', cacheControl);
    res.end(JSON.stringify(body));
  };

  if (req.method !== 'GET') return send(405, { error: 'Use GET.' });

  const query = new URL(req.url ?? '/', 'http://localhost').searchParams;
  const code = (query.get('station') ?? '').toUpperCase();
  const type = query.get('type') ?? 'departures';
  if (!/^[A-Z]{3}$/.test(code)) return send(400, { error: 'station must be a three-letter code, such as PAD.' });
  if (type !== 'departures' && type !== 'arrivals') return send(400, { error: 'type must be departures or arrivals.' });

  const apiKey = process.env.DARWIN_API_KEY;
  if (!apiKey) return send(503, { error: 'DARWIN_API_KEY is not set. See README.md.' });

  try {
    return send(200, await getBoard(apiKey, code, type), 'public, max-age=0, s-maxage=30');
  } catch (error) {
    if (error instanceof UnknownStationError) return send(404, { error: 'National Rail does not know that station.' });
    console.error('Board request failed:', error instanceof Error ? error.message : error);
    return send(502, { error: 'Live train times are unavailable right now.' });
  }
}
