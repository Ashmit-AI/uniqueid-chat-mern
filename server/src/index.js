import http from 'node:http';
import dotenv from 'dotenv';
import { Server } from 'socket.io';
import { createApp } from './app.js';
import { createCorsOptions } from './config/cors.js';
import { connectDatabase } from './config/db.js';
import { registerSocketHandlers } from './socket/socketHandler.js';

dotenv.config();

const PORT = Number(process.env.PORT) || 5000;
const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/uniqueid_chat';

async function startServer() {
  await connectDatabase(MONGO_URI);

  const app = createApp();
  const httpServer = http.createServer(app);
  const io = new Server(httpServer, {
    cors: createCorsOptions(),
  });

  app.set('io', io);
  registerSocketHandlers(io);

  httpServer.listen(PORT, () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
