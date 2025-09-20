import { PrismaClient, ProjectRole, TaskStatus } from "@prisma/client";
import { faker } from "@faker-js/faker";
import bcrypt from "bcrypt";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding…");

  // 10 users
  const users = await Promise.all(
    Array.from({ length: 10 }).map(async (_, i) => {
      const pwd = await bcrypt.hash("secret123", 10);
      return prisma.user.create({
        data: {
          name: faker.person.fullName(),
          email: `user${i+1}@example.com`,
          passwordHash: pwd,
        },
      });
    })
  );

  // 10–20 projects, owner acak
  const projectCount = faker.number.int({ min: 10, max: 20 });
  for (let p = 0; p < projectCount; p++) {
    const owner = faker.helpers.arrayElement(users);
    const project = await prisma.project.create({
      data: {
        name: faker.commerce.productName(),
        description: faker.lorem.sentences({ min: 1, max: 3 }),
        ownerId: owner.id,
      },
    });

    // members 3–8 per project
    const memberPool = faker.helpers.shuffle(users).slice(
      0,
      faker.number.int({ min: 3, max: 8 })
    );
    await prisma.projectMember.createMany({
      data: memberPool.map((u, idx) => ({
        userId: u.id,
        projectId: project.id,
        role: idx === 0 ? ProjectRole.ADMIN : ProjectRole.MEMBER,
      })),
    });

    // 50–300 tasks per project
    const taskCount = faker.number.int({ min: 50, max: 300 });
    for (let t = 0; t < taskCount; t++) {
      const assignee = faker.helpers.arrayElement(memberPool);
      const task = await prisma.task.create({
        data: {
          projectId: project.id,
          title: faker.commerce.productAdjective() + " task",
          description: faker.lorem.paragraph(),
          status: faker.helpers.arrayElement([
            TaskStatus.TODO,
            TaskStatus.IN_PROGRESS,
            TaskStatus.DONE,
            TaskStatus.BLOCKED,
          ]),
          assigneeId: assignee.id,
        },
      });

      // 2–5 comments per task
      const commentCount = faker.number.int({ min: 2, max: 5 });
      const commenters = faker.helpers.shuffle(memberPool).slice(0, commentCount);
      await prisma.comment.createMany({
        data: commenters.map((u) => ({
          taskId: task.id,
          authorId: u.id,
          body: faker.lorem.sentence(),
        })),
      });
    }
  }

  console.log("Seed done.");
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(async () => { await prisma.$disconnect(); });
