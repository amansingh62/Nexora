#!/usr/bin/env -S node
import type { Contract as Start } from '../../snapshots/904f82183b90ba4a77b43fe165fd0e6f53a6bf52795b1a7050b1f51a6aa3620c/contract';
import startContract from '../../snapshots/904f82183b90ba4a77b43fe165fd0e6f53a6bf52795b1a7050b1f51a6aa3620c/contract.json' with { type: 'json' };
import type { Contract as End } from '../../snapshots/a04d22588611cf7f10fca2a5181c9dbc4e50c5d0035148f14692df82133b1309/contract';
import endContract from '../../snapshots/a04d22588611cf7f10fca2a5181c9dbc4e50c5d0035148f14692df82133b1309/contract.json' with { type: 'json' };
import { Migration, MigrationCLI, sql } from '@prisma/orm-postgres/migration';

export default class M extends Migration<Start, End> {
  override readonly startContractJson = startContract;
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.addColumnWithTemporaryDefault({
        schema: 'public',
        table: 'TradingPair',
        column: 'stepSize',
        type: 'numeric(36,18)',
        temporaryDefault: sql`0`,
      }),
      this.addColumnWithTemporaryDefault({
        schema: 'public',
        table: 'TradingPair',
        column: 'tickSize',
        type: 'numeric(36,18)',
        temporaryDefault: sql`0`,
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
