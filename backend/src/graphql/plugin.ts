import fastify, { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { createYoga } from "graphql-yoga";
import { schema } from "./schema";
import { createLoaders } from "./loaders";

export default async function graphqlPlugin(app: FastifyInstance) {
    app.addContentTypeParser('multipart/form-data', {}, (req, payload, done) => done(null));

    const yoga = createYoga<{ req: FastifyRequest; reply: FastifyReply }>({
        schema,
        graphqlEndpoint: '/graphql',
        context: async ({ req, reply }) => {
            const prisma = app.prisma;

            let user: any = null;
            try {
                user = await (req as any).jwtVerify();
            } catch (_) {}
            const loaders = createLoaders(prisma);
            return { prisma, user, req, reply, loaders, app };
        },
    });

    app.route({
        url: yoga.graphqlEndpoint,
        method: ['GET', 'POST', 'OPTIONS'],
        handler: (req, reply) => yoga.handleNodeRequestAndResponse(req, reply, { req, reply }),
    });
}