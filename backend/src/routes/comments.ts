import { FastifyInstance } from "fastify";
import { z } from "zod";
import { sanitizeCommentBody } from "../utils/sanitize";
import { requireProjectRole } from "../policies/projectPolicy";

const CommentCreateSchema = z.object({
  taskId: z.string().cuid(),
  body: z.string().min(1),
});

export default async function commentRoutes(fastify: FastifyInstance) {
  // POST /comments (protected)
  fastify.post("/", { 
    preHandler: [async (req: any, reply: any) => {
      try {
        await req.jwtVerify();
      } catch (err) {
        reply.send(err);
      }
    }] 
  }, async (req: any, reply) => {
    const parse = CommentCreateSchema.safeParse(req.body);
    if (!parse.success) {
      return reply.code(400).send({ error: "Invalid payload", issues: parse.error.flatten() });
    }

    const { taskId, body } = parse.data;

    // Cek task & project
    const task = await fastify.prisma.task.findUnique({
      where: { id: taskId }, select: { id: true, projectId: true }
    });
    if (!task) return reply.code(404).send({ error: "Task not found" });

    // Hanya MEMBER ke atas yang boleh komen
    await requireProjectRole(fastify, req, reply, task.projectId, "MEMBER");

    const cleanBody = sanitizeCommentBody(body);
    if (!cleanBody) return reply.code(400).send({ error: "Empty/invalid comment" });

    const comment = await fastify.prisma.comment.create({
      data: {
        taskId: task.id,
        authorId: req.user.userId,
        body: cleanBody,
      },
      select: {
        id: true, body: true, createdAt: true,
        author: { select: { id: true, name: true } }
      }
    });

    return comment;
  });
}
