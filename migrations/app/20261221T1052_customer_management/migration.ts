#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/976116cacb900325692632614e5af228b612d2889850613ffc17032cc99e0d52/contract';
import endContract from '../../snapshots/976116cacb900325692632614e5af228b612d2889850613ffc17032cc99e0d52/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/ef4fa2311a3adb4a6e16a6485b621e75d7572ff8392cf206f3f40188a2c86f25/contract';
import startContract from '../../snapshots/ef4fa2311a3adb4a6e16a6485b621e75d7572ff8392cf206f3f40188a2c86f25/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, fn, lit, primaryKey } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        schema: 'public',
        table: 'CustomerFile',
        columns: [
          col('followUp', 'bool', {
            notNull: true,
            default: lit(false),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('key', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('revision', 'int4', {
            notNull: true,
            default: lit(0),
            codecRef: { codecId: 'pg/int4@1' },
          }),
          col('vip', 'bool', {
            notNull: true,
            default: lit(false),
            codecRef: { codecId: 'pg/bool@1' },
          }),
        ],
        constraints: [primaryKey(['key'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'CustomerNote',
        columns: [
          col('author', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('body', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('createdAt', 'timestamptz', {
            notNull: true,
            default: fn('now()'),
            codecRef: { codecId: 'pg/timestamptz-string@1' },
          }),
          col('fileKey', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createIndex({
        schema: 'public',
        table: 'CustomerNote',
        index: 'CustomerNote_fileKey_idx_0baf3668',
        columns: ['fileKey'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'CustomerNote',
        foreignKey: {
          name: 'CustomerNote_fileKey_fkey',
          columns: ['fileKey'],
          references: { schema: 'public', table: 'CustomerFile', columns: ['key'] },
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
