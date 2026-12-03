import { app } from './app.js';
import { env } from './config/env.js';
import { disconnectPrisma, prisma } from './lib/prisma.js';

async function main(): Promise<void> {
  await prisma.$connect();
  console.log('Database connected');
  app.listen(env.apiPort, () => {
    console.log(`API listening on http://localhost:${env.apiPort}/api`);
  });
}

main().catch(async (err) => {
  console.error('Failed to start server', err);
  await disconnectPrisma();
  process.exit(1);
});

process.on('SIGTERM', async () => {
  await disconnectPrisma();
  process.exit(0);
});