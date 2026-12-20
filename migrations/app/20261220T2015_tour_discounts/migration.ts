#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/80d5eb9ee430538e7e5bc846797d920f25ddc861691ed83f073ecff1af0cd49c/contract';
import endContract from '../../snapshots/80d5eb9ee430538e7e5bc846797d920f25ddc861691ed83f073ecff1af0cd49c/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/99eebb14d79746b05a7b9af953756fc83d9e9f3490db60a721da58458cb40f54/contract';
import startContract from '../../snapshots/99eebb14d79746b05a7b9af953756fc83d9e9f3490db60a721da58458cb40f54/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, lit, primaryKey } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        schema: 'public',
        table: 'BookingDiscount',
        columns: [
          col('amount', 'numeric', { notNull: true, codecRef: { codecId: 'pg/numeric@1' } }),
          col('bookingId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('couponCode', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('original', 'numeric', { notNull: true, codecRef: { codecId: 'pg/numeric@1' } }),
          col('rule', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['bookingId'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'Coupon',
        columns: [
          col('archived', 'bool', {
            notNull: true,
            default: lit(false),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('code', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('revision', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('settings', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['code'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'GroupOffer',
        columns: [
          col('revision', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('settings', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('tourId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [primaryKey(['tourId'])],
      }),
      this.createIndex({
        schema: 'public',
        table: 'BookingDiscount',
        index: 'BookingDiscount_couponCode_idx_0fdea78d',
        columns: ['couponCode'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'BookingDiscount',
        foreignKey: {
          name: 'BookingDiscount_bookingId_fkey',
          columns: ['bookingId'],
          references: { schema: 'public', table: 'Booking', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'BookingDiscount',
        foreignKey: {
          name: 'BookingDiscount_couponCode_fkey',
          columns: ['couponCode'],
          references: { schema: 'public', table: 'Coupon', columns: ['code'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'GroupOffer',
        foreignKey: {
          name: 'GroupOffer_tourId_fkey',
          columns: ['tourId'],
          references: { schema: 'public', table: 'Tour', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
