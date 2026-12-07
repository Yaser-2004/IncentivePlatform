import { connect } from '../db.js';
import { createApi } from './api.js';
const state = globalThis as typeof globalThis & { learningshalaPostgres?: ReturnType<typeof connect> };
let handler: ReturnType<typeof createApi> | undefined;
export function getApi() {
  if (!handler) handler = createApi(state.learningshalaPostgres ??= connect());
  return handler;
}
