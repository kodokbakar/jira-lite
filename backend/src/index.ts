import Fastify from "fastify";
import cors from "@fastify/cors";
import helmet from "@fastify/helmet";

import prismaPlugin from "./plugins/prisma";
import projectRoutes from "./routes/projects";
import taskRoutes from "./routes/tasks";

const app = Fastify({ logger: true });

async function start() {
  await app.register(cors);
  await app.register(helmet);
  await app.register(prismaPlugin);

  app.get("/", async () => ({ msg: "JIRA-lite backend running 🚀" }));

  app.register(projectRoutes, { prefix: "/projects" });
  app.register(taskRoutes, { prefix: "/tasks" });

  await app.listen({ port: 3000, host: "0.0.0.0" });
}
start().catch((e) => { app.log.error(e); process.exit(1); });
