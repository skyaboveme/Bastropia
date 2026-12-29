import assert from 'node:assert/strict';
import test from 'node:test';
import { categoryFromPercents, parseKbdi, parseUsdm } from './drought.ts';
import { waterProviders } from '../data/water-restrictions.ts';

test('USDM percents pick the worst category covering any of the county', () => {
  const reading = parseUsdm([
    {
      mapDate: '2026-12-22T00:00:00',
      validStart: '2026-12-22T00:00:00',
      validEnd: '2026-12-28T23:59:59',
      none: 0,
      d0: 100,
      d1: 100,
      d2: 0,
      d3: 0,
      d4: 0,
    },
  ]);
  assert.equal(reading?.category, 'D1');
  assert.equal(reading?.label, 'D1 Moderate Drought');
  assert.equal(categoryFromPercents({ none: 100, d0: 0, d1: 0, d2: 0, d3: 0, d4: 0 }), 'None');
});

test('KBDI county attributes parse from the TAMU feature layer', () => {
  const reading = parseKbdi({
    features: [{ attributes: { NAME: 'Bastrop', KBDI_MEAN: 462.23, KBDI_MAX: 541, KBDI_MIN: 279, DATE: '12-29-2026' } }],
  });
  assert.equal(reading?.max, 541);
  assert.equal(reading?.date, '12-29-2026');
});

test('water providers only carry a stage when a source and check date are present', () => {
  for (const provider of waterProviders) {
    assert.ok(provider.sourceUrl.startsWith('https://'));
    assert.match(provider.checked, /^\d{4}-\d{2}-\d{2}$/);
    if (provider.stage) assert.ok(provider.note.length > 20);
  }
  assert.equal(waterProviders.find((item) => item.id === 'elgin')?.stage, null);
  assert.equal(waterProviders.find((item) => item.id === 'aqua')?.stage, 'No drought restrictions');
});
