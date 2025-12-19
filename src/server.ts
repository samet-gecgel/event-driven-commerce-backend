import { createServer } from 'http';
import { app } from './app.js';
import { env, initializeSocket } from './config/index.js';
import { logger } from './shared/logger/index.js';

const server = createServer(app);

// Initialize Socket.IO
const io = initializeSocket(server);

export function startServer(): void {
  server.listen(env.PORT, () => {
    logger.info({
      msg: 'Server started',
      port: env.PORT,
      env: env.NODE_ENV,
      socketIO: 'enabled',
    });
  });
}

export { server, io };
