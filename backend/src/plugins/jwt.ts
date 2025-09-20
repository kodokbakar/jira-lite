import fp from "fastify-plugin";
import jwt from "@fastify/jwt";

export default fp(async (fastify) => {
  fastify.register(jwt, {
    secret: process.env.JWT_SECRET || "dev-secret",
    sign: { expiresIn: process.env.JWT_EXPIRES || "6h" },
  });

  fastify.decorate(
    "authenticate",
    async (request: any, reply: any) => {
      try {
        await request.jwtVerify();
      } catch (err) {
        return reply.code(401).send({ error: "Unauthorized" });
      }
    }
  );
});
