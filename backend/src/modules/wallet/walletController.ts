import type { Request, Response } from "express";
import Decimal from "decimal.js";
import { db } from "../../prisma/db.js";
import { randomUUID } from "node:crypto";

export const getWallets = async (req: Request, res: Response) => {
  try {
    const userId = req.userId;

    const wallets = await db.orm.public.Wallet.where({ userId }).all();

    const assets = await db.orm.public.Asset.all();

    const assetMap = new Map(assets.map((asset) => [asset.id, asset]));

    const result = wallets.map((wallet) => {
      const asset = assetMap.get(wallet.assetId);

      if (!asset) {
        throw new Error(`Asset not found for wallet ${wallet.id}`);
      }

      const available = new Decimal(wallet.available);
      const locked = new Decimal(wallet.locked);

      const total = available.plus(locked);

      return {
        id: wallet.id,
        asset: {
          id: asset.id,
          name: asset.name,
          symbol: asset.symbol,
          decimals: asset.decimals,
        },
        available: available.toString(),
        locked: locked.toString(),
        total: total.toString(),
        status: wallet.status,
      };
    });

    return res.status(200).json({
      wallets: result,
    });
  } catch (error) {
    console.error("Get wallets error:", error);

    return res.status(500).json({
      message: "Failed to fetch wallets",
    });
  }
};

export const getWalletBySymbol = async (req: Request, res: Response) => {
  try {
    const symbolParam = req.params.symbol;
    const symbol =
      typeof symbolParam === "string" ? symbolParam.toUpperCase() : undefined;

    if (!symbol) {
      return res.status(400).json({
        message: "Asset symbol is required",
      });
    }

    const asset = await db.orm.public.Asset.where({ symbol }).first();

    if (!asset || !asset.isActive) {
      return res.status(404).json({
        message: "Asset not found",
      });
    }

    const wallet = await db.orm.public.Wallet.where({
      userId: req.userId,
      assetId: asset.id,
    }).first();

    if (!wallet) {
      return res.status(404).json({
        message: "Wallet not found",
      });
    }

    return res.status(200).json({
      wallet: {
        id: wallet.id,
        asset: {
          name: asset.name,
          symbol: asset.symbol,
          decimals: asset.decimals,
        },
        availableBalance: wallet.available,
        lockedBalance: wallet.locked,
        totalBalance: wallet.available + wallet.locked,
        status: wallet.status,
      },
    });
  } catch (error) {
    console.error("Get wallet by symbol error:", error);

    return res.status(500).json({
      message: "Internal server error",
    });
  }
};

export const getWalletLedger = async (req: Request, res: Response) => {
  try {
    const userId = req.userId;

    const symbolParam = req.params.symbol;

    if (typeof symbolParam !== "string" || !symbolParam.trim()) {
      return res.status(400).json({
        message: "Invalid asset symbol",
      });
    }

    const symbol = symbolParam.toUpperCase();

    const limit = Math.min(Math.max(Number(req.query.limit) || 20, 1), 100);

    const offset = Math.max(Number(req.query.offset) || 0, 0);

    const asset = await db.orm.public.Asset.where({
      symbol,
    }).first();

    if (!asset) {
      return res.status(404).json({
        message: "Asset not found",
      });
    }

    const accounts = await db.orm.public.LedgerAccount.where({
      userId,
      assetId: asset.id,
    }).all();

    if (accounts.length === 0) {
      return res.status(404).json({
        message: "Wallet not found for this asset",
      });
    }

    const entriesByAccount = await Promise.all(
      accounts.map((account) =>
        db.orm.public.LedgerEntry.where({
          ledgerAccountId: account.id,
        }).all(),
      ),
    );

    const allEntries = entriesByAccount.flat();

    const sortedEntries = allEntries.sort((a, b) => {
      const timeDifference = b.createdAt.getTime() - a.createdAt.getTime();

      if (timeDifference !== 0) {
        return timeDifference;
      }

      return b.id.localeCompare(a.id);
    });

    const entries = sortedEntries.slice(offset, offset + limit);

    const transactionIds = [
      ...new Set(entries.map((entry) => entry.ledgerTransactionId)),
    ];

    const transactions = await Promise.all(
      transactionIds.map((id) =>
        db.orm.public.LedgerTransaction.where({
          id,
        }).first(),
      ),
    );

    const transactionMap = new Map(
      transactions
        .filter((transaction) => transaction !== null)
        .map((transaction) => [transaction.id, transaction]),
    );

    const accountMap = new Map(
      accounts.map((account) => [account.id, account]),
    );

    const history = entries.map((entry) => {
      const transaction = transactionMap.get(entry.ledgerTransactionId);

      const account = accountMap.get(entry.ledgerAccountId);

      return {
        transactionId: entry.ledgerTransactionId,
        referenceId: transaction?.referenceId ?? null,
        type: transaction?.type ?? null,
        status: transaction?.status ?? null,
        description: transaction?.description ?? null,

        amount: entry.amount.toString(),
        direction: entry.side,

        balanceType: account?.type ?? null,

        createdAt: entry.createdAt,
      };
    });

    return res.status(200).json({
      asset: {
        symbol: asset.symbol,
        decimals: asset.decimals,
      },

      pagination: {
        limit,
        offset,
        count: history.length,
        hasMore: offset + history.length < allEntries.length,
      },

      data: history,
    });
  } catch (error) {
    console.error("Get wallet ledger error:", error);

    return res.status(500).json({
      message: "Failed to fetch wallet ledger",
    });
  }
};

