import { useEffect, useState } from 'react';
import { Link, NavLink, useParams } from 'react-router-dom';
import type { Board, BoardType, Service } from '../server/darwin.ts';
import stations from './stations.json';

const REFRESH_MS = 60_000;

type State = { key: string; board: Board | null; error: string | null };

function useBoard(code: string, type: BoardType) {
  const key = `${code}:${type}`;
  const [state, setState] = useState<State>({ key, board: null, error: null });

  useEffect(() => {
    const controller = new AbortController();
    const load = async () => {
      try {
        const response = await fetch(`/api/board?station=${encodeURIComponent(code)}&type=${type}`, { signal: controller.signal });
        const body = await response.json();
        if (!response.ok) throw new Error(body.error);
        setState({ key, board: body, error: null });
      } catch (error) {
        if (controller.signal.aborted) return;
        const message = error instanceof Error && error.message ? error.message : 'Could not load train times.';
        // Keep showing the last board if a refresh fails.
        setState(previous => ({ key, board: previous.key === key ? previous.board : null, error: message }));
      }
    };
    void load();
    const timer = setInterval(() => {
      if (!document.hidden) void load();
    }, REFRESH_MS);
    return () => {
      controller.abort();
      clearInterval(timer);
    };
  }, [code, type, key]);

  // Ignore the previous station's board while the next one loads.
  return state.key === key ? state : { key, board: null, error: null };
}

function Row({ service, type }: { service: Service; type: BoardType }) {
  const status = service.cancelled ? 'Cancelled' : service.expected || 'No report';
  const tone = status === 'On time' ? 'good' : status === 'No report' ? '' : 'bad';
  return (
    <li className="service">
      <details>
        <summary>
          <time>{service.scheduled}</time>
          <span className="place">
            <strong>{type === 'departures' ? service.destination : service.origin}</strong>
            <small>{service.kind === 'bus' ? 'Replacement bus · ' : ''}{service.operator}</small>
          </span>
          <span className="platform">{service.platform ? `Plat ${service.platform}` : ''}</span>
          <span className={`status ${tone}`}>{/^\d/.test(status) ? `Exp ${status}` : status}</span>
        </summary>
        {service.reason && <p>{service.reason}</p>}
        {service.stops.length > 0 ? (
          <ol>
            {service.stops.map((stop, index) => (
              <li key={`${stop.code}-${index}`}>
                <time>{stop.scheduled}</time> {stop.name}
                {stop.expected && stop.expected !== 'On time' && <small> {stop.expected}</small>}
              </li>
            ))}
          </ol>
        ) : (
          <p>No stops listed.</p>
        )}
      </details>
    </li>
  );
}

export function BoardPage({ type }: { type: BoardType }) {
  const code = (useParams().code ?? '').toUpperCase();
  const { board, error } = useBoard(code, type);
  const name = stations.find(station => station.code === code)?.name ?? board?.station ?? code;

  useEffect(() => {
    document.title = `${name} ${type} | UK Train Times`;
  }, [name, type]);

  return (
    <main>
      <Link to="/">← All stations</Link>
      <h1>{name}</h1>
      <nav aria-label="Board">
        <NavLink end to={`/station/${code}`}>Departures</NavLink>
        <NavLink to={`/station/${code}/arrivals`}>Arrivals</NavLink>
      </nav>
      {error && <p role="alert">{error}</p>}
      {!board && !error && <p role="status">Loading…</p>}
      {board && board.services.length === 0 && <p role="status">No {type} in the next two hours.</p>}
      {board && (
        <ul className="board">
          {board.services.map((service, index) => <Row key={service.id || index} service={service} type={type} />)}
        </ul>
      )}
    </main>
  );
}
