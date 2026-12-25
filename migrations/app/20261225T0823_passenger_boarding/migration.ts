#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/467f3c5c00280c5fd3a6709e7965e25eebd349ae6beca2360633baf8213a09ce/contract';
import startContract from '../../snapshots/467f3c5c00280c5fd3a6709e7965e25eebd349ae6beca2360633baf8213a09ce/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/d5056642e43d5b3766c0d48459803924aedc135d1e3bc957a517c68c8cb9f1b2/contract';
import endContract from '../../snapshots/d5056642e43d5b3766c0d48459803924aedc135d1e3bc957a517c68c8cb9f1b2/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, fn, primaryKey } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        schema: 'public',
        table: 'BoardingEvent',
        columns: [
          col('createdAt', 'timestamptz', {
            notNull: true,
            default: fn('now()'),
            codecRef: { codecId: 'pg/timestamptz-string@1' },
          }),
          col('departureId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('operator', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('passengerId', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('snapshot', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('state', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createIndex({
        schema: 'public',
        table: 'BoardingEvent',
        index: 'BoardingEvent_departureId_idx_24d39b35',
        columns: ['departureId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'BoardingEvent',
        index: 'BoardingEvent_departureId_passengerId_id_idx_aca1f6da',
        columns: ['departureId', 'passengerId', 'id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'BoardingEvent',
        index: 'BoardingEvent_passengerId_idx_21958ace',
        columns: ['passengerId'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'BoardingEvent',
        foreignKey: {
          name: 'BoardingEvent_departureId_fkey',
          columns: ['departureId'],
          references: { schema: 'public', table: 'Departure', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'BoardingEvent',
        foreignKey: {
          name: 'BoardingEvent_passengerId_fkey',
          columns: ['passengerId'],
          references: { schema: 'public', table: 'Passenger', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
