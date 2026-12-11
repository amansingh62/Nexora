#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/3035bc46fad00b3d96b5b89c3e375218ff91365715c71d25f48fa528fb85a1b3/contract';
import endContract from '../../snapshots/3035bc46fad00b3d96b5b89c3e375218ff91365715c71d25f48fa528fb85a1b3/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/c9ffbb1a8d0fb6bba57fd15502f50e9a004f6163387db842a25d8fb2b6cc29f5/contract';
import startContract from '../../snapshots/c9ffbb1a8d0fb6bba57fd15502f50e9a004f6163387db842a25d8fb2b6cc29f5/contract.json' with { type: 'json' };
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
        table: 'Asset',
        columns: [
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('decimals', 'int4', {
            notNull: true,
            default: lit(18),
            codecRef: { codecId: 'pg/int4@1' },
          }),
          col('id', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('isActive', 'bool', {
            notNull: true,
            default: lit(true),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('isDepositable', 'bool', {
            notNull: true,
            default: lit(true),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('isWithdrawable', 'bool', {
            notNull: true,
            default: lit(true),
            codecRef: { codecId: 'pg/bool@1' },
          }),
          col('name', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('symbol', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('updatedAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
        ],
        constraints: [primaryKey(['id'])],
      }),
      this.createTable({
        schema: 'public',
        table: 'LedgerAccount',
        columns: [
          col('assetId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('code', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('type', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('userId', 'text', { codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'LedgerAccount_type_check_4ab61956',
            sql`"type" IN ('USER_AVAILABLE', 'USER_LOCKED')`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'LedgerEntry',
        columns: [
          col('amount', 'numeric(36,18)', {
            notNull: true,
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 36, scale: 18 } },
          }),
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('ledgerAccountId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('ledgerTransactionId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('side', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression('LedgerEntry_side_check_4cf8e456', sql`"side" IN ('DEBIT', 'CREDIT')`),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'LedgerTransaction',
        columns: [
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('description', 'text', { codecRef: { codecId: 'pg/text@1' } }),
          col('id', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('referenceId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('status', 'text', {
            notNull: true,
            default: lit('POSTED'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('type', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression(
            'LedgerTransaction_status_check_84d18ad9',
            sql`"status" IN ('POSTED', 'REVERSED')`,
          ),
          checkExpression(
            'LedgerTransaction_type_check_9b960e17',
            sql`"type" IN ('DEPOSIT', 'WITHDRAWAL', 'INTERNAL_TRANSFER', 'ORDER_LOCK', 'ORDER_UNLOCK', 'TRADE', 'FEE', 'ADJUSTMENT')`,
          ),
        ],
      }),
      this.createTable({
        schema: 'public',
        table: 'Wallet',
        columns: [
          col('assetId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('available', 'numeric(36,18)', {
            notNull: true,
            default: lit('0.000000000000000000'),
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 36, scale: 18 } },
          }),
          col('createdAt', 'timestamptz(3)', {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('id', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
          col('locked', 'numeric(36,18)', {
            notNull: true,
            default: lit('0.000000000000000000'),
            codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 36, scale: 18 } },
          }),
          col('status', 'text', {
            notNull: true,
            default: lit('ACTIVE'),
            codecRef: { codecId: 'pg/text@1' },
          }),
          col('updatedAt', 'timestamptz(3)', {
            notNull: true,
            codecRef: { codecId: 'pg/timestamptz-date@1', typeParams: { precision: 3 } },
          }),
          col('userId', 'text', { notNull: true, codecRef: { codecId: 'pg/text@1' } }),
        ],
        constraints: [
          primaryKey(['id']),
          checkExpression('Wallet_status_check_9e1aee39', sql`"status" IN ('ACTIVE', 'FROZEN')`),
        ],
      }),
      this.addUnique({
        schema: 'public',
        table: 'Asset',
        constraint: 'Asset_symbol_key',
        columns: ['symbol'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'LedgerAccount',
        constraint: 'LedgerAccount_code_assetId_key',
        columns: ['code', 'assetId'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'LedgerTransaction',
        constraint: 'LedgerTransaction_referenceId_key',
        columns: ['referenceId'],
      }),
      this.addUnique({
        schema: 'public',
        table: 'Wallet',
        constraint: 'Wallet_userId_assetId_key',
        columns: ['userId', 'assetId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'LedgerAccount',
        index: 'LedgerAccount_assetId_idx_4ebe630a',
        columns: ['assetId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'LedgerAccount',
        index: 'LedgerAccount_type_assetId_idx_643381dc',
        columns: ['type', 'assetId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'LedgerAccount',
        index: 'LedgerAccount_userId_assetId_idx_71caac56',
        columns: ['userId', 'assetId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'LedgerAccount',
        index: 'LedgerAccount_userId_idx_a489d58a',
        columns: ['userId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'LedgerEntry',
        index: 'LedgerEntry_ledgerAccountId_createdAt_idx_bb88b4e9',
        columns: ['ledgerAccountId', 'createdAt'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'LedgerEntry',
        index: 'LedgerEntry_ledgerAccountId_idx_d989c508',
        columns: ['ledgerAccountId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'LedgerEntry',
        index: 'LedgerEntry_ledgerTransactionId_idx_ee1221f4',
        columns: ['ledgerTransactionId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'LedgerTransaction',
        index: 'LedgerTransaction_createdAt_idx_9575dbd7',
        columns: ['createdAt'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'LedgerTransaction',
        index: 'LedgerTransaction_type_createdAt_idx_00d94001',
        columns: ['type', 'createdAt'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Wallet',
        index: 'Wallet_assetId_idx_4ebe630a',
        columns: ['assetId'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'Wallet',
        index: 'Wallet_userId_idx_a489d58a',
        columns: ['userId'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'LedgerAccount',
        foreignKey: {
          name: 'LedgerAccount_assetId_fkey',
          columns: ['assetId'],
          references: { schema: 'public', table: 'Asset', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'LedgerAccount',
        foreignKey: {
          name: 'LedgerAccount_userId_fkey',
          columns: ['userId'],
          references: { schema: 'public', table: 'User', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'LedgerEntry',
        foreignKey: {
          name: 'LedgerEntry_ledgerAccountId_fkey',
          columns: ['ledgerAccountId'],
          references: { schema: 'public', table: 'LedgerAccount', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'LedgerEntry',
        foreignKey: {
          name: 'LedgerEntry_ledgerTransactionId_fkey',
          columns: ['ledgerTransactionId'],
          references: { schema: 'public', table: 'LedgerTransaction', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Wallet',
        foreignKey: {
          name: 'Wallet_assetId_fkey',
          columns: ['assetId'],
          references: { schema: 'public', table: 'Asset', columns: ['id'] },
        },
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'Wallet',
        foreignKey: {
          name: 'Wallet_userId_fkey',
          columns: ['userId'],
          references: { schema: 'public', table: 'User', columns: ['id'] },
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
