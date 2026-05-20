import {
  WebSocketGateway,
  WebSocketServer,
  OnGatewayConnection,
  OnGatewayDisconnect,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { Task } from '@prisma/client';

@WebSocketGateway({ cors: { origin: 'http://localhost:5173', credentials: true } })
export class TasksGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  handleConnection(client: Socket) {
    console.log(`WS client connected: ${client.id}`);
  }

  handleDisconnect(client: Socket) {
    console.log(`WS client disconnected: ${client.id}`);
  }

  emitTaskUpdated(taskId: string, status: string) {
    this.server.emit('task:updated', {
      id: taskId,
      status,
      timestamp: new Date().toISOString(),
    });
  }

  emitTaskCreated(task: Task) {
    this.server.emit('task:created', task);
  }

  emitTaskDeleted(taskId: string) {
    this.server.emit('task:deleted', { id: taskId });
  }
}
