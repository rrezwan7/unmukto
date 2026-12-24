#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/5deec3d5bf94d4d45412ea30a5a685067f64b23ce37bb22b28440b2d84a2d4e9/contract';
import endContract from '../../snapshots/5deec3d5bf94d4d45412ea30a5a685067f64b23ce37bb22b28440b2d84a2d4e9/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/c41036942276b61ffc784343fc6b43bdfa29dfe3402f6505043bd410abee9b91/contract';
import startContract from '../../snapshots/c41036942276b61ffc784343fc6b43bdfa29dfe3402f6505043bd410abee9b91/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, fn, lit, primaryKey } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        schema: 'public',
        table: 'StaffDeparture',
        columns: [
          col('departureId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('memberId', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'StaffEvent',
        columns: [
          col('actor', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('category', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('createdAt', 'timestamptz', {
            notNull: true,
            default: fn('now()'),
            codecRef: { codecId: 'pg/timestamptz-string@1' },
          }),
          col('demo', 'bool', {
            notNull: true,
            default: lit(false),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('summary', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'StaffMember',
        columns: [
          col('active', 'bool', {
            notNull: true,
            default: lit(true),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('demo', 'bool', {
            notNull: true,
            default: lit(false),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('email', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'SERIAL', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('lastLogin', 'timestamptz', { codecRef: { codecId: 'pg/timestamptz-string@1' } }),
          col('name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('revision', 'int4', {
            notNull: true,
            default: lit(0),
            codecRef: { codecId: 'pg/int4@1' },
          }),
          col('role', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('subject', 'text', { codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.addUnique({
        schema: 'public',
        table: 'StaffDeparture',
        constraint: 'StaffDeparture_memberId_departureId_key',
        columns: ['memberId', 'departureId'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'StaffMember',
        constraint: 'StaffMember_email_key',
        columns: ['email'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'StaffMember',
        constraint: 'StaffMember_subject_key',
        columns: ['subject'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'StaffDeparture',
        index: 'StaffDeparture_departureId_idx_24d39b35',
        columns: ['departureId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'StaffDeparture',
        index: 'StaffDeparture_memberId_idx_76b3c263',
        columns: ['memberId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'StaffEvent',
        index: 'StaffEvent_actor_createdAt_idx_d8ff7141',
        columns: ['actor', 'createdAt'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'StaffDeparture',
        foreignKey: {
          name: 'StaffDeparture_memberId_fkey',
          columns: ['memberId'],
          references: { schema: 'public', table: 'StaffMember', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'StaffDeparture',
        foreignKey: {
          name: 'StaffDeparture_departureId_fkey',
          columns: ['departureId'],
          references: { schema: 'public', table: 'Departure', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
