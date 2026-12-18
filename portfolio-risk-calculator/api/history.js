// GET /api/history?tickers=AAPL,NVDA,MSFT&years=2
//
// Vercel serverless function. It fetches daily split- and dividend-adjusted
// closes from Twelve Data and returns them in the normalized format of
// docs/DATA_SPECIFICATION.md section 3.
//
// Security rules:
// - The API key comes from the MARKET_DATA_API_KEY environment variable and
//   is never sent to the browser or written to logs. (Twelve Data takes the
//   key as a URL parameter, so request URLs are never logged.)
// - Only tickers in ALLOWED_TICKERS (default AAPL, NVDA, MSFT) and periods of
//   1, 2, 3 or 5 years are accepted, so visitors can't spend the provider
//   quota on arbitrary requests.
// - Responses are cached for a day by Vercel's CDN and in memory, and each
//   visitor is rate limited.
//
// Everything is in this one file because Vercel turns each file in api/
// into its own function.

const PROVIDER_URL = 'https://api.twelvedata.com/time_series';
const DEFAULT_ALLOWED_TICKERS = 'AAPL,NVDA,MSFT';
const ALLOWED_YEARS = new Set([1, 2, 3, 5]);
const DEFAULT_YEARS = 2;
const MAX_TICKERS = 10;
const TICKER_PATTERN = /^[A-Z0-9.-]{1,10}$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const FETCH_BUFFER_DAYS = 10; // Extra history so the lookback window is always covered
const FETCH_TIMEOUT_MS = 15_000;
const CDN_CACHE_SECONDS = 24 * 60 * 60;
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;
const RATE_LIMIT_MAX_REQUESTS = 30;
const MAX_TRACKED = 5_000;

export const ATTRIBUTION = 'Market data provided by Twelve Data (twelvedata.com)';

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function json(status, body, headers = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', ...headers },
  });
}

export function allowedTickers(env) {
  return (env.ALLOWED_TICKERS || DEFAULT_ALLOWED_TICKERS)
    .split(',')
    .map((t) => t.trim().toUpperCase())
    .filter(Boolean);
}

export function parseQuery(url, env) {
  const tickers = (url.searchParams.get('tickers') ?? '')
    .split(',')
    .map((t) => t.trim().toUpperCase())
    .filter(Boolean);
  if (tickers.length === 0) throw new HttpError(400, 'Give at least one ticker, for example ?tickers=AAPL,MSFT.');
  if (tickers.length > MAX_TICKERS) throw new HttpError(400, `Give at most ${MAX_TICKERS} tickers.`);
  if (new Set(tickers).size !== tickers.length) throw new HttpError(400, 'Each ticker can only appear once.');

  const allowed = allowedTickers(env);
  for (const ticker of tickers) {
    if (!TICKER_PATTERN.test(ticker)) {
      throw new HttpError(400, `"${ticker.slice(0, 12)}" is not a valid ticker.`);
    }
    if (!allowed.includes(ticker)) {
      throw new HttpError(400, `${ticker} isn't supported. Supported tickers: ${allowed.join(', ')}.`);
    }
  }

  const yearsText = url.searchParams.get('years') ?? String(DEFAULT_YEARS);
  const years = Number(yearsText);
  if (!ALLOWED_YEARS.has(years)) {
    throw new HttpError(400, `years must be one of ${[...ALLOWED_YEARS].join(', ')}.`);
  }
  return { tickers, years };
}

/** The calendar date (YYYY-MM-DD) at `date` in the given IANA time zone. */
export function dateInTimeZone(date, timeZone) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

/**
 * Converts a Twelve Data time_series response into a normalized series.
 * The bar for the current date in the exchange's time zone is dropped,
 * because during trading hours its "close" is still changing.
 */
