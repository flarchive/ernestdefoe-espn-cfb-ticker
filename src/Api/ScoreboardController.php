<?php

namespace Ernestdefoe\EspnCfbTicker\Api;

use Ernestdefoe\EspnCfbTicker\Scoreboard;
use Flarum\Settings\SettingsRepositoryInterface;
use Laminas\Diactoros\Response\JsonResponse;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;
use Psr\Http\Server\RequestHandlerInterface;

/**
 * GET /espn-cfb-ticker/scoreboard, open to guests: the bar shows to them too.
 * Takes no parameters: the leagues are the admin's choice.
 */
class ScoreboardController implements RequestHandlerInterface
{
    public function __construct(private Scoreboard $scoreboard, private SettingsRepositoryInterface $settings)
    {
    }

    public function handle(ServerRequestInterface $request): ResponseInterface
    {
        $chosen = Scoreboard::chosen($this->settings->get('ernestdefoe-espn-cfb-ticker.leagues'));
        $leagues = $this->scoreboard->get($chosen);

        // The leagues this server has no copy of: the bar asks ESPN for them
        // from the browser. Only our fixed URLs, never one a visitor sent.
        $missing = array_values(array_diff($chosen, array_column($leagues ?? [], 'id')));
        $fallback = $missing ? ['fallback' => array_map(fn ($id) => ['id' => $id, 'url' => Scoreboard::url($id)], $missing)] : [];

        if ($leagues === null) {
            return new JsonResponse(['errors' => [['status' => '502', 'code' => 'scores_unavailable']]] + $fallback, 502);
        }

        // From the copy already fetched: the filter costs ESPN nothing.
        $topOnly = Scoreboard::topOnly($this->settings->get('ernestdefoe-espn-cfb-ticker.top25'));
        foreach ($leagues as &$league) {
            if (in_array($league['id'], $topOnly, true)) {
                $league['events'] = Scoreboard::ranked($league['events']);
            }
        }

        return new JsonResponse(['leagues' => $leagues] + $fallback);
    }
}
