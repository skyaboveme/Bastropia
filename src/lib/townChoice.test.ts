import assert from 'node:assert/strict';
import test from 'node:test';
import { chosenTown, readTown, townFirst } from './townChoice.ts';

test('a hometown is one of the tagged communities, and the county is not a town', () => {
  assert.equal(readTown('Rosanky'), 'Rosanky');
  assert.equal(readTown('Cedar%20Creek'), 'Cedar Creek');
  assert.equal(readTown('Countywide'), '');
  assert.equal(readTown('Bastrop County'), '');
  assert.equal(chosenTown('', 'Elgin'), 'Elgin');
  assert.equal(chosenTown('Paige', 'Elgin'), 'Paige');
});

test('town items stay in order and the rest of the county follows', () => {
  const items = [
    { place: 'Bastrop', id: 'a' },
    { place: 'Elgin', id: 'b' },
    { place: 'Bastrop', id: 'c' },
    { place: 'Smithville', id: 'd' },
  ];
  assert.deepEqual(
    townFirst(items, 'Elgin', (item) => item.place).map((item) => item.id),
    ['b', 'a', 'c', 'd'],
  );
  assert.deepEqual(townFirst(items, '', (item) => item.place), items);
});
