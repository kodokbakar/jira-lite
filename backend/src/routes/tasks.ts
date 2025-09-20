import { FastifyInstance } from "fastify";

export default async function taskRoutes(fastify: FastifyInstance) {
  // task detail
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

  // comments (dipisah → tambah round-trip)
  fastify.get("/:id/comments", async (req) => {
    const { id } = req.params as { id: string };
    return fastify.prisma.comment.findMany({
      where: { taskId: id },
      include: { author: { select: { id: true, name: true } } },
      orderBy: { createdAt: "desc" }
    });
  });
}
