import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { getModelToken } from '@nestjs/mongoose';
import { PassportModule } from '@nestjs/passport';
import { Test } from '@nestjs/testing';
import { jest } from '@jest/globals';
import { Role, TaskPriority, TaskStatus } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import type { App } from 'supertest/types';
import { AuthController } from './auth/auth.controller';
import { AuthService } from './auth/auth.service';
import { JwtAuthGuard } from './auth/guards/jwt-auth.guard';
import { RolesGuard } from './auth/guards/roles.guard';
import { JwtStrategy } from './auth/strategies/jwt.strategy';
import { CommentsController } from './comments/comments.controller';
import { CommentsService } from './comments/comments.service';
import { EventsController } from './events/events.controller';
import { EventsService } from './events/events.service';
import { Event, EventSource } from './events/schemas/event.schema';
import { PrismaService } from './prisma/prisma.service';
import { TasksController } from './tasks/tasks.controller';
import { TasksService } from './tasks/tasks.service';

const ALICE_ID = '11111111-1111-4111-8111-111111111111';
const ADMIN_ID = '22222222-2222-4222-8222-222222222222';
const ALICE_TASK_ID = '33333333-3333-4333-8333-333333333333';
const BOB_TASK_ID = '44444444-4444-4444-8444-444444444444';

