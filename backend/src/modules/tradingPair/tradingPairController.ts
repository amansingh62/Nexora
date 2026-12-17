import type { Request, Response } from "express";
import { db } from "../../prisma/db";

export const getTradingPairs = async (req: Request, res: Response) => {
  try {
    const tradingPairs = await db.orm.public.TradingPair.where({
      status: "ACTIVE",
    })
      .include("baseAsset")
      .include("quoteAsset")
      .all();

    const formattedPairs = tradingPairs.map((pair) => ({
      id: pair.id,
      symbol: pair.symbol,

      baseAsset: {
        id: pair.baseAsset.id,
        symbol: pair.baseAsset.symbol,
        name: pair.baseAsset.name,
        decimals: pair.baseAsset.decimals,
      },

      quoteAsset: {
        id: pair.quoteAsset.id,
        symbol: pair.quoteAsset.symbol,
        name: pair.quoteAsset.name,
        decimals: pair.quoteAsset.decimals,
      },

      status: pair.status,
      pricePrecision: pair.pricePrecision,
      quantityPrecision: pair.quantityPrecision,
      minQuantity: pair.minQuantity,
      minNotional: pair.minNotional,
      tickSize: pair.tickSize,
      stepSize: pair.stepSize,
    }));

    return res.status(200).json({
      message: "Trading pairs fetched successfully",
      tradingPairs: formattedPairs,
    });
  } catch (error) {
    console.error("Get trading pairs error:", error);

    return res.status(500).json({
      message: "Internal server error",
    });
  }
};

export const getTradingPair = async (req: Request, res: Response) => {
  try {
    const rawSymbol = req.params.symbol;

    const symbol =
      typeof rawSymbol === "string"
        ? rawSymbol.trim().toUpperCase()
        : undefined;

    if (!symbol) {
      return res.status(400).json({ message: "Invalid symbol" });
    }

    const pair = await db.orm.public.TradingPair.where({ symbol })
      .include("baseAsset")
      .include("quoteAsset")
      .first();

    if (!pair) {
      return res.status(404).json({ message: "Trading pair not found" });
    }

    const tradingPair = {
      id: pair.id,
      symbol: pair.symbol,

      baseAsset: {
        id: pair.baseAsset.id,
        symbol: pair.baseAsset.symbol,
        name: pair.baseAsset.name,
        decimals: pair.baseAsset.decimals,
      },

      quoteAsset: {
        id: pair.quoteAsset.id,
        symbol: pair.quoteAsset.symbol,
        name: pair.quoteAsset.name,
        decimals: pair.quoteAsset.decimals,
      },

      status: pair.status,
      pricePrecision: pair.pricePrecision,
      quantityPrecision: pair.quantityPrecision,
      minQuantity: pair.minQuantity,
      minNotional: pair.minNotional,
      tickSize: pair.tickSize,
      stepSize: pair.stepSize,
    };

    return res.status(200).json({
      message: "Trading pair fetched successfully",
      tradingPair,
    });
  } catch (error) {
    console.error("Get trading pair error:", error);

    return res.status(500).json({
      message: "Internal server error",
    });
  }
};

const isPositiveDecimal = (value: unknown): value is string => {
  return (
    typeof value === "string" &&
    /^\d+(\.\d+)?$/.test(value) &&
    /[1-9]/.test(value)
  );
};

const getDecimalPlaces = (value: string): number => {
  return value.includes(".") ? (value.split(".")[1]?.length ?? 0) : 0;
};

