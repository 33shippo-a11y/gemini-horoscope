export const dynamic = 'force-dynamic';
export const revalidate = 0;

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

async function sendLineNotification(dashboardUrl: string) {
  const token = process.env.LINE_CHANNEL_ACCESS_TOKEN;
  const userId = process.env.LINE_USER_ID;

  if (!token || !userId) {
    return;
  }

  const messageText = [
    '今週のふたご座占いが更新されました（毎週月曜 12:30）。',
    'こちらから確認できます：',
    dashboardUrl,
  ].join('\n');

  const res = await fetch('https://api.line.me/v2/bot/message/push', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      to: userId,
      messages: [
        {
          type: 'text',
          text: messageText,
        },
      ],
    }),
  });

  if (!res.ok) {
    const errorBody = await res.text();
    throw new Error(`LINE push failed: ${res.status} ${errorBody}`);
  }
}

const dashboardUrl =
  process.env.DASHBOARD_URL || 'https://gemini-horoscope-i6nw.vercel.app';
await sendLineNotification(dashboardUrl);
