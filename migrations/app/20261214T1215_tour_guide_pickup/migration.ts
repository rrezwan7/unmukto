#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/92330f6d83587d96ef359d39acf771dcbd2608126229992ad4bded864c2fa0e6/contract';
import startContract from '../../snapshots/92330f6d83587d96ef359d39acf771dcbd2608126229992ad4bded864c2fa0e6/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/a97ed9cca26a7869ba86ba675607da8a7cd9165f423e5346afe17f534368ce88/contract';
import endContract from '../../snapshots/a97ed9cca26a7869ba86ba675607da8a7cd9165f423e5346afe17f534368ce88/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, primaryKey } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        schema: 'public',
        table: 'DeparturePickup',
        columns: [
          col('departureId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('pickup', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('reportingTime', 'text', { codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['departureId'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'TourGuide',
        columns: [
          col('accommodation', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('exclusions', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('faq', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('gallery', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('inclusions', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('notes', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('pickup', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('reportingTime', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('tourId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [primaryKey(['tourId'])],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'DeparturePickup',
        foreignKey: {
          name: 'DeparturePickup_departureId_fkey',
          columns: ['departureId'],
          references: { schema: 'public', table: 'Departure', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'TourGuide',
        foreignKey: {
          name: 'TourGuide_tourId_fkey',
          columns: ['tourId'],
          references: { schema: 'public', table: 'Tour', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
