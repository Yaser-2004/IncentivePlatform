import { getApi } from '@/lib/server';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
async function handle(request: Request) {
  try { return await getApi()(request); }
  catch (error) {
    console.error('API initialization failed:', error);
    return Response.json({ error: 'The database is unavailable. Please contact your administrator to complete the hosting setup.' }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
  }
}
export const GET = handle;
export const POST = handle;
