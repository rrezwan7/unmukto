#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/73d89c94ae881e3a73a7123d0968593c3202e9d2fbc6e0aa58ff5eda09406f91/contract';
import endContract from '../../snapshots/73d89c94ae881e3a73a7123d0968593c3202e9d2fbc6e0aa58ff5eda09406f91/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/a97ed9cca26a7869ba86ba675607da8a7cd9165f423e5346afe17f534368ce88/contract';
import startContract from '../../snapshots/a97ed9cca26a7869ba86ba675607da8a7cd9165f423e5346afe17f534368ce88/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, primaryKey } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        schema: 'public',
        table: 'WebsiteContent',
        columns: [
          col('draft', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('published', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('publishedAt', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('revision', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('section', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['section'])],
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
