#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/80d5eb9ee430538e7e5bc846797d920f25ddc861691ed83f073ecff1af0cd49c/contract';
import startContract from '../../snapshots/80d5eb9ee430538e7e5bc846797d920f25ddc861691ed83f073ecff1af0cd49c/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/ef4fa2311a3adb4a6e16a6485b621e75d7572ff8392cf206f3f40188a2c86f25/contract';
import endContract from '../../snapshots/ef4fa2311a3adb4a6e16a6485b621e75d7572ff8392cf206f3f40188a2c86f25/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, lit, primaryKey } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        schema: 'public',
        table: 'PaymentDefaults',
        columns: [
          col('bankTransfer', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('bkash', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('cancellationDays', 'int4', {
            notNull: true,
            default: lit(7),
            codecRef: { codecId: 'pg/int4@1' },
          }),
          col('id', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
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
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.addColumn({
        schema: 'public',
        table: 'Tour',
        column: col('publication', 'text', {
          notNull: true,
          default: lit('published'),
          codecRef: { codecId: 'pg/text@1' },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'Tour',
        column: col('usePaymentDefaults', 'bool', {
          notNull: true,
          default: lit(false),
          codecRef: { codecId: 'pg/bool@1' },
        }),
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
