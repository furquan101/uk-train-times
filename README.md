# UK Train Times

Live departures and arrivals for train stations in Great Britain. This is the
bare-bones, open source version of
[traintimesuk.co.uk](https://www.traintimesuk.co.uk): station search, a live
board and each train's stops.

## Run it

You need Node.js 22.18 or newer and a free National Rail token.

1. Register for [OpenLDBWS](https://realtime.nationalrail.co.uk/OpenLDBWSRegistration/).
2. Run:

```bash
npm install
cp .env.example .env.local
npm run dev
```

Add the token to `.env.local` as `DARWIN_API_KEY`. It stays on the server and is
never sent to the browser.

## How it works

- `server/darwin.ts` asks National Rail for a board and turns its XML into JSON.
- `api/board.ts` serves that at `/api/board?station=PAD&type=departures`, with a
  30-second cache. Vite runs it in development; Vercel runs it as a function.
- `src/` is a small React app that refreshes the board every minute.
- `src/stations.json` lists station names and three-letter codes.

## Deploy

Import the repo into Vercel and add `DARWIN_API_KEY` as an environment variable.
The API has no rate limiting of its own, so add some before you share a busy
site: every uncached board uses your National Rail allowance.

## Test

```bash
npm test
npm run build
```

## Licence

The code is [MIT](LICENSE). Train data belongs to National Rail Enquiries and
comes with its own terms, including keeping the "Powered by National Rail
Enquiries" credit on the page.