export function normalizeTwelveData(body, ticker, now) {
  if (!body || body.status !== 'ok' || !Array.isArray(body.values)) {
    const code = Number(body?.code);
    if (code === 429) throw new HttpError(429, 'The data provider’s rate limit was reached. Try again in a minute.');
    if (code === 400 || code === 404) throw new HttpError(404, `No price history was found for ${ticker}.`);
    if (code === 401 || code === 403) throw new HttpError(502, 'The data provider rejected the server’s API key.');
    throw new HttpError(502, `The data provider returned an error for ${ticker}.`);
  }
  const currency = body.meta?.currency ?? 'USD';
  if (currency !== 'USD') throw new HttpError(400, `${ticker} is priced in ${currency}. Only USD is supported.`);

  const timeZone = body.meta?.exchange_timezone || 'America/New_York';
  const today = dateInTimeZone(now, timeZone);
  const rows = body.values
    .map((v) => ({ date: String(v?.datetime ?? '').slice(0, 10), close: Number(v?.close) }))
    .filter((row) => row.date < today)
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));

  rows.forEach((row, k) => {
    if (!DATE_PATTERN.test(row.date)) {
      throw new HttpError(502, `The data provider sent an invalid date for ${ticker}.`);
    }
    if (k > 0 && row.date === rows[k - 1].date) {
      throw new HttpError(502, `The data provider sent ${row.date} twice for ${ticker}.`);
    }
    if (!Number.isFinite(row.close) || row.close <= 0) {
      throw new HttpError(502, `The data provider sent an invalid price for ${ticker} on ${row.date}.`);
    }
  });
  if (rows.length === 0) throw new HttpError(404, `No completed trading days were found for ${ticker}.`);

  return {
    ticker,
    currency: 'USD',
    price_type: 'adjusted_close',
    source: 'twelvedata',
    is_fictional: false,
    retrieved_at: now.toISOString(),
    dates: rows.map((r) => r.date),
    adj_close: rows.map((r) => r.close),
  };
}

export function providerStartDate(now, years) {
  const start = new Date(now);
  start.setUTCFullYear(start.getUTCFullYear() - years);
  start.setUTCDate(start.getUTCDate() - FETCH_BUFFER_DAYS);
  return start.toISOString().slice(0, 10);
}

async function fetchFromProvider(ticker, years, apiKey, now, fetchImpl) {
  const params = new URLSearchParams({
    symbol: ticker,
    interval: '1day',
    start_date: providerStartDate(now, years),
    adjust: 'all', // Adjust for both splits and dividends
    order: 'asc',
    outputsize: '5000',
    apikey: apiKey,
  });
  let response;
  try {
    response = await fetchImpl(`${PROVIDER_URL}?${params}`, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
  } catch {
    throw new HttpError(504, 'The data provider didn’t respond. Try again shortly.');
  }
  let body;
  try {
    body = await response.json();
  } catch {
    throw new HttpError(502, 'The data provider sent an unreadable response.');
  }
  if (response.status === 429) body = { status: 'error', code: 429 };
  return normalizeTwelveData(body, ticker, now);
}

/**
 * Builds a request handler. Each handler has its own in-memory cache and rate
 * limiter. Tests pass a fake `fetchImpl`, `env` and `now`.
 */
export function createHistoryHandler({
  env = process.env,
  fetchImpl = (...args) => fetch(...args),
  now = () => new Date(),
} = {}) {
  const cache = new Map();
  const requestLog = new Map();

  function checkRateLimit(visitor, nowMs) {
    const recent = (requestLog.get(visitor) ?? []).filter((t) => nowMs - t < RATE_LIMIT_WINDOW_MS);
    if (recent.length >= RATE_LIMIT_MAX_REQUESTS) {
      throw new HttpError(429, 'Too many requests. Please wait a few minutes and try again.');
    }
    recent.push(nowMs);
    if (requestLog.size >= MAX_TRACKED) requestLog.clear();
    requestLog.set(visitor, recent);
  }

  return async function handleHistory(request) {
    try {
      if (request.method !== 'GET') throw new HttpError(405, 'Only GET is supported.');
      const current = now();
      const visitor = request.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'unknown';
      checkRateLimit(visitor, current.getTime());

      const { tickers, years } = parseQuery(new URL(request.url), env);
      const apiKey = env.MARKET_DATA_API_KEY;
      if (!apiKey) {
        throw new HttpError(503, 'Live market data isn’t set up on this server yet. Use the sample data instead.');
      }

      const day = current.toISOString().slice(0, 10);
      const series = [];
      // One request at a time, to stay inside the provider's per-minute limit.
      for (const ticker of tickers) {
        const key = `${ticker}:${years}:${day}`;
        let entry = cache.get(key);
        if (!entry) {
          entry = await fetchFromProvider(ticker, years, apiKey, current, fetchImpl);
          if (cache.size >= MAX_TRACKED) cache.clear();
          cache.set(key, entry);
        }
        series.push(entry);
      }

      return json(
        200,
        { series, attribution: ATTRIBUTION },
        { 'Cache-Control': `public, max-age=3600, s-maxage=${CDN_CACHE_SECONDS}, stale-while-revalidate=3600` },
      );
    } catch (error) {
      if (error instanceof HttpError) {
        return json(error.status, { error: error.message }, { 'Cache-Control': 'no-store' });
      }
      // Log only the error type: messages from fetch can contain the request URL.
      console.error('api/history: unexpected error', error?.name ?? 'unknown');
      return json(500, { error: 'Unexpected server error.' }, { 'Cache-Control': 'no-store' });
    }
  };
}

const defaultHandler = createHistoryHandler();

export function GET(request) {
  return defaultHandler(request);
}
