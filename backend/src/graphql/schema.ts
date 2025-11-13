import { createSchema } from "graphql-yoga";
import type { FastifyReply, FastifyRequest } from "fastify";
import type { PrismaClient } from "@prisma/client";

export type GQLContext = {
    prisma: PrismaClient;
    user: { userId: string; email: string } | null;
    req: FastifyRequest;
    reply: FastifyReply;
};

export const schema = createSchema({
    typeDefs: /* GraphQL */ `
    enum TaskStatus { TODO IN_PROGRESS DONE BLOCKED }
    type User { id: ID!, name: String! }
    type Comment { id: ID!, body: String!, createdAt: String!, author: User! }
    
    type CommentConnection { items: [Comment!]!, total: Int! }
    type Task {
        id: ID!, name: String!
        title: String!
        status: TaskStatus!
        assignee: User
        comments(limit: Int = 20, offset: Int = 0): CommentConnection!
    }
    type TaskConnection { items: [Task!]!, total: Int! }
    
    type Project {
        id: ID!, name: String!
        description: String!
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
            project: async (_: any, { id }: { id: string }, ctx: GQLContext) => {
                return ctx.prisma.project.findUnique({ where: { id } });
            },
            task: async (_: any, { id }: { id: string }, ctx: GQLContext) => {
                return ctx.prisma.task.findUnique({ where: { id } });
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
            assignee: (parent: any, _args: any, ctx: GQLContext) => {
                if (!parent.assigneeId) return null;
                return ctx.prisma.user.findUnique({ where: { id: parent.assigneeId } });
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