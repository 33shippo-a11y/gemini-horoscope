import { NextResponse } from 'next/server';
import { kv } from '@vercel/kv';
import { scrapeAllHoroscopes } from '@/lib/scraper';

export async function GET(request: Request) {
  const authHeader = request.headers.get('authorization');
  if (
    process.env.CRON_SECRET &&
    authHeader !== `Bearer ${process.env.CRON_SECRET}`
  ) {
    return new NextResponse('Unauthorized', { status: 401 });
  }

  try {
    const data = await scrapeAllHoroscopes();
    if (process.env.KV_REST_API_URL && process.env.KV_REST_API_TOKEN) {
      await kv.set('latest_gemini_horoscope', data);
    }
    return NextResponse.json({ success: true, updatedAt: data.updatedAt });
  } catch (error) {
    console.error('Cron scraping error:', error);
    return NextResponse.json(
      { success: false, error: (error as Error).message },
      { status: 500 }
    );
  }
}