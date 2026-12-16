import http from 'http';
import { initDb } from './db';
import { createApp } from './app';
import { setupRealtimeServer } from './realtime';
import { seedDatabaseIfEmpty } from './seed';

const PORT = Number(process.env.PORT || 4000);

async function bootstrap() {
  await initDb();
  seedDatabaseIfEmpty();

  const app = createApp();
  const server = http.createServer(app);
  setupRealtimeServer(server);

  server.listen(PORT, () => {
    console.log(`[Xplorwing Flocks API] Listening on http://localhost:${PORT}`);
  });
}

bootstrap().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
