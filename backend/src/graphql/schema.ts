import { createSchema } from "graphql-yoga";
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import type { PrismaClient } from "@prisma/client";
import type { Loaders } from "./loaders";
import { GraphQLError } from "graphql";
import { ensureMember } from "./guards";

export type GQLContext = {
    prisma: PrismaClient;
    user: { userId: string; email: string } | null;
    req: FastifyRequest;
    reply: FastifyReply;
    loaders: Loaders;
    app: FastifyInstance;
};

export const schema = createSchema({
    typeDefs: /* GraphQL */ `
    enum TaskStatus { TODO IN_PROGRESS DONE BLOCKED }
    type User { id: ID!, name: String! }
    type Comment { id: ID!, body: String!, createdAt: String!, author: User! }
    
    type CommentConnection { items: [Comment!]!, total: Int! }
    type Task {
        id: ID!
        title: String!
        status: TaskStatus!
        assignee: User
        comments(limit: Int = 20, offset: Int = 0): CommentConnection!
    }
    type TaskConnection { items: [Task!]!, total: Int! }
    
    type Project {
        id: ID!, name: String!
        description: String
        members: [User!]!
        tasks(limit: Int = 20, offset: Int = 0): TaskConnection!
    }
    
    type Query {
        project(id: ID!): Project
        task(id: ID!): Task
    }
    `,
    resolvers: {
        Query: {
            project: async (_p, { id }, ctx) => {
                const proj = await ctx.prisma.project.findUnique({ where: { id } });
                if (!proj) return null;
                try { await ensureMember((ctx.reply as any).server, ctx.user?.userId, proj.id); }
                catch (e:any) {
                    if (e.message === "UNAUTHENTICATED") throw new GraphQLError("Unauthenticated", { extensions:{ code:"UNAUTHENTICATED" }});
                    if (e.message === "FORBIDDEN") throw new GraphQLError('Forbidden', { extensions:{ code:"FORBIDDEN" }});
                    throw e;
                }
                return proj;
            },
            task: async (_: any, { id }: { id: string }, ctx: GQLContext) => {
                const t = await ctx.prisma.task.findUnique({ where: { id }, select: { id: true, projectId: true, title:true, status: true, assigneeId: true }});
                if (!t) return null;
                try { await ensureMember((ctx.reply as any).server, ctx.user?.userId, t.projectId); }
                catch (e:any) {
                    if (e.message === "UNAUTHENTICATED") throw new GraphQLError("Unauthenticated", { extensions:{ code: 'UNAUTHENTICATED' }});
                    if (e.message === "FORBIDDEN") throw new GraphQLError('Forbidden', { extensions:{ code: 'FORBIDDEN' }});
                    throw e;
                }
                return t;
            },
        },
        
        Project: {
            members: async (parent: any, _args: any, ctx: GQLContext) => {
                const memberships = await ctx.prisma.projectMember.findMany({
                    where: { projectId: parent.id },
                    select: { user: { select: { id: true, name: true } } },
                });
                return memberships.map(m => m.user);
            },
            tasks: async (parent: any, args: { limit?: number; offset?: number }, ctx: GQLContext) => {
                const limit = Math.min(Math.max(args.limit ?? 20, 1), 100);
                const offset = Math.max(args.offset ?? 0, 0);
                const [items, total] = await Promise.all([
                    ctx.prisma.task.findMany({
                        where: { projectId: parent.id },
                        orderBy: { createdAt: "desc" },
                        skip: offset,
                        take: limit,
                    }),
                    ctx.prisma.task.count({ where: { projectId: parent.id } }),
                ]);
                return { items, total };
            },
        },

        Task: {
            assignee: async (parent: any, _args: any, ctx: GQLContext) => {
                if (!parent.assigneeId) return null;
                return ctx.loaders.userById.load(parent.assigneeId);
            },
            comments: async (parent: any, args: { limit?: number; offset?: number }, ctx: GQLContext) => {
                const limit = Math.min(Math.max(args.limit ?? 20, 1), 100);
                const offset = Math.max(args.offset ?? 0, 0);
                const [items, total] = await Promise.all([
                    ctx.prisma.comment.findMany({
                        where: { taskId: parent.id },
                        orderBy: { createdAt: 'desc' },
                        skip: offset,
                        take: limit,
                        include: { author: { select: { id: true, name: true } } },
                    }),
                    ctx.prisma.comment.count({ where: { taskId: parent.id } }),
                ]);
                return { items, total };
            },
        },

        Comment: {
            author: (parent: any) => parent.author ?? null,
        }
    }
})