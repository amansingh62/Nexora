import type { Request, Response } from "express";
import { db } from "../../prisma/db";

export const getAllAssets = async (req: Request, res: Response) => {
  try {
    const assets = await db.orm.public.Asset.where({ isActive: true }).all();

    const formattedAssets = assets.map((asset) => ({
      id: asset.id,
      symbol: asset.symbol,
      name: asset.name,
      decimals: asset.decimals,
      isActive: asset.isActive,
      isDepositable: asset.isDepositable,
      isWithdrawable: asset.isWithdrawable,
    }));

    return res.status(200).json({
      message: "Assets fetched successfully",
      assets: formattedAssets,
    });
  } catch (error) {
    console.error("Get assets error:", error);

    return res.status(500).json({
      message: "Internal server error",
    });
  }
};

export const getAsset = async (req: Request, res: Response) => {
  try {
    const rawSymbol = req.params.symbol;

    const symbol =
      typeof rawSymbol === "string" ? rawSymbol.toUpperCase() : undefined;

    if (!symbol)
      return res.status(400).json({ message: "Asset symbol is required" });

    const asset = await db.orm.public.Asset.where({ symbol }).first();

    if (!asset) return res.status(404).json({ message: "Asset not found" });

    const formattedAsset = {
      id: asset.id,
      symbol: asset.symbol,
      name: asset.name,
      decimals: asset.decimals,
      isActive: asset.isActive,
      isDepositable: asset.isDepositable,
      isWithdrawable: asset.isWithdrawable,
    };

    return res.status(200).json({
      message: "Asset fetched successfully",
      asset: formattedAsset,
    });
  } catch (error) {
    console.error("Get asset error:", error);

    return res.status(500).json({
      message: "Internal server error",
    });
  }
};

export const createAsset = async (req: Request, res: Response) => {
  try {
    const { symbol: rawSymbol, name, decimals } = req.body;

    const symbol =
      typeof rawSymbol === "string"
        ? rawSymbol.trim().toUpperCase()
        : undefined;

    if (!symbol) return res.status(400).json({ message: "Invalid symbol" });

    if (typeof name !== "string" || !name.trim())
      return res.status(400).json({ message: "Invalid name" });

    if (!Number.isInteger(decimals) || decimals < 0)
      return res.status(400).json({ message: "Invalid decimals" });

    const duplicateAsset = await db.orm.public.Asset.where({ symbol }).first();

    if (duplicateAsset)
      return res.status(409).json({ message: "Asset already exists" });

    const newAsset = await db.orm.public.Asset.create({
      name: name.trim(),
      symbol,
      decimals,
    });

    return res.status(201).json({
      message: "Asset created successfully",
      asset: newAsset,
    });
  } catch (error) {
    console.error("Create asset error:", error);

    return res.status(500).json({
      message: "Internal server error",
    });
  }
};

export const updateAsset = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { name, isActive, isDepositable, isWithdrawable } = req.body;

    if (typeof id !== "string" || !id.trim()) {
      return res.status(400).json({ message: "Invalid asset ID" });
    }

    const allowedFields = [
      "name",
      "isActive",
      "isDepositable",
      "isWithdrawable",
    ];

    const providedFields = Object.keys(req.body);

    if (
      providedFields.length === 0 ||
      providedFields.some((field) => !allowedFields.includes(field))
    ) {
      return res.status(400).json({
        message: "Invalid or missing update fields",
      });
    }

    if (name !== undefined && (typeof name !== "string" || !name.trim())) {
      return res.status(400).json({ message: "Invalid asset name" });
    }

    if (isActive !== undefined && typeof isActive !== "boolean") {
      return res.status(400).json({ message: "Invalid isActive value" });
    }

    if (isDepositable !== undefined && typeof isDepositable !== "boolean") {
      return res.status(400).json({ message: "Invalid isDepositable value" });
    }

    if (isWithdrawable !== undefined && typeof isWithdrawable !== "boolean") {
      return res.status(400).json({ message: "Invalid isWithdrawable value" });
    }

    const asset = await db.orm.public.Asset.where({ id }).first();

    if (!asset) {
      return res.status(404).json({ message: "Asset not found" });
    }

    const updateData = {
      ...(name !== undefined && { name: name.trim() }),
      ...(isActive !== undefined && { isActive }),
      ...(isDepositable !== undefined && { isDepositable }),
      ...(isWithdrawable !== undefined && { isWithdrawable }),
    };

    const updatedAsset = await db.orm.public.Asset.where({ id }).update(
      updateData,
    );

    return res.status(200).json({
      message: "Asset updated successfully",
      asset: updatedAsset,
    });
  } catch (error) {
    console.error("Update asset error:", error);

    return res.status(500).json({
      message: "Internal server error",
    });
  }
};

export const deleteAsset = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    if (typeof id !== "string" || !id.trim()) {
      return res.status(400).json({
        message: "Invalid asset ID",
      });
    }

    const asset = await db.orm.public.Asset.where({ id }).first();

    if (!asset) {
      return res.status(404).json({
        message: "Asset not found",
      });
    }

    if (!asset.isActive) {
      return res.status(400).json({
        message: "Asset is already disabled",
      });
    }

    const updatedAsset = await db.orm.public.Asset.where({ id }).update({
      isActive: false,
      isDepositable: false,
      isWithdrawable: false,
    });

    return res.status(200).json({
      message: "Asset disabled successfully",
      asset: updatedAsset,
    });
  } catch (error) {
    console.error("Disable asset error:", error);

    return res.status(500).json({
      message: "Internal server error",
    });
  }
};
