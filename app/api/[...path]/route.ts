import { getApi } from '@/lib/server';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export async function GET(request: Request) { return getApi()(request); }
export async function POST(request: Request) { return getApi()(request); }
