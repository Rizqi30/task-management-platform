import { PrismaClient, Role, TaskPriority, TaskStatus } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

const SEED_TASK_IDS = {
  setupRepo: '11111111-1111-4111-8111-111111111001',
  authApi: '11111111-1111-4111-8111-111111111002',
  taskUi: '11111111-1111-4111-8111-111111111003',
  eventAudit: '11111111-1111-4111-8111-111111111004',
  writeTests: '11111111-1111-4111-8111-111111111005',
};

const SEED_COMMENT_IDS = {
  c1: '22222222-2222-4222-8222-222222222001',
  c2: '22222222-2222-4222-8222-222222222002',
  c3: '22222222-2222-4222-8222-222222222003',
  c4: '22222222-2222-4222-8222-222222222004',
};

async function main() {
  const saltRounds = 10;
  const adminPasswordHash = await bcrypt.hash('Admin123!', saltRounds);
  const userPasswordHash = await bcrypt.hash('User123!', saltRounds);

  const admin = await prisma.user.upsert({
    where: { email: 'admin@taskplatform.local' },
    update: {
      name: 'Platform Admin',
      role: Role.ADMIN,
    },
    create: {
      name: 'Platform Admin',
      email: 'admin@taskplatform.local',
      password: adminPasswordHash,
      role: Role.ADMIN,
    },
  });

  const alice = await prisma.user.upsert({
    where: { email: 'alice@taskplatform.local' },
    update: {
      name: 'Alice Pratama',
      role: Role.USER,
    },
    create: {
      name: 'Alice Pratama',
      email: 'alice@taskplatform.local',
      password: userPasswordHash,
      role: Role.USER,
    },
  });

  const bob = await prisma.user.upsert({
    where: { email: 'bob@taskplatform.local' },
    update: {
      name: 'Bob Santoso',
      role: Role.USER,
    },
    create: {
      name: 'Bob Santoso',
      email: 'bob@taskplatform.local',
      password: userPasswordHash,
      role: Role.USER,
    },
  });

  const tasks = [
    {
      id: SEED_TASK_IDS.setupRepo,
      title: 'Initialize database schemas and migrations',
      description: 'Configure PostgreSQL via Prisma and MongoDB via Mongoose.',
      status: TaskStatus.DONE,
      priority: TaskPriority.HIGH,
      createdBy: admin.id,
    },
    {
      id: SEED_TASK_IDS.authApi,
      title: 'Implement JWT authentication endpoints',
      description: 'Build register, login, and role-based guards.',
      status: TaskStatus.IN_PROGRESS,
      priority: TaskPriority.HIGH,
      createdBy: alice.id,
    },
    {
      id: SEED_TASK_IDS.taskUi,
      title: 'Build task list filtering and sorting UI',
      description: 'Support status/priority filters, search, and pagination.',
      status: TaskStatus.TODO,
      priority: TaskPriority.MEDIUM,
      createdBy: alice.id,
    },
    {
      id: SEED_TASK_IDS.eventAudit,
      title: 'Verify MongoDB event tracking payload',
      description: 'Ensure no sensitive fields are stored in event properties.',
      status: TaskStatus.TODO,
      priority: TaskPriority.HIGH,
      createdBy: bob.id,
    },
    {
      id: SEED_TASK_IDS.writeTests,
      title: 'Add unit tests for services',
      description: null,
      status: TaskStatus.TODO,
      priority: TaskPriority.LOW,
      createdBy: bob.id,
    },
  ];

  for (const task of tasks) {
    await prisma.task.upsert({
      where: { id: task.id },
      update: {
        title: task.title,
        description: task.description,
        status: task.status,
        priority: task.priority,
      },
      create: task,
    });
  }

  const comments = [
    {
      id: SEED_COMMENT_IDS.c1,
      taskId: SEED_TASK_IDS.setupRepo,
      userId: admin.id,
      content: 'Schema and indexes verified against Step 2 design.',
    },
    {
      id: SEED_COMMENT_IDS.c2,
      taskId: SEED_TASK_IDS.authApi,
      userId: bob.id,
      content: 'Make sure password hash is excluded from every response.',
    },
    {
      id: SEED_COMMENT_IDS.c3,
      taskId: SEED_TASK_IDS.authApi,
      userId: alice.id,
      content: 'Noted, will enforce explicit select on Prisma user queries.',
    },
    {
      id: SEED_COMMENT_IDS.c4,
      taskId: SEED_TASK_IDS.eventAudit,
      userId: admin.id,
      content: 'Also verify source is forced to FRONTEND on POST /events.',
    },
  ];

  for (const comment of comments) {
    await prisma.comment.upsert({
      where: { id: comment.id },
      update: {
        content: comment.content,
      },
      create: comment,
    });
  }

  console.log('Seed completed successfully:', {
    users: 3,
    tasks: tasks.length,
    comments: comments.length,
  });
}

main()
  .catch((error) => {
    console.error('Seed failed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });