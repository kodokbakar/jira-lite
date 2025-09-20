// src/routes/auth.ts
import { FastifyInstance } from "fastify";
import { z } from "zod";
import bcrypt from "bcrypt";

const RegisterSchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  password: z.string().min(8),
});

const LoginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
});

export default async function authRoutes(fastify: FastifyInstance) {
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

  // REGISTER
  fastify.post("/register", async (req, reply) => {
    const parse = RegisterSchema.safeParse(req.body);
    if (!parse.success) {
      return reply.code(400).send({ error: "Invalid payload", issues: parse.error.flatten() });
    }
    const { name, email, password } = parse.data;

    const existing = await fastify.prisma.user.findUnique({ where: { email } });
    if (existing) return reply.code(409).send({ error: "Email already registered" });

    const passwordHash = await bcrypt.hash(password, 10);

    const user = await fastify.prisma.user.create({
      data: { name, email, passwordHash },
      select: { id: true, name: true, email: true, createdAt: true },
    });

    const token = fastify.jwt.sign({ userId: user.id, email: user.email });
    return { user, token };
  });

  // LOGIN
  fastify.post("/login", async (req, reply) => {
    const parse = LoginSchema.safeParse(req.body);
    if (!parse.success) {
      return reply.code(400).send({ error: "Invalid payload", issues: parse.error.flatten() });
    }
    const { email, password } = parse.data;

    const user = await fastify.prisma.user.findUnique({ where: { email } });
    if (!user) return reply.code(401).send({ error: "Invalid email or password" });

    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) return reply.code(401).send({ error: "Invalid email or password" });

    const token = fastify.jwt.sign({ userId: user.id, email: user.email });
    return {
      user: { id: user.id, name: user.name, email: user.email, createdAt: user.createdAt },
      token,
    };
  });

  // PROFIL SINGKAT (contoh endpoint protected)
  fastify.get("/me", { preHandler: [authenticate] }, async (req: any) => {
    const { userId } = req.user;
    const me = await fastify.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, name: true, email: true, createdAt: true, updatedAt: true },
    });
    return me;
  });
}