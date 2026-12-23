import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseBoard } from '../server/darwin.ts';
import { searchStations } from '../src/search.ts';

// Made-up services in the shape National Rail sends.
const stop = (name: string, crs: string, st: string, et: string) =>
  `<lt8:callingPoint><lt8:locationName>${name}</lt8:locationName><lt8:crs>${crs}</lt8:crs><lt8:st>${st}</lt8:st><lt8:et>${et}</lt8:et></lt8:callingPoint>`;
const place = (tag: string, name: string) => `<lt5:${tag}><lt4:location><lt4:locationName>${name}</lt4:locationName><lt4:crs>XXX</lt4:crs></lt4:location></lt5:${tag}>`;

const departures = `<soap:Envelope><GetStationBoardResult><lt4:generatedAt>2026-01-01T10:00:00</lt4:generatedAt>
<lt4:locationName>London Paddington</lt4:locationName><lt4:crs>PAD</lt4:crs>
<lt8:trainServices>
<lt8:service><lt4:std>10:15</lt4:std><lt4:etd>On time</lt4:etd><lt4:platform>4</lt4:platform><lt4:operator>Great Western Railway</lt4:operator><lt4:operatorCode>GW</lt4:operatorCode><lt4:serviceType>train</lt4:serviceType><lt4:serviceID>one</lt4:serviceID>${place('origin', 'London Paddington')}${place('destination', 'Bristol Temple Meads')}<lt8:subsequentCallingPoints><lt8:callingPointList>${stop('Reading', 'RDG', '10:39', 'On time')}${stop('Bath Spa', 'BTH', '11:40', '11:45')}</lt8:callingPointList></lt8:subsequentCallingPoints></lt8:service>
<lt8:service><lt4:std>10:20</lt4:std><lt4:etd>Cancelled</lt4:etd><lt4:operator>Great Western Railway</lt4:operator><lt4:isCancelled>true</lt4:isCancelled><lt4:cancelReason>A fault &amp; a delay</lt4:cancelReason><lt4:serviceID>two</lt4:serviceID>${place('origin', 'London Paddington')}${place('destination', 'Oxford')}</lt8:service>
</lt8:trainServices>
<lt8:busServices><lt8:service><lt4:std>10:30</lt4:std><lt4:etd>On time</lt4:etd><lt4:operator>Great Western Railway</lt4:operator><lt4:serviceID>three</lt4:serviceID>${place('origin', 'London Paddington')}${place('destination', 'Slough')}</lt8:service></lt8:busServices>
</GetStationBoardResult></soap:Envelope>`;

test('reads trains, stops and replacement buses from a departure board', () => {
  const board = parseBoard(departures, 'PAD', 'departures');
  assert.equal(board.station, 'London Paddington');
  assert.deepEqual(board.services.map(({ id, kind }) => [id, kind]), [['one', 'train'], ['two', 'train'], ['three', 'bus']]);

  const [train] = board.services;
  assert.equal(train.scheduled, '10:15');
  assert.equal(train.platform, '4');
  assert.equal(train.operator, 'Great Western Railway');
  assert.equal(train.destination, 'Bristol Temple Meads');
  assert.deepEqual(train.stops[1], { name: 'Bath Spa', code: 'BTH', scheduled: '11:40', expected: '11:45' });
});

test('marks cancelled trains and decodes the reason', () => {
  const cancelled = parseBoard(departures, 'PAD', 'departures').services[1];
  assert.equal(cancelled.cancelled, true);
  assert.equal(cancelled.platform, null);
  assert.equal(cancelled.reason, 'A fault & a delay');
  assert.deepEqual(cancelled.stops, []);
});

test('uses arrival times and earlier stops on an arrivals board', () => {
  const xml = departures.replaceAll('lt4:std', 'lt4:sta').replaceAll('lt4:etd', 'lt4:eta').replaceAll('subsequentCallingPoints', 'previousCallingPoints');
  const [train] = parseBoard(xml, 'PAD', 'arrivals').services;
  assert.equal(train.scheduled, '10:15');
  assert.equal(train.expected, 'On time');
  assert.equal(train.stops[0].name, 'Reading');
});

test('returns an empty board when nothing is running', () => {
  assert.deepEqual(parseBoard('<lt4:locationName>Aber</lt4:locationName>', 'ABE', 'departures').services, []);
});

test('ranks an exact code above name matches', () => {
  const stations = [{ code: 'BTH', name: 'Bath Spa' }, { code: 'BAT', name: 'Battle' }, { code: 'OLF', name: 'Oldfield Park Bath' }];
  assert.deepEqual(searchStations(stations, 'bat').map(({ code }) => code), ['BAT', 'BTH', 'OLF']);
  assert.deepEqual(searchStations(stations, '  '), []);
});
