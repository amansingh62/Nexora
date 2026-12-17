import { db } from "../../prisma/db.js";

type RegisterUserInput = {
  name: string;
  email: string;
  passwordHash: string;
};

export async function registerUserWithWallets(input: RegisterUserInput) {
  return db.transaction(async (tx) => {
    const user = await tx.orm.public.User.create({
      name: input.name,
      email: input.email,
      passwordHash: input.passwordHash,
    });

    const assets = await tx.orm.public.Asset
      .where({ isActive: true })
      .all();

    for (const asset of assets) {
      await tx.orm.public.Wallet.create({
        userId: user.id,
        assetId: asset.id,
        available: "0",
        locked: "0",
        status: "ACTIVE",
      });

      await tx.orm.public.LedgerAccount.create({
        code: `USER:${user.id}:${asset.id}:AVAILABLE`,
        assetId: asset.id,
        type: "USER_AVAILABLE",
        userId: user.id,
      });

      await tx.orm.public.LedgerAccount.create({
        code: `USER:${user.id}:${asset.id}:LOCKED`,
        assetId: asset.id,
        type: "USER_LOCKED",
        userId: user.id,
      });
    }

    return user;
  });
}