#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/3035bc46fad00b3d96b5b89c3e375218ff91365715c71d25f48fa528fb85a1b3/contract';
import startContract from '../../snapshots/3035bc46fad00b3d96b5b89c3e375218ff91365715c71d25f48fa528fb85a1b3/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/904f82183b90ba4a77b43fe165fd0e6f53a6bf52795b1a7050b1f51a6aa3620c/contract';
import endContract from '../../snapshots/904f82183b90ba4a77b43fe165fd0e6f53a6bf52795b1a7050b1f51a6aa3620c/contract.json' with { type: 'json' };
import {
  Migration,
  MigrationCLI,
  checkExpression,
  col,
  fn,
  lit,
  primaryKey,
  sql,
} from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        schema: 'public',
        table: 'TradingPair',
        columns: [
          col('baseAssetId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('minNotional', 'numeric(36,18)', {
            notNull: true,
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 36, scale: 18 } },
          }),
          col('minQuantity', 'numeric(36,18)', {
            notNull: true,
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 36, scale: 18 } },
          }),
          col('pricePrecision', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('quantityPrecision', 'int4', { notNull: true, codecRef: { codecId: 'pg/int4@1' } }),
          col('quoteAssetId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('status', 'text', {
            notNull: true,
            default: lit('ACTIVE'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('symbol', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('updatedAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'TradingPair_status_check_fe77e76c',
            sql`"status" IN ('ACTIVE', 'PAUSED', 'DISABLED')`,
          ),
        ],
      }),
      this.addUnique({
        schema: 'public',
        table: 'TradingPair',
        constraint: 'TradingPair_baseAssetId_quoteAssetId_key',
        columns: ['baseAssetId', 'quoteAssetId'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'TradingPair',
        constraint: 'TradingPair_symbol_key',
        columns: ['symbol'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'TradingPair',
        index: 'TradingPair_baseAssetId_idx_fd59202c',
        columns: ['baseAssetId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'TradingPair',
        index: 'TradingPair_quoteAssetId_idx_eb6147b6',
        columns: ['quoteAssetId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'TradingPair',
        index: 'TradingPair_status_idx_e98638ab',
        columns: ['status'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'TradingPair',
        foreignKey: {
          name: 'TradingPair_baseAssetId_fkey',
          columns: ['baseAssetId'],
          references: { schema: 'public', table: 'Asset', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'TradingPair',
        foreignKey: {
          name: 'TradingPair_quoteAssetId_fkey',
          columns: ['quoteAssetId'],
          references: { schema: 'public', table: 'Asset', columns: ['id'] },
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
