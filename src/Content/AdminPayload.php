<?php

namespace Ernestdefoe\EspnCfbTicker\Content;

use Ernestdefoe\EspnCfbTicker\Scoreboard;
use Flarum\Frontend\Document;
use Illuminate\Contracts\Cache\Repository as Cache;

/**
 * The admin page's league boxes come from the server's list, never a copy in
 * the bundle; with them, why the server last failed to reach ESPN, so the
 * admin knows the visitors' browsers are fetching instead.
 */
class AdminPayload
{
    public function __construct(private Cache $cache)
    {
    }

    public function __invoke(Document $document): void
    {
        $document->payload['espnTickerLeagues'] = array_keys(Scoreboard::LEAGUES);
        $document->payload['espnTickerRanked'] = Scoreboard::RANKED;
        $document->payload['espnTickerError'] = $this->cache->get(Scoreboard::ERROR);
    }
}
