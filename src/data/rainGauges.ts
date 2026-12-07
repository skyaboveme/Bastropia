/**
 * LCRA Hydromet rain gauges in or next to Bastrop County.
 * Coordinates are from https://hydromet.lcra.org/api/GetDataForAllSites on Dec. 7, 2026.
 * Paige and McDade have no gauge in that feed.
 * `inCounty` gauges are the ones averaged for the homepage card.
 */
export type RainGauge = {
  id: string;
  name: string;
  town: string;
  lat: number;
  lon: number;
  inCounty: boolean;
};

export const rainGauges: RainGauge[] = [
  { id: '5499', name: 'Colorado River at Bastrop', town: 'Bastrop', lat: 30.10472, lon: -97.31924, inCounty: true },
  { id: '5485', name: 'Lake Bastrop at Sim Gideon', town: 'Bastrop', lat: 30.145, lon: -97.2718, inCounty: true },
  { id: '5489', name: 'Piney Creek near Bastrop', town: 'Bastrop', lat: 30.13102, lon: -97.32088, inCounty: true },
  { id: '5523', name: 'Cedar Creek below Bastrop', town: 'Bastrop', lat: 30.03644, lon: -97.31383, inCounty: true },
  { id: '5521', name: 'Cedar Creek near Bastrop', town: 'Cedar Creek', lat: 30.08257, lon: -97.3907, inCounty: true },
  { id: '5520', name: 'Cedar Creek 3 WSW', town: 'Cedar Creek', lat: 30.07826, lon: -97.55465, inCounty: true },
  { id: '5464', name: 'Wilbarger Creek near Elgin', town: 'Elgin', lat: 30.23183, lon: -97.43269, inCounty: true },
  { id: '5473', name: 'Big Sandy Creek near Elgin', town: 'Elgin', lat: 30.26561, lon: -97.32818, inCounty: true },
  { id: '5461', name: 'Elgin 8 NW', town: 'Elgin', lat: 30.42386, lon: -97.46774, inCounty: false },
  { id: '5541', name: 'Colorado River at Smithville', town: 'Smithville', lat: 30.01204, lon: -97.16217, inCounty: true },
  { id: '5450', name: 'Colorado River near Utley', town: 'Utley', lat: 30.16838, lon: -97.40361, inCounty: true },
  { id: '5522', name: 'Rosanky 1 W', town: 'Rosanky', lat: 29.92941, lon: -97.3105, inCounty: true },
  { id: '5423', name: 'Colorado River near Webberville', town: 'Webberville', lat: 30.229536, lon: -97.517272, inCounty: false },
  { id: '5590', name: 'Giddings 3 WSW', town: 'Giddings', lat: 30.1709, lon: -96.9791, inCounty: false },
];

export const rainGaugeById = new Map(rainGauges.map((gauge) => [gauge.id, gauge]));
