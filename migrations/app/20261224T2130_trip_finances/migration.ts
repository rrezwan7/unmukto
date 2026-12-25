#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/467f3c5c00280c5fd3a6709e7965e25eebd349ae6beca2360633baf8213a09ce/contract';
import endContract from '../../snapshots/467f3c5c00280c5fd3a6709e7965e25eebd349ae6beca2360633baf8213a09ce/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/5deec3d5bf94d4d45412ea30a5a685067f64b23ce37bb22b28440b2d84a2d4e9/contract';
import startContract from '../../snapshots/5deec3d5bf94d4d45412ea30a5a685067f64b23ce37bb22b28440b2d84a2d4e9/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, lit, primaryKey } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        schema: 'public',
        table: 'TripExpense',
        columns: [
          col('amount', 'numeric', { notNull: true, codecRef: { codecId: 'pg/numeric@1' } }),
          col('author', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('category', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('description', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('dueOn', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('ledgerId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('notes', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('paid', 'numeric', { notNull: true, codecRef: { codecId: 'pg/numeric@1' } }),
          col('receipt', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('spentOn', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('state', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('vendor', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'TripLedger',
        columns: [
          col('budget', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('closedAt', 'timestamptz', { codecRef: { codecId: 'pg/timestamptz-string@1' } }),
          col('closedBy', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('demo', 'bool', { notNull: true, codecRef: { codecId: 'pg/bool@1' } }),
          col('departureId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('revision', 'int4', {
            notNull: true,
            default: lit(0),
            codecRef: { codecId: 'pg/int4@1' },
          }),
          col('snapshot', 'text', { codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.addUnique({
        schema: 'public',
        table: 'TripLedger',
        constraint: 'TripLedger_departureId_demo_key',
        columns: ['departureId', 'demo'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'TripExpense',
        index: 'TripExpense_ledgerId_idx_71c79e76',
        columns: ['ledgerId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'TripLedger',
        index: 'TripLedger_departureId_idx_24d39b35',
        columns: ['departureId'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'TripExpense',
        foreignKey: {
          name: 'TripExpense_ledgerId_fkey',
          columns: ['ledgerId'],
          references: { schema: 'public', table: 'TripLedger', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'TripLedger',
        foreignKey: {
          name: 'TripLedger_departureId_fkey',
          columns: ['departureId'],
          references: { schema: 'public', table: 'Departure', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
