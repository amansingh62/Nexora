import { Router } from "express";

import {
  getTradingPairs,
  getTradingPair,
  createTradingPair,
  updateTradingPair,
  updateTradingPairStatus,
} from "./tradingPairController";
import { isAuthenticated } from "../../middlewares/authMiddleware";

const router = Router();

router.get("/", getTradingPairs);
router.get("/:symbol", getTradingPair);

router.post("/", isAuthenticated, createTradingPair);
router.patch("/:id", isAuthenticated, updateTradingPair);
router.patch("/:id/status", isAuthenticated, updateTradingPairStatus);

export default router;
