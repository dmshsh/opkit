import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { TasksService } from './tasks.service';
import { PrismaService } from '../prisma/prisma.service';
import { TasksGateway } from './tasks.gateway';
import { TaskStatus } from '@prisma/client';

const mockTask = {
  id: 'task-1',
  title: 'Test task',
  description: null,
  status: TaskStatus.TODO,
  userId: 'user-1',
  createdAt: new Date(),
  updatedAt: new Date(),
};

const mockPrisma = {
  task: {
    findMany: jest.fn(),
    findUnique: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
  },
};

const mockGateway = {
  emitTaskCreated: jest.fn(),
  emitTaskUpdated: jest.fn(),
  emitTaskDeleted: jest.fn(),
};

describe('TasksService', () => {
  let service: TasksService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TasksService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: TasksGateway, useValue: mockGateway },
      ],
    }).compile();

    service = module.get<TasksService>(TasksService);
    jest.clearAllMocks();
  });

  describe('findAll', () => {
    it('returns tasks for the given user', async () => {
      mockPrisma.task.findMany.mockResolvedValue([mockTask]);
      const result = await service.findAll('user-1');
      expect(result).toEqual([mockTask]);
      expect(mockPrisma.task.findMany).toHaveBeenCalledWith({
        where: { userId: 'user-1' },
        orderBy: { createdAt: 'desc' },
      });
    });
  });

  describe('create', () => {
    it('creates a task and emits WS event', async () => {
      mockPrisma.task.create.mockResolvedValue(mockTask);
      const result = await service.create('user-1', { title: 'Test task' });
      expect(result).toEqual(mockTask);
      expect(mockGateway.emitTaskCreated).toHaveBeenCalledWith(mockTask);
    });
  });

  describe('update', () => {
    it('updates a task and emits WS event when status changes', async () => {
      const updated = { ...mockTask, status: TaskStatus.IN_PROGRESS };
      mockPrisma.task.findUnique.mockResolvedValue(mockTask);
      mockPrisma.task.update.mockResolvedValue(updated);

      const result = await service.update('user-1', 'task-1', {
        status: TaskStatus.IN_PROGRESS,
      });

      expect(result.status).toBe(TaskStatus.IN_PROGRESS);
      expect(mockGateway.emitTaskUpdated).toHaveBeenCalledWith(
        'task-1',
        TaskStatus.IN_PROGRESS,
      );
    });

    it('throws NotFoundException for non-existent task', async () => {
      mockPrisma.task.findUnique.mockResolvedValue(null);
      await expect(
        service.update('user-1', 'no-such-task', { title: 'x' }),
      ).rejects.toThrow(NotFoundException);
    });

    it('throws ForbiddenException when task belongs to another user', async () => {
      mockPrisma.task.findUnique.mockResolvedValue({
        ...mockTask,
        userId: 'other-user',
      });
      await expect(
        service.update('user-1', 'task-1', { title: 'x' }),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('remove', () => {
    it('deletes a task and emits WS event', async () => {
      mockPrisma.task.findUnique.mockResolvedValue(mockTask);
      mockPrisma.task.delete.mockResolvedValue(mockTask);

      const result = await service.remove('user-1', 'task-1');
      expect(result).toEqual({ deleted: true });
      expect(mockGateway.emitTaskDeleted).toHaveBeenCalledWith('task-1');
    });
  });
});
