#!/usr/bin/env -S node
import type { Contract as End } from '../../snapshots/047b1b72e34e16cf80324863497f085d31fa3adec1a62307c4ff2ac252861967/contract';
import endContract from '../../snapshots/047b1b72e34e16cf80324863497f085d31fa3adec1a62307c4ff2ac252861967/contract.json' with { type: 'json' };
import type { Contract as Start } from '../../snapshots/45d354d9c75d6188613e84f2ee0a6cd59b8d77a8a2f7df97631984b70b3e88fd/contract';
import startContract from '../../snapshots/45d354d9c75d6188613e84f2ee0a6cd59b8d77a8a2f7df97631984b70b3e88fd/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, col } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.addColumn({
        schema: 'public',
        table: 'LedgerTransaction',
        column: col('balanceAfter', 'numeric(36,18)', {
          codecRef: { codecId: 'pg/numeric@1', typeParams: { precision: 36, scale: 18 } },
        }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'LedgerTransaction',
        column: col('idempotencyKey', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'LedgerTransaction',
        column: col('requestHash', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.addColumn({
        schema: 'public',
        table: 'LedgerTransaction',
        column: col('userId', 'text', { codecRef: { codecId: 'pg/text@1' } }),
      }),
      this.addUnique({
        schema: 'public',
        table: 'LedgerTransaction',
        constraint: 'LedgerTransaction_userId_idempotencyKey_key',
        columns: ['userId', 'idempotencyKey'],
      }),
      this.createIndex({
        schema: 'public',
        table: 'LedgerTransaction',
        index: 'LedgerTransaction_userId_idx_a489d58a',
        columns: ['userId'],
      }),
      this.addForeignKey({
        schema: 'public',
        table: 'LedgerTransaction',
        foreignKey: {
          name: 'LedgerTransaction_userId_fkey',
          columns: ['userId'],
          references: { schema: 'public', table: 'User', columns: ['id'] },
        },
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
