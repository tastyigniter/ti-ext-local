<?php

declare(strict_types=1);

namespace Igniter\Local\Tests\Http\Middleware;

use Igniter\Local\Facades\Location;
use Igniter\Local\Http\Middleware\CheckLocation;
use Igniter\Local\Models\Location as LocationModel;
use Igniter\User\Facades\AdminAuth;
use Igniter\User\Models\User;
use Illuminate\Support\Facades\Route;

it('handles request correctly', function(): void {
    Route::get('test-route/{location}', fn(): string => 'ok')->middleware(CheckLocation::class);

    $location = LocationModel::factory()->create([
        'permalink_slug' => 'test-location',
    ]);

    Location::shouldReceive('currentOrDefault')->andReturn($location);

    $this->get('test-route/test-location')->assertStatus(200);

    expect(request()->route('location'))->toBe($location->permalink_slug);
});

it('handles admin request correctly', function(): void {
    Route::get('admin/test-route/{location}', fn(): string => 'ok')->middleware(CheckLocation::class);

    $location = LocationModel::factory()->create([
        'permalink_slug' => 'test-location',
    ]);

    Location::shouldReceive('currentOrDefault')->andReturn($location);

    $this->get('admin/test-route/test-location')->assertStatus(200);

    expect(request()->route('location'))->toBe($location->permalink_slug);
});

it('redirects when location route parameter does not match current location slug', function(): void {
    Route::get('test-route/{location}', fn(): string => 'ok')->middleware(CheckLocation::class);

    $location = LocationModel::factory()->create([
        'permalink_slug' => 'test-location',
    ]);

    Location::shouldReceive('currentOrDefault')->andReturn($location);

    $this->get('test-route/wrong-location')
        ->assertStatus(302)
        ->assertRedirect(page_url('home'));
});

it('says why when the location in the url is disabled', function(int $status, bool $flashed): void {
    Route::get('test-route/{location}', fn(): string => 'ok')->middleware(CheckLocation::class);

    $location = LocationModel::factory()->create(['permalink_slug' => 'test-location']);
    LocationModel::factory()->create(['permalink_slug' => 'other-location', 'location_status' => $status]);
    Location::shouldReceive('currentOrDefault')->andReturn($location);

    $this->get('test-route/other-location')->assertRedirect(page_url('home'));

    expect(flash()->messages()->isNotEmpty())->toBe($flashed);
})->with([
    'disabled' => [0, true],
    'enabled elsewhere' => [1, false],
]);

it('keeps the reason for the page Livewire opens after the browser follows its redirect', function(): void {
    Route::get('test-route/{location}', fn(): string => 'ok')->middleware(['web', CheckLocation::class]);
    // Like the storefront, home shows the flashed messages, which takes them out of the session
    Route::get('test-home', fn(): int => flash()->all()->count())->middleware(['web', CheckLocation::class]);

    $location = LocationModel::factory()->create(['permalink_slug' => 'test-location', 'location_status' => 0]);
    Location::shouldReceive('currentOrDefault')->andReturn($location, null);
    AdminAuth::shouldReceive('user')->andReturnNull();

    // A Livewire update on the disabled location's page is sent home
    $this->withHeader('X-Livewire', '')->get('test-route/test-location')->assertRedirect(page_url('home'));
    $flashKey = flash()->getSessionKey();

    // The browser's fetch follows the redirect and gets a page Livewire throws away...
    $this->flushHeaders()->get('test-home')->assertOk();
    // ...so the reason must still be there for the page Livewire opens next, and gone after it
    expect(collect(session($flashKey))->pluck('message')->all())
        ->toBe([lang('igniter.local::default.alert_location_required')]);

    $this->get('test-home')->assertOk();
    expect(session($flashKey))->toBeNull();
});

it('redirects when location is disabled and admin does not have permission', function(): void {
    Route::get('test-route/{location}', fn(): string => 'ok')->middleware(CheckLocation::class);

    $location = LocationModel::factory()->create([
        'permalink_slug' => 'test-location',
        'location_status' => 0,
    ]);

    Location::shouldReceive('currentOrDefault')->andReturn($location);
    AdminAuth::shouldReceive('user->hasPermission')->andReturn(false);

    $this->get('test-route/test-location')
        ->assertStatus(302)
        ->assertRedirect(page_url('home'));
});

it('lets staff who manage locations open a disabled location', function(): void {
    Route::get('test-route/{location}', fn(): string => 'ok')->middleware(CheckLocation::class);

    $location = LocationModel::factory()->create([
        'permalink_slug' => 'test-location',
        'location_status' => 0,
    ]);
    Location::shouldReceive('currentOrDefault')->andReturn($location);

    // Signed in through the session only, as on a storefront page
    $user = User::factory()->superUser()->create();
    $this->withSession([AdminAuth::getName() => $user->getKey()]);

    $this->get('test-route/test-location')->assertOk();
});

it('checks admin location correctly', function(): void {
    Route::get('admin/test-route', fn(): string => 'ok')->middleware(CheckLocation::class);

    $user = User::factory()->superUser()->create();
    $location = LocationModel::factory()->create([
        'permalink_slug' => 'test-location',
    ]);

    AdminAuth::shouldReceive('check')->andReturn(true);
    Location::shouldReceive('resetSession')->andReturnNull();
    Location::shouldReceive('current')->andReturn($location);
    AdminAuth::shouldReceive('user')->andReturn($user);

    $this->get('admin/test-route');

    expect(request()->route('location'))->toBe($location->permalink_slug);
});

it('checks admin location fails when user not assigned to location', function(): void {
    Route::get('admin/test-route', fn(): string => 'ok')->middleware(CheckLocation::class);

    $user = User::factory()->create();
    $location = LocationModel::factory()->create([
        'permalink_slug' => 'test-location',
    ]);

    AdminAuth::shouldReceive('check')->andReturn(true);
    Location::shouldReceive('resetSession')->andReturnNull();
    Location::shouldReceive('current')->andReturn($location);
    AdminAuth::shouldReceive('user')->andReturn($user);

    $this->get('admin/test-route');

    expect(request()->route('location'))->toBeNull();
});
