import Dexie, { type EntityTable } from 'dexie';

export interface PlayerRecord {
  id: string;
  name: string;
  createdAt: number;
}

export type KcDartsDb = Dexie & {
  players: EntityTable<PlayerRecord, 'id'>;
};

export const db = new Dexie('kc-darts') as KcDartsDb;

// Every schema change must get a NEW version number (with an upgrade step if data
// has to move). Never edit a version that has already shipped, because players'
// browsers would already hold data in the old shape.
db.version(1).stores({
  players: 'id, name', // 'id' is the key; 'name' is indexed
});