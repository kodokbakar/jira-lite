import type { FastifyInstance } from "fastify";

export async function ensureMember(app: FastifyInstance, userId: string | undefined, projectId: string) {
    if (!userId) throw new Error("UNAUTHENTICATED");
    const m = await app.prisma.projectMember.findUnique({
        where: { userId_projectId: { userId, projectId } },
        select: { role: true }
    });
    if (!m) throw new Error("FORBIDDEN");
    return m.role;
}