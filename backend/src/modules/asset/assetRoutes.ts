import { Router } from "express";
import {
    getAllAssets,
    getAsset,
    createAsset,
    updateAsset,
    deleteAsset
} from "./assetController";

const router = Router();

router.get("/", getAllAssets);
router.get("/:symbol", getAsset);

router.post("/", createAsset);
router.patch("/:id", updateAsset);
router.delete("/:id", deleteAsset);

export default router;