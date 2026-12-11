import type { Request, Response } from "express";
import bcrypt from "bcrypt";

import { db } from "../../prisma/db.js";
import {
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from "../../utils/tokens.js";
import { setAuthCookies } from "../../utils/cookies.js";

const REFRESH_TOKEN_TTL = 7 * 24 * 60 * 60 * 1000;

const publicUser = (user: {
  id: string;
  name: string;
  email: string;
  createdAt: Date;
}) => ({
  id: user.id,
  name: user.name,
  email: user.email,
  createdAt: user.createdAt,
});

const createRefreshToken = async (userId: string) => {
  const refreshToken = signRefreshToken(userId);

  await db.orm.public.RefreshToken.create({
    token: refreshToken,
    userId,
    expiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL),
  });

  return refreshToken;
};

export const register = async (req: Request, res: Response) => {
  try {
    const { name, email, password } = req.body;

    if (
      typeof name !== "string" ||
      typeof email !== "string" ||
      typeof password !== "string" ||
      !name.trim() ||
      !email.trim() ||
      password.length < 8
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Valid name, email and password are required. Password must be at least 8 characters.",
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    const existingUser = await db.orm.public.User.whereUnique({
      email: normalizedEmail,
    }).first();

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "Email already registered",
      });
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const user = await db.orm.public.User.create({
      name: name.trim(),
      email: normalizedEmail,
      passwordHash,
    });

    const accessToken = signAccessToken(user.id);
    const refreshToken = await createRefreshToken(user.id);

    setAuthCookies(res, accessToken, refreshToken);

    return res.status(201).json({
      success: true,
      message: "Registration successful",
      user: publicUser(user),
    });
  } catch (error) {
    console.error("Register error:", error);

    return res.status(500).json({
      success: false,
      message: "Registration failed",
    });
  }
};

export const login = async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body;

    if (
      typeof email !== "string" ||
      typeof password !== "string" ||
      !email.trim() ||
      !password
    ) {
      return res.status(400).json({
        success: false,
        message: "Email and password are required",
      });
    }

    const user = await db.orm.public.User.whereUnique({
      email: email.trim().toLowerCase(),
    }).first();

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password",
      });
    }

    const isPasswordValid = await bcrypt.compare(password, user.passwordHash);

    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password",
      });
    }

    const accessToken = signAccessToken(user.id);
    const refreshToken = await createRefreshToken(user.id);

    setAuthCookies(res, accessToken, refreshToken);

    return res.status(200).json({
      success: true,
      message: "Login successful",
      user: publicUser(user),
    });
  } catch (error) {
    console.error("Login error:", error);

    return res.status(500).json({
      success: false,
      message: "Login failed",
    });
  }
};

export const refresh = async (req: Request, res: Response) => {
  try {
    const refreshToken = req.cookies?.refreshToken;

    if (!refreshToken) {
      return res.status(401).json({
        success: false,
        message: "Refresh token missing",
      });
    }

    const payload = verifyRefreshToken(refreshToken);

    if (!payload || typeof payload.userId !== "string") {
      return res.status(401).json({
        success: false,
        message: "Invalid refresh token",
      });
    }

    const storedToken = await db.orm.public.RefreshToken.whereUnique({
      token: refreshToken,
    }).first();

    if (!storedToken) {
      return res.status(401).json({
        success: false,
        message: "Refresh token revoked or invalid",
      });
    }

    if (storedToken.expiresAt.getTime() <= Date.now()) {
      await db.orm.public.RefreshToken.whereUnique({
        token: refreshToken,
      }).delete();

      return res.status(401).json({
        success: false,
        message: "Refresh token expired",
      });
    }

    if (storedToken.userId !== payload.userId) {
      return res.status(401).json({
        success: false,
        message: "Refresh token mismatch",
      });
    }

    const user = await db.orm.public.User.whereUnique({
      id: storedToken.userId,
    }).first();

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "User not found",
      });
    }

    await db.orm.public.RefreshToken.whereUnique({
      token: refreshToken,
    }).delete();

    const accessToken = signAccessToken(user.id);
    const newRefreshToken = await createRefreshToken(user.id);

    setAuthCookies(res, accessToken, newRefreshToken);

    return res.status(200).json({
      success: true,
      message: "Tokens refreshed successfully",
    });
  } catch (error) {
    console.error("Refresh error:", error);

    return res.status(401).json({
      success: false,
      message: "Refresh token invalid or expired",
    });
  }
};

export const me = async (req: Request, res: Response) => {
  try {
    const userId = req.userId;

    if (typeof userId !== "string") {
      return res.status(401).json({
        success: false,
        message: "Unauthorized",
      });
    }

    const user = await db.orm.public.User.whereUnique({ id: userId }).first();

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    return res.status(200).json({
      success: true,
      user: publicUser(user),
    });
  } catch (error) {
    console.error("Me error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch user",
    });
  }
};

export const logout = async (req: Request, res: Response) => {
  try {
    const refreshToken = req.cookies?.refreshToken;

    if (refreshToken) {
      await db.orm.public.RefreshToken.whereUnique({
        token: refreshToken,
      }).delete();
    }

    res.clearCookie("accessToken");
    res.clearCookie("refreshToken");

    return res.status(200).json({
      success: true,
      message: "Logout successful",
    });
  } catch (error) {
    console.error("Logout error:", error);

    return res.status(500).json({
      success: false,
      message: "Logout failed",
    });
  }
};
