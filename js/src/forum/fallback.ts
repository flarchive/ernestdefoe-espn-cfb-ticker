import getJson from './getJson';

/**
 * The browser's own copy of a league the forum could not get from ESPN.
 *
 * ESPN refuses some cloud hosts outright (a 403 to every request from an
 * Oracle Cloud server, December 2026), while its scoreboard API answers any
 * browser with `Access-Control-Allow-Origin: *`. So for the leagues the forum
 * lists under `fallback`, the visitor's browser asks ESPN itself, cut down to
 * what src/Scoreboard.php would have sent, and keeps the result for a short
 * while in sessionStorage so page views and tabs share one call per league.
 */

// Only ESPN's scoreboard API: the URL comes from our server, but is checked anyway.
const ESPN_API = /^https:\/\/site\.api\.espn\.com\/apis\/site\/v2\/sports\/[a-z/-]+\/scoreboard(?:\?[\w=&]*)?$/;
// As src/Scoreboard.php: FRESH_TTL, FINISHED_FOR.
const FRESH_MS = 45_000;
const FINISHED_FOR_MS = 7 * 86_400_000;
const KEY = 'espnTicker:';

export interface FallbackLeague {
  id: string;
  url: string;
}

const status = (e: any) => ({ type: { state: e.status?.type?.state, shortDetail: e.status?.type?.shortDetail } });

/** A game, with only what the bar draws. */
const game = (e: any) => ({
  id: String(e.id ?? ''),
  status: status(e),
  competitions: [
    {
      competitors: (e.competitions?.[0]?.competitors || []).map((c: any) => ({
        homeAway: c.homeAway,
        score: c.score,
        curatedRank: { current: c.curatedRank?.current },
        team: { abbreviation: c.team?.abbreviation, displayName: c.team?.displayName, logo: c.team?.logo },
      })),
    },
  ],
});

/** One bout of a fight card, drawn like a game: order 1 first, the winner marked. */
const bout = (b: any) => ({
  id: String(b.id ?? ''),
  status: status(b),
  competitions: [
    {
      competitors: (b.competitors || []).map((c: any) => ({
        homeAway: Number(c.order) === 1 ? 'away' : 'home',
        winner: !!c.winner,
        team: { abbreviation: c.athlete?.shortName, displayName: c.athlete?.displayName, logo: c.athlete?.flag?.href },
      })),
    },
  ],
});

/** Only the games with a Top 25 team; ESPN ranks the rest 99. */
const ranked = (e: any) => (e.competitions?.[0]?.competitors || []).some((c: any) => c.curatedRank?.current >= 1 && c.curatedRank?.current <= 25);

function parse(body: any, fight: boolean, top25: boolean): any[] {
  if (!Array.isArray(body?.events)) throw new Error('ESPN scoreboard without events');

  // Off-season ESPN keeps answering with the last game played.
  const cutoff = Date.now() - FINISHED_FOR_MS;
  const events = body.events.filter((e: any) => e && !(e.status?.type?.state === 'post' && Date.parse(e.date) < cutoff));

  // A card lists its bouts from the first prelim; the bar leads with the main event.
  if (fight) return events.flatMap((e: any) => (e.competitions || []).map(bout).reverse());

  const games = events.map(game);
  return top25 ? games.filter(ranked) : games;
}

function read(id: string): any[] | null {
  try {
    const kept = JSON.parse(sessionStorage.getItem(KEY + id) || 'null');
    return kept && Date.now() - kept.at < FRESH_MS ? kept.events : null;
  } catch {
    return null;
  }
}

function keep(id: string, events: any[]) {
  try {
    sessionStorage.setItem(KEY + id, JSON.stringify({ at: Date.now(), events }));
  } catch {
    // Private mode or a full store: the next refresh simply asks again.
  }
}

/**
 * The listed leagues as the forum would have sent them. A league ESPN also
 * refuses the browser is left out; the caller shows the error only when
 * nothing at all came back.
 */
export default async function fromBrowser(list: FallbackLeague[], fights: string[], top25: string[]): Promise<{ id: string; events: any[] }[]> {
  const settled = await Promise.all(
    list.map(async ({ id, url }) => {
      const kept = read(id);
      if (kept) return { id, events: kept };
      if (!ESPN_API.test(url)) return null;

      try {
        const { ok, data } = await getJson(url, { credentials: 'omit', referrerPolicy: 'no-referrer' });
        if (!ok) return null;
        const events = parse(data, fights.includes(id), top25.includes(id));
        keep(id, events);
        return { id, events };
      } catch {
        // Quietly: the bar shows the leagues it has, or the load error.
        return null;
      }
    })
  );

  return settled.filter((l): l is { id: string; events: any[] } => l !== null);
}
