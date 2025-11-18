import DataLoader from "dataloader";
import type { PrismaClient } from "@prisma/client";

export function createLoaders(prisma: PrismaClient) {
    const userById = new DataLoader<string, { id: string; name: string } | null>(async (ids) => {
        const users = await prisma.user.findMany({
            where: { id: { in: ids as string[] } },
            select: { id: true, name: true },
        });
        const map = new Map(users.map(u => [u.id, u]));
        return ids.map(id => map.get(id) ?? null);
    });

    return { userById };
}

export type Loaders = ReturnType<typeof createLoaders>;