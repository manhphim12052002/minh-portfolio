import * as migration_20261205_201539_initial from './20261205_201539_initial';

export const migrations = [
  {
    up: migration_20261205_201539_initial.up,
    down: migration_20261205_201539_initial.down,
    name: '20261205_201539_initial'
  },
];