describe('Backend API Integration (HTTP)', () => {
  let app: INestApplication<App>;
  let passwordHash: string;

  const mockPrisma = {
    user: {
      findUnique: jest.fn<(...args: unknown[]) => Promise<unknown>>(),
      create: jest.fn<(...args: unknown[]) => Promise<unknown>>(),
      findMany: jest.fn<(...args: unknown[]) => Promise<unknown>>(),
    },
    task: {
      create: jest.fn<(...args: unknown[]) => Promise<unknown>>(),
      findMany: jest.fn<(...args: unknown[]) => Promise<unknown>>(),
      count: jest.fn<(...args: unknown[]) => Promise<number>>(),
      findUnique: jest.fn<(...args: unknown[]) => Promise<unknown>>(),
      update: jest.fn<(...args: unknown[]) => Promise<unknown>>(),
      delete: jest.fn<(...args: unknown[]) => Promise<unknown>>(),
    },
    comment: {
      create: jest.fn<(...args: unknown[]) => Promise<unknown>>(),
      findMany: jest.fn<(...args: unknown[]) => Promise<unknown>>(),
      count: jest.fn<(...args: unknown[]) => Promise<number>>(),
      findUnique: jest.fn<(...args: unknown[]) => Promise<unknown>>(),
      update: jest.fn<(...args: unknown[]) => Promise<unknown>>(),
      delete: jest.fn<(...args: unknown[]) => Promise<unknown>>(),
    },
    $transaction: jest.fn(async (queries: Promise<unknown>[]) =>
      Promise.all(queries),
    ),
  };

  const mockEventModel = {
    create: jest.fn<(...args: unknown[]) => Promise<unknown>>(),
    find: jest.fn(),
    countDocuments: jest.fn(),
  };

  beforeAll(async () => {
    passwordHash = await bcrypt.hash('Password123!', 4);

    const moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          ignoreEnvFile: true,
          load: [
            () => ({
              JWT_SECRET: 'integration-test-secret',
              JWT_EXPIRES_IN: '1d',
              NODE_ENV: 'test',
            }),
          ],
        }),
        PassportModule.register({ defaultStrategy: 'jwt' }),
        JwtModule.register({
          secret: 'integration-test-secret',
          signOptions: { expiresIn: 86400 },
        }),
      ],
      controllers: [
        AuthController,
        TasksController,
        CommentsController,
        EventsController,
      ],
      providers: [
        AuthService,
        TasksService,
        CommentsService,
        EventsService,
        JwtStrategy,
        JwtAuthGuard,
        RolesGuard,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: getModelToken(Event.name), useValue: mockEventModel },
      ],
    }).compile();

    app = moduleRef.createNestApplication();
    app.use(cookieParser());
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
  });

  beforeEach(() => {
    jest.clearAllMocks();

    mockEventModel.create.mockImplementation(async (doc: unknown) => ({
      _id: { toString: () => 'evt-1' },
      ...(doc as Record<string, unknown>),
      createdAt: new Date(),
    }));

    const execMock = jest.fn<() => Promise<unknown[]>>().mockResolvedValue([
      {
        _id: 'evt-1',
        eventName: 'user.login',
        userId: ALICE_ID,
        source: EventSource.BACKEND,
        properties: { role: Role.USER },
        createdAt: new Date(),
      },
    ]);
    mockEventModel.find.mockReturnValue({
      sort: jest.fn().mockReturnValue({
        skip: jest.fn().mockReturnValue({
          limit: jest.fn().mockReturnValue({
            lean: jest.fn().mockReturnValue({ exec: execMock }),
          }),
        }),
      }),
    });
    mockEventModel.countDocuments.mockReturnValue({
      exec: jest.fn<() => Promise<number>>().mockResolvedValue(1),
    });

    mockPrisma.user.findUnique.mockImplementation(async (args: unknown) => {
      const { where } = args as { where: { id?: string; email?: string } };
      if (where.email === 'alice@taskplatform.local' || where.id === ALICE_ID) {
        return {
          id: ALICE_ID,
          name: 'Alice',
          email: 'alice@taskplatform.local',
          role: Role.USER,
          password: passwordHash,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
      }
      if (where.email === 'admin@taskplatform.local' || where.id === ADMIN_ID) {
        return {
          id: ADMIN_ID,
          name: 'Admin',
          email: 'admin@taskplatform.local',
          role: Role.ADMIN,
          password: passwordHash,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
      }
      return null;
    });
  });

  afterAll(async () => {
    await app.close();
  });

  async function loginAs(email: string): Promise<string[]> {
    const res = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email, password: 'Password123!' })
      .expect(200);

    expect(res.body.user).not.toHaveProperty('password');
    return res.headers['set-cookie'] as unknown as string[];
  }

  it('rejects unauthenticated requests with 401 and blocks role escalation on register', async () => {
    await request(app.getHttpServer()).get('/auth/me').expect(401);
    await request(app.getHttpServer()).get('/tasks').expect(401);

    await request(app.getHttpServer())
      .post('/auth/register')
      .send({
        name: 'Attacker',
        email: 'attacker@taskplatform.local',
        password: 'Password123!',
        role: 'ADMIN',
      })
      .expect(400);
  });

  it('enforces USER vs ADMIN access on /events and /tasks ownership', async () => {
    const aliceCookies = await loginAs('alice@taskplatform.local');
    const adminCookies = await loginAs('admin@taskplatform.local');

    // USER cannot access ADMIN-only endpoints
    await request(app.getHttpServer())
      .get('/events')
      .set('Cookie', aliceCookies)
      .expect(403);

    await request(app.getHttpServer())
      .get('/auth/users')
      .set('Cookie', aliceCookies)
      .expect(403);

    // ADMIN can access event logs
    const eventsRes = await request(app.getHttpServer())
      .get('/events?page=1&limit=10')
      .set('Cookie', adminCookies)
      .expect(200);
    expect(eventsRes.body.data).toHaveLength(1);

    // USER cannot access another user's task
    mockPrisma.task.findUnique.mockResolvedValue({
      id: BOB_TASK_ID,
      createdBy: '99999999-9999-4999-8999-999999999999',
      title: 'Bob Task',
      status: TaskStatus.TODO,
      priority: TaskPriority.MEDIUM,
    });
    await request(app.getHttpServer())
      .get(`/tasks/${BOB_TASK_ID}`)
      .set('Cookie', aliceCookies)
      .expect(403);
  });

  it('validates comment author filter & sort allowlist, and forces FRONTEND source on POST /events', async () => {
    const aliceCookies = await loginAs('alice@taskplatform.local');

    mockPrisma.task.findUnique.mockResolvedValue({
      id: ALICE_TASK_ID,
      createdBy: ALICE_ID,
    });
    mockPrisma.comment.findMany.mockResolvedValue([]);
    mockPrisma.comment.count.mockResolvedValue(0);

    await request(app.getHttpServer())
      .get(
        `/tasks/${ALICE_TASK_ID}/comments?page=1&limit=5&search=api&userId=${ALICE_ID}&sortBy=createdAt&sortOrder=asc`,
      )
      .set('Cookie', aliceCookies)
      .expect(200);

    // Reject client attempt to spoof source=BACKEND
    await request(app.getHttpServer())
      .post('/events')
      .set('Cookie', aliceCookies)
      .send({
        eventName: 'page.viewed',
        source: 'BACKEND',
        properties: { path: '/tasks' },
      })
      .expect(400);

    // Valid frontend event gets source=FRONTEND & userId from JWT
    const evtRes = await request(app.getHttpServer())
      .post('/events')
      .set('Cookie', aliceCookies)
      .send({
        eventName: 'page.viewed',
        properties: { path: '/tasks' },
      })
      .expect(201);

    expect(evtRes.body.event.source).toBe(EventSource.FRONTEND);
    expect(evtRes.body.event.userId).toBe(ALICE_ID);
  });

  it('enforces comment ownership on PATCH /comments/:id and DELETE /comments/:id', async () => {
    const aliceCookies = await loginAs('alice@taskplatform.local');
    const adminCookies = await loginAs('admin@taskplatform.local');
    const COMMENT_ID = '55555555-5555-4555-8555-555555555555';

    mockPrisma.comment.findUnique.mockResolvedValue({
      id: COMMENT_ID,
      taskId: ALICE_TASK_ID,
      userId: '99999999-9999-4999-8999-999999999999',
    });

    await request(app.getHttpServer())
      .patch(`/comments/${COMMENT_ID}`)
      .set('Cookie', aliceCookies)
      .send({ content: 'Cannot edit others comment' })
      .expect(403);

    mockPrisma.comment.update.mockResolvedValue({
      id: COMMENT_ID,
      taskId: ALICE_TASK_ID,
      userId: '99999999-9999-4999-8999-999999999999',
      content: 'Admin moderated',
      createdAt: new Date(),
      updatedAt: new Date(),
      user: { id: '99999999-9999-4999-8999-999999999999', name: 'Bob', role: Role.USER },
    });

    await request(app.getHttpServer())
      .patch(`/comments/${COMMENT_ID}`)
      .set('Cookie', adminCookies)
      .send({ content: 'Admin moderated' })
      .expect(200);

    mockPrisma.comment.delete.mockResolvedValue({ id: COMMENT_ID });

    await request(app.getHttpServer())
      .delete(`/comments/${COMMENT_ID}`)
      .set('Cookie', adminCookies)
      .expect(200);
  });
});