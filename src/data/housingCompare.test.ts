import assert from 'node:assert/strict';
import test from 'node:test';
import {
  housingAreas,
  housingChange,
  housingShare,
  housingShortName,
  housingValue,
} from './housingCompare.ts';

const bastrop = housingAreas[0];
const williamson = housingAreas[2];
const caldwell = housingAreas[4];

test('November housing figures format without changing the published numbers', () => {
  assert.equal(housingShortName('Bastrop County'), 'Bastrop');
  assert.equal(housingShortName('Austin-Round Rock-San Marcos metro'), 'Metro');
  assert.equal(housingValue('medianPrice', bastrop), '$344,994');
  assert.equal(housingChange('medianPrice', bastrop), '−3.5%');
  assert.equal(housingValue('homesSold', bastrop), '68');
  assert.equal(housingChange('homesSold', bastrop), '−22.7%');
  assert.equal(housingValue('monthsInventory', bastrop), '8.5 mo');
  assert.equal(housingChange('monthsInventory', bastrop), '−1.5 mo');
  assert.equal(housingChange('monthsInventory', williamson), 'unchanged');
  assert.equal(housingValue('medianRent', bastrop), '$1,763');
  assert.equal(housingChange('medianRent', caldwell), '+7.7%');
  assert.equal(housingValue('homesSold', housingAreas[5]), '1,794');
  assert.equal(Math.round(housingShare('medianPrice', bastrop)), 79);
  assert.equal(housingShare('homesSold', housingAreas[5]), 100);
});
