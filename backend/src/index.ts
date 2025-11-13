import Fastify from "fastify";
import cors from "@fastify/cors";
import helmet from "@fastify/helmet";

import prismaPlugin from "./plugins/prisma";
import jwtPlugin from "./plugins/jwt";
import authRoutes from "./routes/auth";
import projectRoutes from "./routes/projects";
import taskRoutes from "./routes/tasks";
import commentRoutes from "./routes/comments";

import graphqlPlugin from "./graphql/plugin";

const app = Fastify({ logger: true });

async function start() {
  await app.register(cors);
  await app.register(helmet);
  await app.register(prismaPlugin);
  await app.register(jwtPlugin);

  app.get("/", async () => ({ msg: "JIRA-lite backend running 🚀" }));

  app.register(authRoutes, { prefix: "/auth" });
  app.register(projectRoutes, { prefix: "/projects" });
  app.register(taskRoutes, { prefix: "/tasks" });
  app.register(commentRoutes, { prefix: "/comments" });

  await app.register(graphqlPlugin);
  await app.listen({ port: Number(process.env.PORT) || 3000, host: "0.0.0.0" });
}
start().catch((e) => { app.log.error(e); process.exit(1); });