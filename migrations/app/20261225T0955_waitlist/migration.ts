#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/7f12f410d87a7001b61fc01f37f1a048116dfb3dddff1587d47a22ca4bd08704/contract';
import startContract from '../../snapshots/7f12f410d87a7001b61fc01f37f1a048116dfb3dddff1587d47a22ca4bd08704/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/bc48a91ccc8c02a4ad5419e83e0173880e21f689b4482bba5065091031f46fba/contract';
import endContract from '../../snapshots/bc48a91ccc8c02a4ad5419e83e0173880e21f689b4482bba5065091031f46fba/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, fn, lit, primaryKey } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        schema: 'public',
        table: 'WaitContact',
        columns: [
          col('author', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('channel', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('createdAt', 'timestamptz', {
            notNull: true,
            default: fn('now()'),
            codecRef: { codecId: 'pg/timestamptz-string@1' },
          }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('note', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('requestId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'WaitRequest',
        columns: [
          col('customerAccountId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('demo', 'bool', {
            notNull: true,
            default: lit(false),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('departureId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('email', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('joinedAt', 'timestamptz', {
            notNull: true,
            default: fn('now()'),
            codecRef: { codecId: 'pg/timestamptz-string@1' },
          }),
          col('name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('phone', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('seats', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('withdrawn', 'bool', {
            notNull: true,
            default: lit(false),
            codecRef: { codecId: 'pg/bool@1' },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.addUnique({
        schema: 'public',
        table: 'WaitRequest',
        constraint: 'WaitRequest_departureId_customerAccountId_key',
        columns: ['departureId', 'customerAccountId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'WaitContact',
        index: 'WaitContact_requestId_id_idx_cbb50f94',
        columns: ['requestId', 'id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'WaitContact',
        index: 'WaitContact_requestId_idx_fd667f92',
        columns: ['requestId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'WaitRequest',
        index: 'WaitRequest_customerAccountId_idx_24c06369',
        columns: ['customerAccountId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'WaitRequest',
        index: 'WaitRequest_departureId_idx_24d39b35',
        columns: ['departureId'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'WaitContact',
        foreignKey: {
          name: 'WaitContact_requestId_fkey',
          columns: ['requestId'],
          references: { schema: 'public', table: 'WaitRequest', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'WaitRequest',
        foreignKey: {
          name: 'WaitRequest_departureId_fkey',
          columns: ['departureId'],
          references: { schema: 'public', table: 'Departure', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'WaitRequest',
        foreignKey: {
          name: 'WaitRequest_customerAccountId_fkey',
          columns: ['customerAccountId'],
          references: { schema: 'public', table: 'CustomerAccount', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
