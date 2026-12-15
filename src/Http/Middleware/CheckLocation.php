<?php

declare(strict_types=1);

namespace Igniter\Local\Http\Middleware;

use Closure;
use Igniter\Flame\Support\Facades\Igniter;
use Igniter\Local\Facades\Location;
use Igniter\User\Facades\AdminAuth;
use Illuminate\Http\Request;

class CheckLocation
{
    /**
     * Session key set when a Livewire request was sent home: see redirectHome().
     */
    protected const KEEP_FLASH_KEY = 'igniter.local.keep_flash';

    public function handle(Request $request, Closure $next)
    {
        if (!$request->hasSession() || !$request->session()->pull(self::KEEP_FLASH_KEY)) {
            return $this->checkLocation($request, $next);
        }

        // This is the page fetched while following a Livewire redirect: Livewire throws it away, but
        // showing the messages on it uses them up. Flash them again for the page Livewire opens next.
        $flashKey = flash()->getSessionKey();
        $messages = collect($request->session()->get($flashKey));

        $response = $this->checkLocation($request, $next);

        $messages = $messages->merge(collect($request->session()->get($flashKey)));
        if ($messages->isNotEmpty()) {
            $request->session()->flash($flashKey, $messages);
        }

        return $response;
    }

    protected function checkLocation(Request $request, Closure $next)
    {
        $location = null;
        if (Igniter::runningInAdmin()) {
            $location = $this->checkAdminLocation();
        } elseif (Igniter::hasDatabase()) {
            $location = Location::currentOrDefault();
        }

        if (!is_null($location) && !$request->route()->hasParameter('location')) {
            $request->route()->setParameter('location', $location->permalink_slug);
        }

        if (Igniter::runningInAdmin() || !$location) {
            return $next($request);
        }

        $locationParam = $request->route()->parameter('location');
        if ($locationParam && $locationParam !== $location->permalink_slug) {
            // The lookup leaves disabled locations out, so a disabled one looks like an unknown slug: say why
            if ($location->newQuery()->where('permalink_slug', $locationParam)->where('location_status', 0)->exists()) {
                flash()->error(lang('igniter.local::default.alert_location_required'));
            }

            return $this->redirectHome($request);
        }

        // AdminAuth::user() reads the session; getUser() is only set once something has resolved it
        if ($locationParam && !$location->isEnabled() && !AdminAuth::user()?->hasPermission('Admin.Locations')) {
            flash()->error(lang('igniter.local::default.alert_location_required'));

            return $this->redirectHome($request);
        }

        return $next($request);
    }

    protected function redirectHome(Request $request)
    {
        // The browser's fetch follows a Livewire request's redirect before Livewire opens the page,
        // and that fetch would use up the flashed messages: handle() keeps them one request longer.
        if ($request->hasHeader('X-Livewire') && $request->hasSession()) {
            $request->session()->put(self::KEEP_FLASH_KEY, true);
        }

        return redirect()->to(page_url('home'));
    }

    protected function checkAdminLocation()
    {
        if (!AdminAuth::check() || !$location = Location::current()) {
            return null;
        }

        // @phpstan-ignore method.notFound
        if (!AdminAuth::user()->isAssignedLocation($location)) {
            return null;
        }

        return $location;
    }
}
