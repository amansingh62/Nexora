import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import { env } from "./config/env";
import authRoutes from "./modules/auth/authRoutes";
import walletRoutes from "./modules/wallet/walletRoutes";
import assetRoutes from "./modules/asset/assetRoutes";
import tradingPairRoutes from "./modules/tradingPair/tradingPairRoutes";
import marketRoutes from "./modules/market/marketRoutes";

const app = express();

app.use(
  cors({
    origin: env.FRONTEND_URL,
    credentials: true,
  })
);

app.use(express.json());
app.use(cookieParser());

app.use("/api/auth", authRoutes);
app.use("/api/wallets", walletRoutes);
app.use("/api/assets", assetRoutes);
app.use("/api/tradingPair", tradingPairRoutes);
app.use("/api/market", marketRoutes);

export default app;