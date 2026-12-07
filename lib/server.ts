import { connect, migrate } from '../db.js';
import { seed } from '../seed.js';
import { createApi } from './api.js';
const state = globalThis as typeof globalThis & { learningshalaDb?: ReturnType<typeof connect> };
let handler: ReturnType<typeof createApi> | undefined;
export function getApi() {
  if (!handler) {
    const db = state.learningshalaDb ??= connect();
    migrate(db);
    if (process.env.DEMO_MODE === '1') seed(db, process.env.DEMO_PASSWORD);
    handler = createApi(db);
  }
  return handler;
}
