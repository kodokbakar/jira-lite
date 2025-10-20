import { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { Role, hasAtLeast } from "./roles";

export async function requireProjectRole(
  app: FastifyInstance,
  req: FastifyRequest,
  reply: FastifyReply,
  projectId: string,
  minRole: Role
) {
  const userId = (req as any).user?.userId as string;
  if (!userId) return reply.code(401).send({ error: "Unauthorized" });

  const membership = await app.prisma.projectMember.findUnique({
    where: { userId_projectId: { userId, projectId } },
    select: { role: true }
  });

  if (!membership) {
    return reply.code(403).send({ error: "Forbidden (not a project member)" });
  }

  if (!hasAtLeast(membership.role as Role, minRole)) {
    return reply.code(403).send({ error: `Forbidden (requires ${minRole})` });
  }

  // lolos
  return membership.role as Role;
}
