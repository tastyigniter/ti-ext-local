<?php

declare(strict_types=1);

namespace Igniter\Local\Tests\Http\Controllers;

use Igniter\Flame\Support\Facades\Igniter;

it('loads reviews settings page', function(): void {
    Igniter::partialMock()->shouldReceive('runningInAdmin')->andReturnTrue();
    actingAsSuperUser()
        ->get(route('igniter.system.extensions', ['slug' => 'edit/igniter/local/reviewsettings']))
        ->assertOk();
});

it('validates the review hints', function(string $hint, bool $passes): void {
    $config = require __DIR__.'/../../../resources/models/reviewsettings.php';
    $rules = collect($config['form']['rules'])->mapWithKeys(fn(array $rule): array => [$rule[0] => $rule[2]])->all();

    $validator = validator([
        'allow_reviews' => 1,
        'approve_reviews' => 1,
        'hints' => [['value' => 'Poor'], ['value' => $hint]],
    ], $rules);

    expect($validator->passes())->toBe($passes)
        ->and($validator->errors()->has('hints.0.value'))->toBeFalse();
})->with([
    'a valid hint' => ['Fine', true],
    'a hint too short' => ['A', false],
    'an empty hint' => ['', false],
]);