export const createTradingPair = async (req: Request, res: Response) => {
  try {
    const {
      baseAssetId,
      quoteAssetId,
      pricePrecision,
      quantityPrecision,
      minQuantity,
      minNotional,
      tickSize,
      stepSize,
    } = req.body;

    if (
      typeof baseAssetId !== "string" ||
      typeof quoteAssetId !== "string" ||
      !Number.isInteger(pricePrecision) ||
      !Number.isInteger(quantityPrecision) ||
      !isPositiveDecimal(minQuantity) ||
      !isPositiveDecimal(minNotional) ||
      !isPositiveDecimal(tickSize) ||
      !isPositiveDecimal(stepSize)
    ) {
      return res.status(400).json({
        message: "Invalid or missing trading pair fields",
      });
    }

    if (
      pricePrecision < 0 ||
      pricePrecision > 18 ||
      quantityPrecision < 0 ||
      quantityPrecision > 18
    ) {
      return res.status(400).json({
        message: "Precision must be between 0 and 18",
      });
    }

    if (baseAssetId === quoteAssetId) {
      return res.status(400).json({
        message: "Base and quote assets cannot be the same",
      });
    }

    const [baseAsset, quoteAsset] = await Promise.all([
      db.orm.public.Asset.where({ id: baseAssetId }).first(),
      db.orm.public.Asset.where({ id: quoteAssetId }).first(),
    ]);

    if (!baseAsset || !quoteAsset) {
      return res.status(404).json({
        message: "Base or quote asset not found",
      });
    }

    if (!baseAsset.isActive || !quoteAsset.isActive) {
      return res.status(400).json({
        message: "Both assets must be active",
      });
    }

    if (quantityPrecision > baseAsset.decimals) {
      return res.status(400).json({
        message: "Quantity precision cannot exceed base asset decimals",
      });
    }

    if (
      getDecimalPlaces(tickSize) > pricePrecision ||
      getDecimalPlaces(stepSize) > quantityPrecision ||
      getDecimalPlaces(minQuantity) > quantityPrecision
    ) {
      return res.status(400).json({
        message: "Trading values exceed configured precision",
      });
    }

    const symbol = `${baseAsset.symbol}${quoteAsset.symbol}`;

    const existingPair = await db.orm.public.TradingPair.where({
      symbol,
    }).first();

    if (existingPair) {
      return res.status(409).json({
        message: "Trading pair already exists",
      });
    }

    await db.orm.public.TradingPair.create({
      symbol,
      baseAssetId,
      quoteAssetId,
      pricePrecision,
      quantityPrecision,
      minQuantity,
      minNotional,
      tickSize,
      stepSize,
    });

    const tradingPair = await db.orm.public.TradingPair.where({ symbol })
      .include("baseAsset")
      .include("quoteAsset")
      .first();

    if (!tradingPair) {
      throw new Error("Created trading pair could not be retrieved");
    }

    return res.status(201).json({
      message: "Trading pair created successfully",
      tradingPair: {
        id: tradingPair.id,
        symbol: tradingPair.symbol,

        baseAsset: {
          id: tradingPair.baseAsset.id,
          symbol: tradingPair.baseAsset.symbol,
          name: tradingPair.baseAsset.name,
          decimals: tradingPair.baseAsset.decimals,
        },

        quoteAsset: {
          id: tradingPair.quoteAsset.id,
          symbol: tradingPair.quoteAsset.symbol,
          name: tradingPair.quoteAsset.name,
          decimals: tradingPair.quoteAsset.decimals,
        },

        status: tradingPair.status,
        pricePrecision: tradingPair.pricePrecision,
        quantityPrecision: tradingPair.quantityPrecision,
        minQuantity: tradingPair.minQuantity,
        minNotional: tradingPair.minNotional,
        tickSize: tradingPair.tickSize,
        stepSize: tradingPair.stepSize,
      },
    });
  } catch (error) {
    console.error("Create trading pair error:", error);

    const dbError = error as { code?: string; message?: string };

    if (
      dbError.code === "23505" ||
      dbError.code === "P2002" ||
      dbError.message?.toLowerCase().includes("unique constraint")
    ) {
      return res.status(409).json({
        message: "Trading pair already exists",
      });
    }

    return res.status(500).json({
      message: "Internal server error",
    });
  }
};

