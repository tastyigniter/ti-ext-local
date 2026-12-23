<?php

declare(strict_types=1);

namespace Igniter\Local\Tests\Http\Controllers;

use Igniter\Cart\Models\Order;
use Igniter\Local\Models\Location;
use Igniter\Local\Models\Review;
use Igniter\User\Models\User;
use Igniter\User\Models\UserRole;

it('loads reviews page', function(): void {
    actingAsSuperUser()
        ->get(route('igniter.local.reviews'))
        ->assertOk();
});

it('loads create review page', function(): void {
    actingAsSuperUser()
        ->get(route('igniter.local.reviews', ['slug' => 'create']))
        ->assertOk();
});

it('loads edit review page', function(): void {
    $review = Review::factory()->create();

    actingAsSuperUser()
        ->get(route('igniter.local.reviews', ['slug' => 'edit/'.$review->getKey()]))
        ->assertOk();
});

it('creates review', function(): void {
    $order = Order::factory()->create();

    actingAsSuperUser()
        ->post(route('igniter.local.reviews', ['slug' => 'create']), [
            'Review' => [
                'author' => 'John Doe',
                'location_id' => 1,
                'reviewable_type' => 'orders',
                'reviewable_id' => $order->getKey(),
                'quality' => 5,
                'delivery' => 5,
                'service' => 5,
                'review_text' => 'Great food!',
                'review_status' => 1,
            ],
        ], [
            'X-Requested-With' => 'XMLHttpRequest',
            'X-IGNITER-REQUEST-HANDLER' => 'onSave',
        ]);

    expect(Review::where('review_text', 'Great food!')->exists())->toBeTrue();
});

it('updates review', function(): void {
    $review = Review::factory()->create();
    $order = Order::factory()->create();

    actingAsSuperUser()
        ->post(route('igniter.local.reviews', ['slug' => 'edit/'.$review->getKey()]), [
            'Review' => [
                'location_id' => 1,
                'reviewable_type' => 'orders',
                'reviewable_id' => $order->getKey(),
                'quality' => 5,
                'delivery' => 5,
                'service' => 5,
                'review_text' => 'Great food!',
                'review_status' => 1,
            ],
        ], [
            'X-Requested-With' => 'XMLHttpRequest',
            'X-IGNITER-REQUEST-HANDLER' => 'onSave',
        ]);

    expect(Review::where('review_text', 'Great food!')->exists())->toBeTrue();
});

it('deletes review', function(): void {
    $review = Review::factory()->create();

    actingAsSuperUser()
        ->post(route('igniter.local.reviews', ['slug' => 'edit/'.$review->getKey()]), [], [
            'X-Requested-With' => 'XMLHttpRequest',
            'X-IGNITER-REQUEST-HANDLER' => 'onDelete',
        ]);

    expect(Review::where('review_id', $review->getKey())->exists())->toBeFalse();
});

it('only bulk deletes reviews of the staff locations', function(): void {
    $role = UserRole::factory()->create(['permissions' => ['Admin.Reviews' => 1]]);
    $user = User::factory()->create(['super_user' => false, 'status' => true, 'user_role_id' => $role->getKey()]);
    $user->locations()->sync([($location = Location::factory()->create())->getKey()]);
    $own = Review::factory()->create(['location_id' => $location->getKey()]);
    $other = Review::factory()->create(['location_id' => Location::factory()->create()->getKey()]);

    $this->actingAs($user->fresh(), 'igniter-admin')
        ->post(route('igniter.local.reviews'), ['checked' => [$own->getKey(), $other->getKey()]], [
            'X-Requested-With' => 'XMLHttpRequest',
            'X-IGNITER-REQUEST-HANDLER' => 'onDelete',
        ]);

    expect(Review::find($own->getKey()))->toBeNull()
        ->and(Review::find($other->getKey()))->not->toBeNull();
});
