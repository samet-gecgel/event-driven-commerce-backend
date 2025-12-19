import { Server as HttpServer } from 'http';
import { Server, Socket } from 'socket.io';
import jwt from 'jsonwebtoken';
import { env } from './env.js';
import { logger } from '../shared/logger/index.js';
import type { JwtPayload } from '../modules/auth/auth.types.js';

let io: Server | null = null;

// Extended socket with user info
export interface AuthenticatedSocket extends Socket {
  user: JwtPayload;
}

// Socket events
export const SOCKET_EVENTS = {
  // Server -> Client
  ORDER_CREATED: 'order:created',
  ORDER_UPDATED: 'order:updated',
  ORDER_CANCELLED: 'order:cancelled',
  STOCK_LOW: 'stock:low',
  STOCK_OUT: 'stock:out',
  NOTIFICATION: 'notification',

  // Client -> Server
  JOIN_ADMIN: 'join:admin',
  JOIN_USER_ORDERS: 'join:user:orders',
  LEAVE_ROOM: 'leave:room',
} as const;

// Rooms
export const ROOMS = {
  ADMIN: 'admin',
  userOrders: (userId: string) => `user:${userId}:orders`,
} as const;

export function initializeSocket(httpServer: HttpServer): Server {
  io = new Server(httpServer, {
    cors: {
      origin: env.CORS_ORIGIN,
      credentials: true,
    },
    pingTimeout: 60000,
    pingInterval: 25000,
  });

  // Authentication middleware
  io.use((socket, next) => {
    try {
      const token = socket.handshake.auth.token || socket.handshake.headers.authorization?.replace('Bearer ', '');

      if (!token) {
        return next(new Error('Authentication required'));
      }

      const decoded = jwt.verify(token, env.JWT_SECRET) as JwtPayload;
      (socket as AuthenticatedSocket).user = decoded;

      next();
    } catch (error) {
      logger.warn({ msg: 'Socket authentication failed', error });
      next(new Error('Invalid token'));
    }
  });

  io.on('connection', (socket: Socket) => {
    const authSocket = socket as AuthenticatedSocket;
    const { userId, email, role } = authSocket.user;

    logger.info({
      msg: 'Socket connected',
      socketId: socket.id,
      userId,
      email,
    });

    // Auto-join user to their orders room
    socket.join(ROOMS.userOrders(userId));

    // Admin can join admin room
    socket.on(SOCKET_EVENTS.JOIN_ADMIN, () => {
      if (role === 'ADMIN') {
        socket.join(ROOMS.ADMIN);
        logger.info({ msg: 'User joined admin room', userId, socketId: socket.id });
        socket.emit('room:joined', { room: ROOMS.ADMIN });
      } else {
        socket.emit('error', { message: 'Admin access required' });
      }
    });

    // Leave room
    socket.on(SOCKET_EVENTS.LEAVE_ROOM, (room: string) => {
      socket.leave(room);
      logger.debug({ msg: 'User left room', userId, room, socketId: socket.id });
    });

    socket.on('disconnect', (reason) => {
      logger.info({
        msg: 'Socket disconnected',
        socketId: socket.id,
        userId,
        reason,
      });
    });

    socket.on('error', (error) => {
      logger.error({ msg: 'Socket error', socketId: socket.id, userId, error });
    });
  });

  logger.info({ msg: 'Socket.IO initialized' });

  return io;
}

export function getIO(): Server {
  if (!io) {
    throw new Error('Socket.IO not initialized');
  }
  return io;
}

export function isSocketInitialized(): boolean {
  return io !== null;
}

// Emit helpers
export function emitToAdmin(event: string, data: unknown): void {
  if (!io) return;
  io.to(ROOMS.ADMIN).emit(event, data);
}

export function emitToUser(userId: string, event: string, data: unknown): void {
  if (!io) return;
  io.to(ROOMS.userOrders(userId)).emit(event, data);
}

export function emitToAll(event: string, data: unknown): void {
  if (!io) return;
  io.emit(event, data);
}