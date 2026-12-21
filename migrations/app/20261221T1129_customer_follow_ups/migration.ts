#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/976116cacb900325692632614e5af228b612d2889850613ffc17032cc99e0d52/contract';
import startContract from '../../snapshots/976116cacb900325692632614e5af228b612d2889850613ffc17032cc99e0d52/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/c41036942276b61ffc784343fc6b43bdfa29dfe3402f6505043bd410abee9b91/contract';
import endContract from '../../snapshots/c41036942276b61ffc784343fc6b43bdfa29dfe3402f6505043bd410abee9b91/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, fn, lit, primaryKey } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        schema: 'public',
        table: 'ContactEvent',
        columns: [
          col('author', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('bookingId', 'int4', { codecRef: { codecId: 'pg/int4@1' } }),
          col('createdAt', 'timestamptz', {
            notNull: true,
            default: fn('now()'),
            codecRef: { codecId: 'pg/timestamptz-string@1' },
          }),
          col('fileKey', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('summary', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'CustomerReminder',
        columns: [
          col('body', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('completedAt', 'timestamptz', { codecRef: { codecId: 'pg/timestamptz-string@1' } }),
          col('dueAt', 'timestamptz', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-string@1' },
          }),
          col('fileKey', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('revision', 'int4', {
            notNull: true,
            default: lit(0),
            codecRef: { codecId: 'pg/int4@1' },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'DepartureBrief',
        columns: [
          col('coordinator', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('departureId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('instructions', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('mapUrl', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('packing', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('phone', 'text', { codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['departureId'])],
      }),
      this.createIndex({
        schema: 'public',
        table: 'ContactEvent',
        index: 'ContactEvent_fileKey_idx_0baf3668',
        columns: ['fileKey'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'CustomerReminder',
        index: 'CustomerReminder_fileKey_idx_0baf3668',
        columns: ['fileKey'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'ContactEvent',
        foreignKey: {
          name: 'ContactEvent_fileKey_fkey',
          columns: ['fileKey'],
          references: { schema: 'public', table: 'CustomerFile', columns: ['key'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'CustomerReminder',
        foreignKey: {
          name: 'CustomerReminder_fileKey_fkey',
          columns: ['fileKey'],
          references: { schema: 'public', table: 'CustomerFile', columns: ['key'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'DepartureBrief',
        foreignKey: {
          name: 'DepartureBrief_departureId_fkey',
          columns: ['departureId'],
          references: { schema: 'public', table: 'Departure', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
