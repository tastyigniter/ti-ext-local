<?php

declare(strict_types=1);

namespace Igniter\Local\Tests\MainMenuWidgets;

use Igniter\Admin\Classes\MainMenuItem;
use Igniter\Local\Facades\Location as LocationFacade;
use Igniter\Local\Http\Controllers\Locations;
use Igniter\Local\MainMenuWidgets\LocationPicker;
use Igniter\Local\Models\Location;
use Igniter\User\Models\User;
use Illuminate\Http\RedirectResponse;

beforeEach(function(): void {
    $this->location = Location::factory()->create();
    $menuItem = (new MainMenuItem('test_field', 'Location picker'))->displayAs('locationpicker');
    $this->controller = resolve(Locations::class);
    $this->locationPickerWidget = new LocationPicker($this->controller, $menuItem);
});

it('prepares variables correctly', function(): void {
    $user = User::factory()->create();
    $this->controller->setUser($user);
    $this->actingAs($user, 'igniter-admin');

    $this->locationPickerWidget->prepareVars();

    expect($this->locationPickerWidget->vars)->toBeArray()
        ->toHaveKey('locations')
        ->toHaveKey('activeLocation')
        ->toHaveKey('canCreateLocation')
        ->toHaveKey('isSingleMode');
});

it('renders all locations for a super user', function(): void {
    $user = User::factory()->superUser()->create();
    $this->controller->setUser($user);
    $this->actingAs($user, 'igniter-admin');

    $html = $this->locationPickerWidget->render();

    expect($html)->toContain('data-control="location-picker"')
        ->and($this->locationPickerWidget->vars['locations']->pluck('location_id')->all())
        ->toContain($this->location->getKey());
});

it('chooses location correctly', function(): void {
    $user = User::factory()->superUser()->create();
    $this->controller->setUser($user);
    $this->actingAs($user, 'igniter-admin');
    request()->merge(['location' => $this->location->getKey()]);

    expect($this->locationPickerWidget->onChoose())->toBeInstanceOf(RedirectResponse::class);
});

it('chooses location and resets session', function(): void {
    $user = User::factory()->superUser()->create();
    $this->controller->setUser($user);
    $this->actingAs($user, 'igniter-admin');
    request()->merge(['location' => $this->location->getKey()]);
    LocationFacade::shouldReceive('current')->andReturn($this->location);
    LocationFacade::shouldReceive('resetSession')->once();

    expect($this->locationPickerWidget->onChoose())->toBeInstanceOf(RedirectResponse::class);
});

it('only offers choosing a location', function(): void {
    foreach (['onLoadForm', 'onSaveRecord', 'onDeleteRecord'] as $handler) {
        expect(method_exists(LocationPicker::class, $handler))->toBeFalse();
    }
});
