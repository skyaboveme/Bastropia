import assert from 'node:assert/strict';
import test from 'node:test';
import { chosenTown, itemMatchesTown, myBastropiaTowns, readTown, townChipLabel, townFirst, townFirstMatch } from './townChoice.ts';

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

test('the homepage picker lists the nine My Bastropia towns', () => {
  assert.deepEqual([...myBastropiaTowns], [
    'Bastrop',
    'Elgin',
    'Smithville',
    'Cedar Creek',
    'Paige',
    'McDade',
    'Red Rock',
    'Rosanky',
    'Wyldwood',
  ]);
  assert.equal(townChipLabel('Wyldwood'), 'Wyldwood / other');
  assert.equal(itemMatchesTown('Smithville', { place: 'Countywide', title: 'Smithville council meets Tuesday' }), true);
  assert.equal(itemMatchesTown('Elgin', { place: 'Bastrop', tags: ['Elgin'] }), true);
  assert.deepEqual(
    townFirstMatch(
      [
        { id: 'a', place: 'Bastrop', title: 'Bastrop notes' },
        { id: 'b', place: 'Countywide', title: 'Smithville parade' },
      ],
      'Smithville',
      (item) => item,
    ).map((item) => item.id),
    ['b', 'a'],
  );
});
