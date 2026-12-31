#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/bc48a91ccc8c02a4ad5419e83e0173880e21f689b4482bba5065091031f46fba/contract';
import startContract from '../../snapshots/bc48a91ccc8c02a4ad5419e83e0173880e21f689b4482bba5065091031f46fba/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/e478e6d4c9c187fff37743a75efe87eeef7e768c6240f8bb6017a68bcc517e0b/contract';
import endContract from '../../snapshots/e478e6d4c9c187fff37743a75efe87eeef7e768c6240f8bb6017a68bcc517e0b/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, fn, lit, primaryKey } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        schema: 'public',
        table: 'BookingChange',
        columns: [
          col('bookingId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('createdAt', 'timestamptz', {
            notNull: true,
            default: fn('now()'),
            codecRef: { codecId: 'pg/timestamptz-string@1' },
          }),
          col('history', 'text', {
            notNull: true,
            default: lit('[]'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('kind', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('message', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('proposal', 'text', {
            notNull: true,
            default: lit(''),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('refund', 'numeric', {
            notNull: true,
            default: lit('0'),
            codecRef: { codecId: 'pg/numeric@1' },
          }),
          col('refundRef', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('refundedAt', 'timestamptz', { codecRef: { codecId: 'pg/timestamptz-string@1' } }),
          col('revision', 'int4', {
            notNull: true,
            default: lit(0),
            codecRef: { codecId: 'pg/int4@1' },
          }),
          col('state', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('updatedAt', 'timestamptz', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-string@1' },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.addColumn({
        schema: 'public',
        table: 'Booking',
        column: col('changeFees', 'int4', {
          notNull: true,
          default: lit(0),
          codecRef: { codecId: 'pg/int4@1' },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'Tour',
        column: col('modificationFee', 'int4', {
          notNull: true,
          default: lit(0),
          codecRef: { codecId: 'pg/int4@1' },
        }),
      }),
      this.addUnique({
        schema: 'public',
        table: 'BookingChange',
        constraint: 'BookingChange_refundRef_key',
        columns: ['refundRef'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'BookingChange',
        index: 'BookingChange_bookingId_id_idx_5140d6b2',
        columns: ['bookingId', 'id'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'BookingChange',
        index: 'BookingChange_bookingId_idx_17848f4a',
        columns: ['bookingId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'BookingChange',
        index: 'BookingChange_state_idx_ea3378ea',
        columns: ['state'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'BookingChange',
        foreignKey: {
          name: 'BookingChange_bookingId_fkey',
          columns: ['bookingId'],
          references: { schema: 'public', table: 'Booking', columns: ['id'] },
          onDelete: 'restrict',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