export const updateTradingPair = async (req: Request, res: Response) => {
  try {
    const rawId = req.params.id;
    const id = typeof rawId === "string" ? rawId.trim() : undefined;

    if (!id) {
      return res.status(400).json({
        message: "Trading pair ID is required",
      });
    }

    const {
      pricePrecision,
      quantityPrecision,
      minQuantity,
      minNotional,
      tickSize,
      stepSize,
      status,
    } = req.body;

    const allowedFields = [
      "pricePrecision",
      "quantityPrecision",
      "minQuantity",
      "minNotional",
      "tickSize",
      "stepSize",
      "status",
    ];

    const providedFields = Object.keys(req.body);

    if (providedFields.length === 0) {
      return res.status(400).json({
        message: "At least one field is required",
      });
    }

    const invalidFields = providedFields.filter(
      (field) => !allowedFields.includes(field),
    );

    if (invalidFields.length > 0) {
      return res.status(400).json({
        message: `Invalid fields: ${invalidFields.join(", ")}`,
      });
    }

    const existingPair = await db.orm.public.TradingPair.where({ id }).first();

    if (!existingPair) {
      return res.status(404).json({
        message: "Trading pair not found",
      });
    }

    if (
      pricePrecision !== undefined &&
      (!Number.isInteger(pricePrecision) ||
        pricePrecision < 0 ||
        pricePrecision > 18)
    ) {
      return res.status(400).json({
        message: "Invalid price precision",
      });
    }

    if (
      quantityPrecision !== undefined &&
      (!Number.isInteger(quantityPrecision) ||
        quantityPrecision < 0 ||
        quantityPrecision > 18)
    ) {
      return res.status(400).json({
        message: "Invalid quantity precision",
      });
    }

    const decimalFields = [
      { name: "minQuantity", value: minQuantity },
      { name: "minNotional", value: minNotional },
      { name: "tickSize", value: tickSize },
      { name: "stepSize", value: stepSize },
    ];

    for (const field of decimalFields) {
      if (
        field.value !== undefined &&
        (typeof field.value !== "string" ||
          !/^\d+(\.\d+)?$/.test(field.value) ||
          !/[1-9]/.test(field.value))
      ) {
        return res.status(400).json({
          message: `Invalid ${field.name}. Must be a positive decimal string`,
        });
      }
    }

    const validStatuses = ["ACTIVE", "PAUSED", "DISABLED"];

    if (status !== undefined && !validStatuses.includes(status)) {
      return res.status(400).json({
        message: "Invalid trading pair status",
      });
    }

    const updateData: Record<string, unknown> = {};

    if (pricePrecision !== undefined)
      updateData.pricePrecision = pricePrecision;

    if (quantityPrecision !== undefined)
      updateData.quantityPrecision = quantityPrecision;

    if (minQuantity !== undefined) updateData.minQuantity = minQuantity;

    if (minNotional !== undefined) updateData.minNotional = minNotional;

    if (tickSize !== undefined) updateData.tickSize = tickSize;

    if (stepSize !== undefined) updateData.stepSize = stepSize;

    if (status !== undefined) updateData.status = status;

    const finalPricePrecision =
      (updateData.pricePrecision as number | undefined) ??
      existingPair.pricePrecision;

    const finalQuantityPrecision =
      (updateData.quantityPrecision as number | undefined) ??
      existingPair.quantityPrecision;

    const finalTickSize =
      (updateData.tickSize as string | undefined) ?? existingPair.tickSize;

    const finalStepSize =
      (updateData.stepSize as string | undefined) ?? existingPair.stepSize;

    const finalMinQuantity =
      (updateData.minQuantity as string | undefined) ??
      existingPair.minQuantity;

    const decimalPlaces = (value: string) =>
      value.includes(".") ? (value.split(".")[1]?.length ?? 0) : 0;

    if (
      decimalPlaces(finalTickSize) > finalPricePrecision ||
      decimalPlaces(finalStepSize) > finalQuantityPrecision ||
      decimalPlaces(finalMinQuantity) > finalQuantityPrecision
    ) {
      return res.status(400).json({
        message: "Trading values exceed configured precision",
      });
    }

    await db.orm.public.TradingPair.where({ id }).update(updateData);

    const updatedPair = await db.orm.public.TradingPair.where({ id })
      .include("baseAsset")
      .include("quoteAsset")
      .first();

    if (!updatedPair) {
      return res.status(404).json({
        message: "Trading pair not found",
      });
    }

    return res.status(200).json({
      message: "Trading pair updated successfully",
      tradingPair: {
        id: updatedPair.id,
        symbol: updatedPair.symbol,

        baseAsset: {
          id: updatedPair.baseAsset.id,
          symbol: updatedPair.baseAsset.symbol,
          name: updatedPair.baseAsset.name,
          decimals: updatedPair.baseAsset.decimals,
        },

        quoteAsset: {
          id: updatedPair.quoteAsset.id,
          symbol: updatedPair.quoteAsset.symbol,
          name: updatedPair.quoteAsset.name,
          decimals: updatedPair.quoteAsset.decimals,
        },

        status: updatedPair.status,
        pricePrecision: updatedPair.pricePrecision,
        quantityPrecision: updatedPair.quantityPrecision,
        minQuantity: updatedPair.minQuantity,
        minNotional: updatedPair.minNotional,
        tickSize: updatedPair.tickSize,
        stepSize: updatedPair.stepSize,
      },
    });
  } catch (error) {
    console.error("Update trading pair error:", error);

    return res.status(500).json({
      message: "Internal server error",
    });
  }
};

