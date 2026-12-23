import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { searchStations } from './search.ts';
import stations from './stations.json';

const POPULAR = ['PAD', 'KGX', 'EUS', 'MAN', 'BHM', 'LDS', 'EDB', 'GLC'];

export function HomePage() {
  const [query, setQuery] = useState('');
  const navigate = useNavigate();
  const matches = searchStations(stations, query);
  const shown = query.trim() ? matches : stations.filter(({ code }) => POPULAR.includes(code));

  useEffect(() => {
    document.title = 'UK Train Times';
  }, []);

  const openFirst = (event: FormEvent) => {
    event.preventDefault();
    if (matches[0]) navigate(`/station/${matches[0].code}`);
  };

  return (
    <main>
      <h1>UK Train Times</h1>
      <form role="search" onSubmit={openFirst}>
        <label htmlFor="station">Find a station</label>
        <input
          id="station"
          type="search"
          autoComplete="off"
          placeholder="Station name or code"
          value={query}
          onChange={event => setQuery(event.target.value)}
        />
      </form>
      <h2>{query.trim() ? 'Matching stations' : 'Popular stations'}</h2>
      {shown.length === 0 && <p role="status">No stations match “{query.trim()}”.</p>}
      <ul className="stations">
        {shown.map(({ code, name }) => (
          <li key={code}>
            <Link to={`/station/${code}`}>
              {name} <span>{code}</span>
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
