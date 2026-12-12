#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/92330f6d83587d96ef359d39acf771dcbd2608126229992ad4bded864c2fa0e6/contract';
import endContract from '../../snapshots/92330f6d83587d96ef359d39acf771dcbd2608126229992ad4bded864c2fa0e6/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/d63a13a97806a73b0d952fc1812e338017cfb9d9972199ea665cedd6980b2698/contract';
import startContract from '../../snapshots/d63a13a97806a73b0d952fc1812e338017cfb9d9972199ea665cedd6980b2698/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, lit, primaryKey } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        schema: 'public',
        table: 'BookingPaymentTerms',
        columns: [
          col('bankTransfer', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('bkash', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('bookingId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('cancellationDays', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('cancelledAt', 'timestamptz', { codecRef: { codecId: 'pg/timestamptz-temporal@1' } }),
          col('minimumDeposit', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('nagad', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('refundAmount', 'numeric', { codecRef: { codecId: 'pg/numeric@1' } }),
          col('refundPercent', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('refundReference', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('refundedAt', 'timestamptz', { codecRef: { codecId: 'pg/timestamptz-temporal@1' } }),
          col('refundedByGithubId', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('rocket', 'text', { codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['bookingId'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'TourPaymentPolicy',
        columns: [
          col('bankTransfer', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('bkash', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('cancellationDays', 'int4', {
            notNull: true,
            default: lit(7),
            codecRef: { codecId: 'pg/int4@1' },
          }),
          col('minimumDeposit', 'int4', {
            notNull: true,
            default: lit(500),
            codecRef: { codecId: 'pg/int4@1' },
          }),
          col('nagad', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('refundPercent', 'int4', {
            notNull: true,
            default: lit(100),
            codecRef: { codecId: 'pg/int4@1' },
          }),
          col('rocket', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('tourId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [primaryKey(['tourId'])],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'BookingPaymentTerms',
        foreignKey: {
          name: 'BookingPaymentTerms_bookingId_fkey',
          columns: ['bookingId'],
          references: { schema: 'public', table: 'Booking', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'TourPaymentPolicy',
        foreignKey: {
          name: 'TourPaymentPolicy_tourId_fkey',
          columns: ['tourId'],
          references: { schema: 'public', table: 'Tour', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