const validStatuses = ["ACTIVE", "PAUSED", "DISABLED"] as const;

type TradingPairStatus = (typeof validStatuses)[number];

const isTradingPairStatus = (value: unknown): value is TradingPairStatus => {
  return (
    typeof value === "string" &&
    validStatuses.includes(value as TradingPairStatus)
  );
};

export const updateTradingPairStatus = async (req: Request, res: Response) => {
  try {
    const rawId = req.params.id;
    const id = typeof rawId === "string" ? rawId.trim() : undefined;

    if (!id) {
      return res.status(400).json({
        message: "Trading pair ID is required",
      });
    }

    const { status } = req.body;

    if (!isTradingPairStatus(status)) {
      return res.status(400).json({
        message: "Invalid status. Allowed: ACTIVE, PAUSED, DISABLED",
      });
    }

    const existingPair = await db.orm.public.TradingPair.where({ id }).first();

    if (!existingPair) {
      return res.status(404).json({
        message: "Trading pair not found",
      });
    }

    if (existingPair.status === status) {
      return res.status(200).json({
        message: `Trading pair is already ${status}`,
        tradingPair: {
          id: existingPair.id,
          symbol: existingPair.symbol,
          status: existingPair.status,
        },
      });
    }

    await db.orm.public.TradingPair.where({ id }).update({ status });

    const updatedPair = await db.orm.public.TradingPair.where({ id })
      .include("baseAsset")
      .include("quoteAsset")
      .first();

    if (!updatedPair) {
      return res.status(404).json({
        message: "Trading pair not found",
      });
    }

    const tradingPair = {
      id: updatedPair.id,
      symbol: updatedPair.symbol,

      baseAsset: {
        id: updatedPair.baseAsset.id,
        symbol: updatedPair.baseAsset.symbol,
        name: updatedPair.baseAsset.name,
        decimals: updatedPair.baseAsset.decimals,
      },

      quoteAsset: {
        id: updatedPair.quoteAsset.id,
        symbol: updatedPair.quoteAsset.symbol,
        name: updatedPair.quoteAsset.name,
        decimals: updatedPair.quoteAsset.decimals,
      },

      status: updatedPair.status,
    };

    return res.status(200).json({
      message: "Trading pair status updated successfully",
      tradingPair,
    });
  } catch (error) {
    console.error("Update trading pair status error:", error);

    return res.status(500).json({
      message: "Internal server error",
    });
  }
};
