import {
  Injectable,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { TasksGateway } from './tasks.gateway';
import { CreateTaskDto } from './dto/create-task.dto';
import { UpdateTaskDto } from './dto/update-task.dto';

@Injectable()
export class TasksService {
  constructor(
    private prisma: PrismaService,
    private gateway: TasksGateway,
  ) {}

  findAll(userId: string) {
    return this.prisma.task.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async create(userId: string, dto: CreateTaskDto) {
    const task = await this.prisma.task.create({
      data: { ...dto, userId },
    });
    this.gateway.emitTaskCreated(task);
    return task;
  }

  async update(userId: string, taskId: string, dto: UpdateTaskDto) {
    await this.findTaskOrFail(userId, taskId);

    const task = await this.prisma.task.update({
      where: { id: taskId },
      data: dto,
    });

    if (dto.status) {
      this.gateway.emitTaskUpdated(task.id, task.status);
    }

    return task;
  }

  async remove(userId: string, taskId: string) {
    await this.findTaskOrFail(userId, taskId);
    await this.prisma.task.delete({ where: { id: taskId } });
    this.gateway.emitTaskDeleted(taskId);
    return { deleted: true };
  }

  private async findTaskOrFail(userId: string, taskId: string) {
    const task = await this.prisma.task.findUnique({ where: { id: taskId } });
    if (!task) throw new NotFoundException('Task not found');
    if (task.userId !== userId) throw new ForbiddenException('Access denied');
    return task;
  }
}
