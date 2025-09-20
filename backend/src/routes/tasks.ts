// src/routes/tasks.ts
import { FastifyInstance } from "fastify";
import { z } from "zod";

const TaskCreateSchema = z.object({
  projectId: z.string().cuid(),
  title: z.string().min(1),
  description: z.string().optional(),
  assigneeId: z.string().cuid().optional(),
});

export default async function taskRoutes(fastify: FastifyInstance) {
  // Authentication preHandler
  const authenticate = async (req: any, reply: any) => {
    try {
      const token = req.headers.authorization?.replace('Bearer ', '');
      if (!token) {
        return reply.code(401).send({ error: 'No token provided' });
      }
      
      const decoded = fastify.jwt.verify(token);
      req.user = decoded;
    } catch (err) {
      return reply.code(401).send({ error: 'Invalid token' });
    }
  };

  fastify.get("/:id", async (req, reply) => {
    const { id } = req.params as { id: string };
    const task = await fastify.prisma.task.findUnique({
      where: { id },
      include: {
        assignee: { select: { id: true, name: true } },
        project: { select: { id: true, name: true } }
      }
    });
    if (!task) return reply.code(404).send({ error: "Not found" });
    return task;
  });

  fastify.get("/:id/comments", async (req) => {
    const { id } = req.params as { id: string };
    return fastify.prisma.comment.findMany({
      where: { taskId: id },
      include: { author: { select: { id: true, name: true } } },
      orderBy: { createdAt: "desc" }
    });
  });

  // create task: protected + simple authorization (harus member project)
  fastify.post("/", { preHandler: [authenticate] }, async (req: any, reply) => {
    const parsed = TaskCreateSchema.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: "Invalid payload", issues: parsed.error.flatten() });

    const { userId } = req.user;

    // cek membership
    const membership = await fastify.prisma.projectMember.findUnique({
      where: { userId_projectId: { userId, projectId: parsed.data.projectId } },
    });
    if (!membership) return reply.code(403).send({ error: "Forbidden (not a project member)" });

    const task = await fastify.prisma.task.create({
      data: {
        projectId: parsed.data.projectId,
        title: parsed.data.title,
        description: parsed.data.description,
        assigneeId: parsed.data.assigneeId,
      },
      select: { id: true, title: true, status: true }
    });
    return task;
  });
}