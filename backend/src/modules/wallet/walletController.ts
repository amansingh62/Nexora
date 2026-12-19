import type { Request, Response } from "express";
import Decimal from "decimal.js";
import { db } from "../../prisma/db.js";
import { randomUUID, createHash } from "node:crypto";

export const getWallets = async (req: Request, res: Response) => {
  try {
    const userId = req.userId;

    const wallets = await db.orm.public.Wallet.where({ userId })
      .include("asset")
      .all();

    const result = wallets.map((wallet) => {
      const available = new Decimal(wallet.available);
      const locked = new Decimal(wallet.locked);

      const total = available.plus(locked);

      return {
        id: wallet.id,
        asset: {
          id: wallet.asset.id,
          name: wallet.asset.name,
          symbol: wallet.asset.symbol,
          decimals: wallet.asset.decimals,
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
      !userId ||
      typeof symbol !== "string" ||
      !symbol.trim() ||
      typeof amount !== "string" ||
      !/^\d+(\.\d+)?$/.test(amount)
    ) {
      return res.status(400).json({
        message: "Invalid symbol or amount",
      });
    }

    const idempotencyKey = req.get("Idempotency-Key")?.trim();

    if (
      !idempotencyKey ||
      idempotencyKey.length < 8 ||
      idempotencyKey.length > 128
    ) {
      return res.status(400).json({
        message: "A valid Idempotency-Key header is required",
      });
    }

    const normalizedSymbol = symbol.trim().toUpperCase();
    const depositAmount = new Decimal(amount);

    if (!depositAmount.isFinite() || depositAmount.lte(0)) {
      return res.status(400).json({
        message: "Amount must be greater than zero",
      });
    }

    const integerDigits =
      depositAmount.abs().toFixed().split(".")[0]?.length ?? 0;

    if (integerDigits > 18) {
      return res.status(400).json({
        message: "Amount exceeds the supported maximum",
      });
    }

    const requestHash = createHash("sha256")
      .update(
        JSON.stringify({
          operation: "DEPOSIT",
          symbol: normalizedSymbol,
          amount: depositAmount.toFixed(),
        }),
      )
      .digest("hex");

    const referenceId = `DEP_${randomUUID()}`;

    const result = await db.transaction(async (tx) => {
      const user = await tx.orm.public.User.where({
        id: userId,
      })
        .forNoKeyUpdate()
        .first();

      if (!user) {
        return {
          error: "USER_NOT_FOUND" as const,
        };
      }

      const existingTransaction = await tx.orm.public.LedgerTransaction.where({
        userId,
        idempotencyKey,
      }).first();

      if (existingTransaction) {
        if (
          existingTransaction.requestHash !== requestHash ||
          existingTransaction.type !== "DEPOSIT"
        ) {
          return {
            error: "IDEMPOTENCY_CONFLICT" as const,
          };
        }

        return {
          replayed: true as const,
          transactionId: existingTransaction.id,
          referenceId: existingTransaction.referenceId,
          availableBalance: existingTransaction.balanceAfter,
          createdAt: existingTransaction.createdAt,
        };
      }

      const asset = await tx.orm.public.Asset.where({
        symbol: normalizedSymbol,
      }).first();

      if (!asset) {
        return {
          error: "ASSET_NOT_FOUND" as const,
        };
      }

      if (!asset.isActive || !asset.isDepositable) {
        return {
          error: "ASSET_NOT_DEPOSITABLE" as const,
        };
      }

      const decimalPlaces = depositAmount.decimalPlaces();

      if (decimalPlaces > asset.decimals) {
        return {
          error: "INVALID_PRECISION" as const,
          decimals: asset.decimals,
          symbol: asset.symbol,
        };
      }

      const wallet = await tx.orm.public.Wallet.where({
        userId,
        assetId: asset.id,
      })
        .forUpdate()
        .first();

      if (!wallet) {
        return {
          error: "WALLET_NOT_FOUND" as const,
        };
      }

      if (wallet.status !== "ACTIVE") {
        return {
          error: "WALLET_INACTIVE" as const,
        };
      }

      const userAvailableAccount = await tx.orm.public.LedgerAccount.where({
        userId,
        assetId: asset.id,
        type: "USER_AVAILABLE",
      }).first();

      if (!userAvailableAccount) {
        throw new Error("User available ledger account not found");
      }

      const clearingAccount = await tx.orm.public.LedgerAccount.where({
        code: "SYSTEM:DEPOSIT_CLEARING",
        assetId: asset.id,
        type: "SYSTEM",
      }).first();

      if (!clearingAccount) {
        throw new Error("System deposit clearing account not found");
      }

      const newAvailable = new Decimal(wallet.available)
        .plus(depositAmount)
        .toString();

      const ledgerTransaction = await tx.orm.public.LedgerTransaction.create({
        referenceId,
        idempotencyKey,
        requestHash,
        userId,
        balanceAfter: newAvailable,
        type: "DEPOSIT",
        status: "POSTED",
        description: `Simulated deposit of ${depositAmount.toString()} ${asset.symbol}`,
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
        replayed: false as const,
        transactionId: ledgerTransaction.id,
        referenceId: ledgerTransaction.referenceId,
        availableBalance: newAvailable,
        createdAt: ledgerTransaction.createdAt,
      };
    });

    if ("error" in result) {
      switch (result.error) {
        case "USER_NOT_FOUND":
          return res.status(404).json({
            message: "User not found",
          });

        case "IDEMPOTENCY_CONFLICT":
          return res.status(409).json({
            message: "Idempotency key already used with a different request",
          });

        case "ASSET_NOT_FOUND":
          return res.status(404).json({
            message: "Asset not found",
          });

        case "ASSET_NOT_DEPOSITABLE":
          return res.status(403).json({
            message: "Deposits are currently unavailable for this asset",
          });

        case "INVALID_PRECISION":
          return res.status(400).json({
            message: `Maximum precision for ${result.symbol} is ${result.decimals}`,
          });

        case "WALLET_NOT_FOUND":
          return res.status(404).json({
            message: "Wallet not found",
          });

        case "WALLET_INACTIVE":
          return res.status(403).json({
            message: "Wallet is frozen or inactive",
          });
      }
    }

    if (result.availableBalance === null) {
      throw new Error("Transaction balance snapshot is missing");
    }

    return res.status(201).json({
      message: "Deposit successful",
      data: {
        transactionId: result.transactionId,
        referenceId: result.referenceId,
        symbol: normalizedSymbol,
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
