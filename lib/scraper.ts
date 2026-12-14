import * as cheerio from 'cheerio';

export interface HoroscopeItem {
  title: string;
  url: string;
  content: string;
}

export interface HoroscopeData {
  updatedAt: string;
  shiitake: HoroscopeItem;
  brutus: HoroscopeItem;
  maki: HoroscopeItem;
}

const DEFAULT_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  'Accept-Language': 'ja,en-US;q=0.9,en;q=0.8',
};

function getThisMondayStr(): string {
  const now = new Date();
  const jstNow = new Date(now.toLocaleString('en-US', { timeZone: 'Asia/Tokyo' }));
  const day = jstNow.getDay();
  const diff = jstNow.getDate() - day + (day === 0 ? -6 : 1);
  const monday = new Date(jstNow.setDate(diff));

  const yyyy = monday.getFullYear();
  const mm = String(monday.getMonth() + 1).padStart(2, '0');
  const dd = String(monday.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

async function fetchShiitake(): Promise<HoroscopeItem> {
  const candidateUrls: string[] = [];

  // 1. トップページと週間占い一覧ページから最新のふたご座（gemini）リンクを探す
  for (const indexUrl of ['https://shiitakeuranai.jp/weekly-horoscope/', 'https://shiitakeuranai.jp/']) {
    try {
      const indexRes = await fetch(indexUrl, { headers: DEFAULT_HEADERS, cache: 'no-store' });
      if (!indexRes.ok) continue;
      const indexHtml = await indexRes.text();
      const $index = cheerio.load(indexHtml);

      $index('a').each((_, el) => {
        const href = $index(el).attr('href') || '';
        const text = $index(el).text();
        if (
          href.includes('weekly-horoscope') &&
          (href.includes('gemini') || text.includes('双子座') || text.includes('ふたご座'))
        ) {
          const fullUrl = href.startsWith('http') ? href : `https://shiitakeuranai.jp${href}`;
          if (!candidateUrls.includes(fullUrl)) {
            candidateUrls.push(fullUrl);
          }
        }
      });
    } catch {
      // フォールバックURLへ進む
    }
  }

  // 2. フォールバックとして今週・先週の月曜ベースURLを追加
  const mondayStr = getThisMondayStr();
  const prevMonday = new Date(`${mondayStr}T00:00:00+09:00`);
  prevMonday.setDate(prevMonday.getDate() - 7);
  const prevMondayStr = prevMonday.toLocaleDateString('sv-SE', { timeZone: 'Asia/Tokyo' });

  for (const fallbackUrl of [
    `https://shiitakeuranai.jp/weekly-horoscope/${mondayStr}/gemini/`,
    `https://shiitakeuranai.jp/weekly-horoscope/${prevMondayStr}/gemini/`,
  ]) {
    if (!candidateUrls.includes(fallbackUrl)) {
      candidateUrls.push(fallbackUrl);
    }
  }

  for (const url of candidateUrls) {
    const res = await fetch(url, { headers: DEFAULT_HEADERS, cache: 'no-store' });
    if (!res.ok) continue;

    const html = await res.text();
    const $ = cheerio.load(html);
    const title = $('h1').first().text().trim() || `${mondayStr}週のしいたけ占い（双子座）`;
    const paragraphs: string[] = [];

    $('article p, main p, .article-body p, .entry-content p, p').each((_, el) => {
      const text = $(el).text().replace(/\s+/g, ' ').trim();
      if (
        text &&
        text.length > 25 &&
        !text.includes('プライバシーポリシー') &&
        !text.includes('利用規約') &&
        !text.includes('Cookie')
      ) {
        paragraphs.push(text);
      }
    });

    if (paragraphs.length > 0) {
      return {
        title,
        url,
        content: paragraphs.join('\n\n'),
      };
    }
  }

  throw new Error('Shiitake fetch failed for candidate URLs');
}

async function fetchBrutus(): Promise<HoroscopeItem> {
  const tagUrl = 'https://brutus.jp/tag/gemini/';
  const tagRes = await fetch(tagUrl, { headers: DEFAULT_HEADERS, cache: 'no-store' });
  if (!tagRes.ok) throw new Error(`Brutus tag fetch failed: ${tagRes.status}`);
  const tagHtml = await tagRes.text();
  const $tag = cheerio.load(tagHtml);

  let articleUrl = '';
  $tag('a').each((_, el) => {
    const href = $tag(el).attr('href');
    const text = $tag(el).text();
    if (href && text.includes('ブルータス週間占い') && !articleUrl) {
      articleUrl = href.startsWith('http') ? href : `https://brutus.jp${href}`;
    }
  });

  if (!articleUrl) throw new Error('Brutus latest article URL not found');

  const articleRes = await fetch(articleUrl, { headers: DEFAULT_HEADERS, cache: 'no-store' });
  const articleHtml = await articleRes.text();
  const $ = cheerio.load(articleHtml);

  const title = $('h1').first().text().trim() || 'ブルータス週間占い（双子座）';
  const paragraphs: string[] = [];
  $('article p, .entry-content p').each((_, el) => {
    const text = $(el).text().trim();
    if (text && !text.includes('占星術師の湊きよひろさんとともに')) {
      paragraphs.push(text);
    }
  });

  return {
    title,
    url: articleUrl,
    content: paragraphs.join('\n\n') || '本文を取得できませんでした。リンクから直接ご確認ください。',
  };
}

async function fetchMaki(): Promise<HoroscopeItem> {
  const seriesUrl = 'https://lee.hpplus.jp/column/series/makiakari/';
  const listRes = await fetch(seriesUrl, { headers: DEFAULT_HEADERS, cache: 'no-store' });
  if (!listRes.ok) throw new Error(`LEE series fetch failed: ${listRes.status}`);
  const listHtml = await listRes.text();
  const $list = cheerio.load(listHtml);

  let articleUrl = '';
  $list('a').each((_, el) => {
    const href = $list(el).attr('href') || '';
    const text = $list(el).text().trim();
    const isWeeklyArticle =
      /\/column\/\d+\//.test(href) &&
      (text.includes('今週の運勢') || href.includes('column'));

    if (isWeeklyArticle && !articleUrl) {
      articleUrl = href.startsWith('http') ? href : `https://lee.hpplus.jp${href}`;
    }
  });

  if (!articleUrl) throw new Error('Maki Akari latest article URL not found');

  const articleRes = await fetch(articleUrl, { headers: DEFAULT_HEADERS, cache: 'no-store' });
  if (!articleRes.ok) throw new Error(`LEE article fetch failed: ${articleRes.status}`);
  const articleHtml = await articleRes.text();
  const $ = cheerio.load(articleHtml);

  const title = $('h1').first().text().trim() || '真木あかりの「今週の運勢」（ふたご座）';

  const hasArticleOrMain = $('article, main').length > 0;
  const nodes = hasArticleOrMain
    ? $('article h2, article h3, article h4, article p, main h2, main h3, main h4, main p').toArray()
    : $('h2, h3, h4, p').toArray();

  let capturing = false;
  const extractedLines: string[] = [];

  for (const el of nodes) {
    const tagName = 'tagName' in el && typeof el.tagName === 'string' ? el.tagName.toLowerCase() : '';
    const text = $(el).text().replace(/\s+/g, ' ').trim();
    if (!text) continue;

    const isHeading = tagName === 'h2' || tagName === 'h3' || tagName === 'h4';
    const isGeminiHeading =
      text.includes('ふたご座') || text.includes('双子座') || text === 'ふたご座' || text === '双子座';
    const isNextZodiacHeading =
      isHeading &&
      !isGeminiHeading &&
      (text.includes('かに座') ||
        text.includes('蟹座') ||
        text.includes('しし座') ||
        text.includes('獅子座') ||
        text.includes('おとめ座') ||
        text.includes('乙女座'));

    if (!capturing) {
      if (isGeminiHeading) {
        capturing = true;
        if (!isHeading) {
          extractedLines.push(text);
        }
      }
    } else {
      if (isNextZodiacHeading) {
        break;
      }
      if (
        !text.includes('次の記事') &&
        !text.includes('前の記事') &&
        !text.includes('関連記事') &&
        !text.includes('連載一覧')
      ) {
        extractedLines.push(text);
      }
    }
  }

  return {
    title,
    url: articleUrl,
    content:
      extractedLines.join('\n\n') ||
      `記事（${articleUrl}）は取得できましたが、ふたご座の段落を自動抽出できませんでした。リンクから直接ご確認ください。`,
  };
}

export async function scrapeAllHoroscopes(previous?: HoroscopeData | null): Promise<HoroscopeData> {
  const [shiitakeRes, brutusRes, makiRes] = await Promise.allSettled([
    fetchShiitake(),
    fetchBrutus(),
    fetchMaki(),
  ]);

  const fallback = (name: string): HoroscopeItem => ({
    title: `${name}（取得エラー）`,
    url: '#',
    content: 'データの取得中にエラーが発生しました。時間を置いて再試行してください。',
  });

  const isValidPrev = (item?: HoroscopeItem) =>
    item && item.url !== '#' && !item.title.includes('取得エラー');

  const nowJst = new Date().toLocaleString('ja-JP', { timeZone: 'Asia/Tokyo' });
  return {
    updatedAt: nowJst,
    shiitake:
      shiitakeRes.status === 'fulfilled'
        ? shiitakeRes.value
        : isValidPrev(previous?.shiitake)
          ? previous!.shiitake
          : fallback('週間しいたけ占い'),
    brutus:
      brutusRes.status === 'fulfilled'
        ? brutusRes.value
        : isValidPrev(previous?.brutus)
          ? previous!.brutus
          : fallback('ブルータス週間占い'),
    maki:
      makiRes.status === 'fulfilled'
        ? makiRes.value
        : isValidPrev(previous?.maki)
          ? previous!.maki
          : fallback('真木あかりの「今週の運勢」'),
  };
}
