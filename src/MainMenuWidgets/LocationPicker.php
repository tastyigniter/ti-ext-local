<?php

declare(strict_types=1);

namespace Igniter\Local\MainMenuWidgets;

use Igniter\Admin\Classes\BaseMainMenuWidget;
use Igniter\Flame\Exception\ApplicationException;
use Igniter\Local\Facades\Location as LocationFacade;
use Igniter\Local\Models\Location;
use Igniter\User\Facades\AdminAuth;
use Illuminate\Http\RedirectResponse;
use Override;

class LocationPicker extends BaseMainMenuWidget
{
    #[Override]
    public function render(): string
    {
        $this->prepareVars();

        return $this->makePartial('locationpicker/locationpicker');
    }

    public function prepareVars(): void
    {
        $location = LocationFacade::current();
        $this->vars['locations'] = $this->listLocations();
        // @phpstan-ignore method.notFound
        $this->vars['activeLocation'] = $location && AdminAuth::user()->isAssignedLocation($location) ? $location : null;
        $this->vars['canCreateLocation'] = AdminAuth::user()->hasPermission('Admin.Locations');
        $this->vars['isSingleMode'] = is_single_location();
    }

    public function onChoose(): RedirectResponse
    {
        throw_unless(
            is_numeric($locationId = input('location')),
            new ApplicationException(lang('igniter.local::default.picker.alert_location_required')),
        );

        throw_unless(
            $location = Location::find($locationId),
            new ApplicationException(lang('igniter.local::default.picker.alert_location_not_found')),
        );

        throw_unless(
            $this->getController()->getUser()->isAssignedLocation($location),
            new ApplicationException(lang('igniter.local::default.picker.alert_location_not_allowed')),
        );

        $currentLocation = LocationFacade::current();
        if ($currentLocation && $currentLocation->getKey() === $location->getKey()) {
            LocationFacade::resetSession();
        } else {
            /** @var Location $location */
            LocationFacade::setCurrent($location);
        }

        return $this->controller->redirectBack();
    }

    protected function listLocations()
    {
        return $this->getController()->getUser()->getAvailableLocations();
    }
}
