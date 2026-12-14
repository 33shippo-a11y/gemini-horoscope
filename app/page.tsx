export const dynamic = 'force-dynamic';
export const revalidate = 0;

import { kv } from '@vercel/kv';
import { HoroscopeData, scrapeAllHoroscopes } from '@/lib/scraper';

export default async function HomePage() {
  const hasKv = Boolean(process.env.KV_REST_API_URL && process.env.KV_REST_API_TOKEN);
  let data: HoroscopeData | null = null;

  if (hasKv) {
    data = await kv.get<HoroscopeData>('latest_gemini_horoscope');
  }

  if (!data || !data.maki) {
    data = await scrapeAllHoroscopes();
    if (hasKv) {
      await kv.set('latest_gemini_horoscope', data);
    }
  }

  return (
    <main className="min-h-screen bg-slate-50 py-10 px-4 sm:px-6 text-slate-800">
      <div className="max-w-7xl mx-auto">
        <header className="mb-8 border-b border-slate-200 pb-4 flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <span className="text-xs font-semibold tracking-wider uppercase text-indigo-600">
              GEMINI WEEKLY HOROSCOPE
            </span>
            <h1 className="text-2xl sm:text-3xl font-bold mt-1">
              今週のふたご座占いまとめ
            </h1>
          </div>
          <p className="text-sm text-slate-500">
            最終更新: {data.updatedAt}（毎週月曜 12:30 自動更新）
          </p>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <section className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 flex flex-col">
            <div className="flex items-center justify-between mb-4">
              <span className="px-3 py-1 bg-amber-100 text-amber-800 text-xs font-bold rounded-full">
                週間しいたけ占い
              </span>
              <a
                href={data.shiitake.url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs text-indigo-600 hover:underline"
              >
                元記事を開く ↗
              </a>
            </div>
            <h2 className="text-base font-bold mb-4 leading-snug">
              {data.shiitake.title}
            </h2>
            <div className="text-sm leading-relaxed text-slate-700 whitespace-pre-line space-y-3 flex-1">
              {data.shiitake.content}
            </div>
          </section>

          <section className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 flex flex-col">
            <div className="flex items-center justify-between mb-4">
              <span className="px-3 py-1 bg-emerald-100 text-emerald-800 text-xs font-bold rounded-full">
                ブルータス週間占い
              </span>
              <a
                href={data.brutus.url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs text-indigo-600 hover:underline"
              >
                元記事を開く ↗
              </a>
            </div>
            <h2 className="text-base font-bold mb-4 leading-snug">
              {data.brutus.title}
            </h2>
            <div className="text-sm leading-relaxed text-slate-700 whitespace-pre-line space-y-3 flex-1">
              {data.brutus.content}
            </div>
          </section>

          <section className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 flex flex-col">
            <div className="flex items-center justify-between mb-4">
              <span className="px-3 py-1 bg-rose-100 text-rose-800 text-xs font-bold rounded-full">
                真木あかりの「今週の運勢」
              </span>
              <a
                href={data.maki.url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs text-indigo-600 hover:underline"
              >
                元記事を開く ↗
              </a>
            </div>
            <h2 className="text-base font-bold mb-4 leading-snug">
              {data.maki.title}
            </h2>
            <div className="text-sm leading-relaxed text-slate-700 whitespace-pre-line space-y-3 flex-1">
              {data.maki.content}
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
