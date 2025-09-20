import { FastifyInstance } from "fastify";

export default async function projectRoutes(fastify: FastifyInstance) {
  // list project (paging sederhana)
  fastify.get("/", async (req) => {
    const { page = "1", pageSize = "20" } = (req.query as any) || {};
    const skip = (Number(page) - 1) * Number(pageSize);
    const take = Number(pageSize);

    const [items, total] = await Promise.all([
      fastify.prisma.project.findMany({
        skip, take,
        orderBy: { createdAt: "desc" },
        select: { id: true, name: true, createdAt: true }
      }),
      fastify.prisma.project.count()
    ]);

    return { items, total, page: Number(page), pageSize: Number(pageSize) };
  });

  // project detail (tanpa tasks → sengaja pecah untuk “chatty”)
  fastify.get("/:id", async (req, reply) => {
    const { id } = req.params as { id: string };
    const project = await fastify.prisma.project.findUnique({
      where: { id },
      include: {
        owner: { select: { id: true, name: true } },
        members: {
          include: { user: { select: { id: true, name: true } } }
        }
      }
    });
    if (!project) return reply.code(404).send({ error: "Not found" });
    return project;
  });

  // tasks by project (dipisah agar UI memicu request terpisah)
  fastify.get("/:id/tasks", async (req) => {
    const { id } = req.params as { id: string };
    return fastify.prisma.task.findMany({
      where: { projectId: id },
      select: {
        id: true, title: true, status: true,
        assignee: { select: { id: true, name: true } }
      },
      orderBy: { createdAt: "desc" }
    });
  });
}
