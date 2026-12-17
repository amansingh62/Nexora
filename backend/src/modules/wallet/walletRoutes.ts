import { Router } from "express";
import { deposit, getWalletBySymbol, getWalletLedger, getWallets } from "./walletController.js";
import { isAuthenticated } from "../../middlewares/authMiddleware.js";

const router = Router();

router.get("/", isAuthenticated, getWallets);
router.get("/:symbol", isAuthenticated, getWalletBySymbol);
router.get("/:symbol/ledger", isAuthenticated, getWalletLedger);

router.post("/deposit", isAuthenticated, deposit);


export default router;