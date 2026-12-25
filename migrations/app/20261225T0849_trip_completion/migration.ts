#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/7f12f410d87a7001b61fc01f37f1a048116dfb3dddff1587d47a22ca4bd08704/contract';
import endContract from '../../snapshots/7f12f410d87a7001b61fc01f37f1a048116dfb3dddff1587d47a22ca4bd08704/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/d5056642e43d5b3766c0d48459803924aedc135d1e3bc957a517c68c8cb9f1b2/contract';
import startContract from '../../snapshots/d5056642e43d5b3766c0d48459803924aedc135d1e3bc957a517c68c8cb9f1b2/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, fn, lit, primaryKey } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        schema: 'public',
        table: 'TripLog',
        columns: [
          col('author', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('changedBookings', 'text', {
            notNull: true,
            default: lit('[]'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('createdAt', 'timestamptz', {
            notNull: true,
            default: fn('now()'),
            codecRef: { codecId: 'pg/timestamptz-string@1' },
          }),
          col('departureId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('detail', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('kind', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createIndex({
        schema: 'public',
        table: 'TripLog',
        index: 'TripLog_departureId_id_idx_5bf54b94',
        columns: ['departureId', 'id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'TripLog',
        index: 'TripLog_departureId_idx_24d39b35',
        columns: ['departureId'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'TripLog',
        foreignKey: {
          name: 'TripLog_departureId_fkey',
          columns: ['departureId'],
          references: { schema: 'public', table: 'Departure', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