export const deposit = async (req: Request, res: Response) => {
  try {
    const userId = req.userId;
    const { symbol, amount } = req.body;

    if (
      typeof symbol !== "string" ||
      !symbol.trim() ||
      typeof amount !== "string" ||
      !/^\d+(\.\d+)?$/.test(amount)
    ) {
      return res.status(400).json({
        message: "Invalid symbol or amount",
      });
    }

    const normalizedSymbol = symbol.toUpperCase();
    const depositAmount = new Decimal(amount);

    if (!depositAmount.isFinite() || depositAmount.lte(0)) {
      return res.status(400).json({
        message: "Amount must be greater than zero",
      });
    }

    const asset = await db.orm.public.Asset.where({
      symbol: normalizedSymbol,
    }).first();

    if (!asset) {
      return res.status(404).json({
        message: "Asset not found",
      });
    }

    const decimalPlaces = amount.split(".")[1]?.length ?? 0;

    if (decimalPlaces > asset.decimals) {
      return res.status(400).json({
        message: `Maximum precision for ${asset.symbol} is ${asset.decimals}`,
      });
    }

    const wallet = await db.orm.public.Wallet.where({
      userId,
      assetId: asset.id,
    }).first();

    if (!wallet) {
      return res.status(404).json({
        message: "Wallet not found",
      });
    }

    if (wallet.status !== "ACTIVE") {
      return res.status(403).json({
        message: "Wallet is frozen or inactive",
      });
    }

    const userAvailableAccount = await db.orm.public.LedgerAccount.where({
      userId,
      assetId: asset.id,
      type: "USER_AVAILABLE",
    }).first();

    if (!userAvailableAccount) {
      return res.status(500).json({
        message: "User available ledger account not found",
      });
    }

    const referenceId = `DEP_${randomUUID()}`;

    const result = await db.transaction(async (tx) => {
      let clearingAccount = await tx.orm.public.LedgerAccount.where({
        code: "SYSTEM:DEPOSIT_CLEARING",
        assetId: asset.id,
      }).first();

      if (!clearingAccount) {
        clearingAccount = await tx.orm.public.LedgerAccount.create({
          code: "SYSTEM:DEPOSIT_CLEARING",
          assetId: asset.id,
          type: "USER_AVAILABLE",
          userId: null,
        });
      }

      const newAvailable = new Decimal(wallet.available)
        .plus(depositAmount)
        .toString();

      const ledgerTransaction = await tx.orm.public.LedgerTransaction.create({
        referenceId,
        type: "DEPOSIT",
        status: "POSTED",
        description: `Simulated deposit of ${amount} ${asset.symbol}`,
      });

      await tx.orm.public.LedgerEntry.create({
        ledgerTransactionId: ledgerTransaction.id,
        ledgerAccountId: clearingAccount.id,
        side: "DEBIT",
        amount: depositAmount.toString(),
      });

      await tx.orm.public.LedgerEntry.create({
        ledgerTransactionId: ledgerTransaction.id,
        ledgerAccountId: userAvailableAccount.id,
        side: "CREDIT",
        amount: depositAmount.toString(),
      });

      await tx.orm.public.Wallet.where({
        id: wallet.id,
      }).update({
        available: newAvailable,
      });

      return {
        transactionId: ledgerTransaction.id,
        referenceId: ledgerTransaction.referenceId,
        availableBalance: newAvailable,
        createdAt: ledgerTransaction.createdAt,
      };
    });

    return res.status(201).json({
      message: "Deposit successful",
      data: {
        transactionId: result.transactionId,
        referenceId: result.referenceId,
        symbol: asset.symbol,
        amount: depositAmount.toString(),
        status: "POSTED",
        availableBalance: result.availableBalance,
        createdAt: result.createdAt,
      },
    });
  } catch (error) {
    console.error("Deposit error:", error);

    return res.status(500).json({
      message: "Deposit failed",
    });
  }
};

