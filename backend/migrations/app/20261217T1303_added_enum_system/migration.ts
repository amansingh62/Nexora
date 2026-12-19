#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/45d354d9c75d6188613e84f2ee0a6cd59b8d77a8a2f7df97631984b70b3e88fd/contract';
import endContract from '../../snapshots/45d354d9c75d6188613e84f2ee0a6cd59b8d77a8a2f7df97631984b70b3e88fd/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/a04d22588611cf7f10fca2a5181c9dbc4e50c5d0035148f14692df82133b1309/contract';
import startContract from '../../snapshots/a04d22588611cf7f10fca2a5181c9dbc4e50c5d0035148f14692df82133b1309/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col, fn, primaryKey, sql } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.dropCheckConstraint({
        schema: 'public',
        table: 'LedgerAccount',
        constraint: 'LedgerAccount_type_check_4ab61956',
      }),
      this.createTable({
        schema: 'public',
        table: 'MarketCandle',
        columns: [
          col('close', 'numeric(36,18)', {
            notNull: true,
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 36, scale: 18 } },
          }),
          col('closeTime', 'int8', { notNull: true, codecRef: { codecId: 'pg/int8@1' } }),
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('high', 'numeric(36,18)', {
            notNull: true,
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 36, scale: 18 } },
          }),
          col('id', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('interval', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('low', 'numeric(36,18)', {
            notNull: true,
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 36, scale: 18 } },
          }),
          col('open', 'numeric(36,18)', {
            notNull: true,
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 36, scale: 18 } },
          }),
          col('openTime', 'int8', { notNull: true, codecRef: { codecId: 'pg/int8@1' } }),
          col('quoteVolume', 'numeric(36,18)', {
            notNull: true,
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 36, scale: 18 } },
          }),
          col('trades', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('tradingPairId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('updatedAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('volume', 'numeric(36,18)', {
            notNull: true,
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 36, scale: 18 } },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.addCheckConstraint({
        schema: 'public',
        table: 'LedgerAccount',
        constraint: 'LedgerAccount_type_check_0dc4aeed',
        expression: sql`"type" IN ('USER_AVAILABLE', 'USER_LOCKED', 'SYSTEM')`,
      }),
      this.addUnique({
        schema: 'public',
        table: 'MarketCandle',
        constraint: 'MarketCandle_tradingPairId_interval_openTime_key',
        columns: ['tradingPairId', 'interval', 'openTime'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'MarketCandle',
        index: 'MarketCandle_tradingPairId_idx_6cc0b4fa',
        columns: ['tradingPairId'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'MarketCandle',
        foreignKey: {
          name: 'MarketCandle_tradingPairId_fkey',
          columns: ['tradingPairId'],
          references: { schema: 'public', table: 'TradingPair', columns: ['id'] },
          onDelete: 'cascade',
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
