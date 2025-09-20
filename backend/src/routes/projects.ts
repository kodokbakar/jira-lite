// src/routes/projects.ts
import { FastifyInstance } from "fastify";
import { z } from "zod";

const ProjectCreateSchema = z.object({
  name: z.string().min(1),
  description: z.string().optional(),
});

export default async function projectRoutes(fastify: FastifyInstance) {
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

  // list: publik (boleh tanpa token)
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

  // detail: publik (tetap chatty untuk baseline)
  fastify.get("/:id", async (req, reply) => {
    const { id } = req.params as { id: string };
    const project = await fastify.prisma.project.findUnique({
      where: { id },
      include: {
        owner: { select: { id: true, name: true } },
        members: { include: { user: { select: { id: true, name: true } } } }
      }
    });
    if (!project) return reply.code(404).send({ error: "Not found" });
    return project;
  });

  // create: protected
  fastify.post("/", { preHandler: [authenticate] }, async (req: any, reply) => {
    const parsed = ProjectCreateSchema.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: "Invalid payload", issues: parsed.error.flatten() });

    const { userId } = req.user;
    const proj = await fastify.prisma.project.create({
      data: {
        name: parsed.data.name,
        description: parsed.data.description,
        ownerId: userId,
        members: { create: [{ userId, role: "OWNER" }] }, // owner juga jadi member OWNER
      },
      select: { id: true, name: true, ownerId: true }
    });
    return proj;
  });
}