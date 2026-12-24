import type { Answer, ReviewLang } from '../src/review/types.ts';

/*
 * The only server code of the project: receives the answers of the validation game and publishes their totals.
 * Cloudflare serves the website's own files without running it. Setup: docs/validation/README.md.
 */
interface Statement { bind(...values: unknown[]): Statement; run(): Promise<unknown>; first<T>(): Promise<T | null> }
export interface Database { prepare(sql: string): Statement; batch(statements: Statement[]): Promise<unknown> }
export interface Env {
  /** Absent until a database is connected in wrangler.jsonc. */
  DB?: Database;
  ASSETS: { fetch(url: URL): Promise<Response> };
}

/** Agreements needed to approve a word, when nobody reported an error. */
const APPROVALS = 3;
const HEADER = 'Langue,Français,Nature,Traduction,Juste,À corriger,Ne sait pas,Suggestions,État';
const STATS_HEADER = 'Langue,Mots à vérifier,Vus,Approuvés,À trancher,En cours,Réponses';
interface Summary { csv: string; day: string; seen: number; approved: number; disputed: number; answers: number }

/** One line per word and device: a new answer replaces the previous one, and a repeated delivery changes nothing. */
const TABLES = [
  `CREATE TABLE IF NOT EXISTS answers (lang TEXT, fr TEXT, pos TEXT, tr TEXT, device TEXT, verdict TEXT, suggestion TEXT, listed INTEGER, date TEXT,
    PRIMARY KEY (lang, fr, pos, tr, device)) WITHOUT ROWID`,
  `CREATE TABLE IF NOT EXISTS proposals (lang TEXT, fr TEXT, tr TEXT, note TEXT, device TEXT, date TEXT,
    PRIMARY KEY (lang, fr, tr, device)) WITHOUT ROWID`,
  'CREATE TABLE IF NOT EXISTS summaries (lang TEXT PRIMARY KEY, csv TEXT, day TEXT, seen INTEGER, approved INTEGER, disputed INTEGER, answers INTEGER)',
];
const ADD_ANSWERS = `INSERT INTO answers
  SELECT value->>'lang', value->>'fr', value->>'pos', value->>'tr', ?, value->>'verdict', value->>'suggestion', value->>'listed', ? FROM json_each(?) WHERE true
  ON CONFLICT DO UPDATE SET verdict = excluded.verdict, suggestion = excluded.suggestion, listed = excluded.listed, date = excluded.date`;
const ADD_PROPOSALS = `INSERT INTO proposals
  SELECT value->>'lang', value->>'fr', value->>'tr', value->>'note', ?, ? FROM json_each(?) WHERE true
  ON CONFLICT DO UPDATE SET note = excluded.note, date = excluded.date`;
const quoted = (column: string) => `'"' || replace(${column}, '"', '""') || '"'`;
/** Written by the database, because the free plan gives a Worker 10 ms. */
const SUM_UP = `SELECT coalesce(group_concat(line, char(10)), '') AS csv, count(*) AS seen, count(CASE state WHEN 'approuvé' THEN 1 END) AS approved,
  count(CASE state WHEN 'à trancher' THEN 1 END) AS disputed, coalesce(sum(answers), 0) AS answers FROM (
  SELECT lang || ',' || ${quoted('fr')} || ',' || pos || ',' || ${quoted('tr')} || ',' || ok || ',' || fix || ',' || skip || ',' || suggestions || ',' || state AS line, state, ok + fix + skip AS answers
  FROM (SELECT *, CASE WHEN fix > 0 THEN 'à trancher' WHEN ok >= ${APPROVALS} THEN 'approuvé' ELSE 'en cours' END AS state FROM (SELECT lang, fr, pos, tr, sum(verdict = 'ok') AS ok, sum(verdict = 'fix') AS fix, sum(verdict = 'skip') AS skip, sum(suggestion <> '') AS suggestions
    FROM answers WHERE lang = ? AND listed = 1 GROUP BY fr, pos, tr))
  ORDER BY fix DESC, ok DESC, fr, tr)`;

export const clean = (value: unknown) => String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, 300);

async function asset(env: Env, url: URL, name: string): Promise<Response> {
  const response = await env.ASSETS.fetch(new URL(`/valider/data/${name}`, url));
  if (!response.ok) throw new Error(`${name}: ${response.status}`);
  return response;
}
const languages = async (env: Env, url: URL) => (await (await asset(env, url, 'index.json')).json()) as ReviewLang[];

