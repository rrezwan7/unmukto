#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/73d89c94ae881e3a73a7123d0968593c3202e9d2fbc6e0aa58ff5eda09406f91/contract';
import startContract from '../../snapshots/73d89c94ae881e3a73a7123d0968593c3202e9d2fbc6e0aa58ff5eda09406f91/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/99eebb14d79746b05a7b9af953756fc83d9e9f3490db60a721da58458cb40f54/contract';
import endContract from '../../snapshots/99eebb14d79746b05a7b9af953756fc83d9e9f3490db60a721da58458cb40f54/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, fn, primaryKey } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        schema: 'public',
        table: 'SavedTour',
        columns: [
          col('createdAt', 'timestamptz', {
            notNull: true,
            default: fn('now()'),
            codecRef: { codecId: 'pg/timestamptz-string@1' },
          }),
          col('customerAccountId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('tourId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.addUnique({
        schema: 'public',
        table: 'SavedTour',
        constraint: 'SavedTour_customerAccountId_tourId_key',
        columns: ['customerAccountId', 'tourId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'SavedTour',
        index: 'SavedTour_customerAccountId_idx_24c06369',
        columns: ['customerAccountId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'SavedTour',
        index: 'SavedTour_tourId_idx_5405fc10',
        columns: ['tourId'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'SavedTour',
        foreignKey: {
          name: 'SavedTour_customerAccountId_fkey',
          columns: ['customerAccountId'],
          references: { schema: 'public', table: 'CustomerAccount', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'SavedTour',
        foreignKey: {
          name: 'SavedTour_tourId_fkey',
          columns: ['tourId'],
          references: { schema: 'public', table: 'Tour', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