async function receive(request: Request, env: Env, db: Database, url: URL): Promise<Response> {
  const origin = request.headers.get('Origin');
  if (origin && origin !== url.origin) return new Response('Forbidden', { status: 403 });
  const body = await request.text();
  let sent: { device?: unknown; answers?: unknown } | null = null;
  try {
    sent = body.length <= 200_000 ? JSON.parse(body) : null;
  } catch {
    // Refused below.
  }
  if (!Array.isArray(sent?.answers) || sent.answers.length > 100) return new Response('Bad request', { status: 400 });

  const known = (await languages(env, url)).map((l) => l.lang);
  const lists = new Map<string, Set<string>>();
  const answers: object[] = [];
  const proposals: object[] = [];
  for (const a of sent.answers as Partial<Answer & { kind: 'review' } & { note: string }>[]) {
    const lang = clean(a?.lang);
    const [fr, tr] = [clean(a?.fr), clean(a?.tr)];
    if (!known.includes(lang) || !fr || !tr) continue;
    if ((a.kind as string) === 'new') proposals.push({ lang, fr, tr, note: clean(a.note) });
    else if (['ok', 'fix', 'skip'].includes(a.verdict as string)) {
      if (!lists.has(lang)) lists.set(lang, new Set((await (await asset(env, url, `${lang}-ids.txt`)).text()).split('\n')));
      const pos = clean(a.pos);
      // Anyone can send anything: only words that the game really shows may appear in the public file.
      const listed = lists.get(lang)!.has(`${fr}|${pos}|${tr}`) ? 1 : 0;
      answers.push({ lang, fr, pos, tr, verdict: a.verdict, suggestion: a.verdict === 'fix' ? clean(a.suggestion) : '', listed });
    }
  }
  const device = clean(sent.device);
  const date = new Date().toISOString();
  await db.batch([
    ...TABLES.map((sql) => db.prepare(sql)),
    db.prepare(ADD_ANSWERS).bind(device, date, JSON.stringify(answers)),
    db.prepare(ADD_PROPOSALS).bind(device, date, JSON.stringify(proposals)),
  ]);
  return Response.json({ ok: true });
}

/** Public totals. Texts typed by players are left out: nobody has read them yet. `npm run validation` shows them. */
async function publish(env: Env, db: Database, url: URL, file: string, only?: string): Promise<Response> {
  const langs = (await languages(env, url)).filter((l) => !only || l.lang === only);
  if (!langs.length) return new Response('Not found', { status: 404 });
  await db.batch(TABLES.map((sql) => db.prepare(sql)));
  const parts = await Promise.all(langs.map(({ lang }) => summary(db, lang)));
  const lines =
    file === 'statistiques'
      ? [STATS_HEADER, ...parts.map((s, i) => [langs[i]!.lang, langs[i]!.words, s.seen, s.approved, s.disputed, s.seen - s.approved - s.disputed, s.answers].join(','))]
      : [HEADER, ...parts.map((s) => s.csv).filter(Boolean)];
  // The first character tells Excel that the file is in UTF-8.
  return new Response(`\uFEFF${lines.join('\n')}\n`, {
    headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Cache-Control': 'public, max-age=3600', 'Access-Control-Allow-Origin': '*', 'X-Content-Type-Options': 'nosniff' },
  });
}

/** Summed up by the first reader of each day (UTC, so in the evening in Quebec), then kept: reading it again costs one line. */
async function summary(db: Database, lang: string): Promise<Summary> {
  const day = new Date().toISOString().slice(0, 10);
  const saved = await db.prepare('SELECT * FROM summaries WHERE lang = ?').bind(lang).first<Summary>();
  if (saved?.day === day) return saved;
  const s = { ...(await db.prepare(SUM_UP).bind(lang).first<Summary>())!, day };
  // Nothing yet: the first answers must not wait for the next day.
  if (s.seen) await db.prepare('INSERT OR REPLACE INTO summaries VALUES (?, ?, ?, ?, ?, ?, ?)').bind(lang, s.csv, day, s.seen, s.approved, s.disputed, s.answers).run();
  return s;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const csv = /^\/valider\/(statistiques|bilan)(?:-([a-z]+))?\.csv$/.exec(url.pathname);
    if (!csv && url.pathname !== '/valider/reponses') return new Response('Not found', { status: 404 });
    if (request.method !== (csv ? 'GET' : 'POST')) return new Response('Method not allowed', { status: 405 });
    try {
      if (!env.DB) throw new Error('No database connected');
      return csv ? await publish(env, env.DB, url, csv[1]!, csv[2]) : await receive(request, env, env.DB, url);
    } catch (error) {
      // The game keeps its answers and tries again later.
      console.error(error);
      return new Response('Unavailable', { status: 503 });
    }
  },
};
