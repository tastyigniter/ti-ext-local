<?php

declare(strict_types=1);

namespace Igniter\Local\Http\Actions;

use Exception;
use Igniter\Admin\Http\Actions\FormController;
use Igniter\Admin\Http\Actions\ListController;
use Igniter\Admin\Widgets\Filter;
use Igniter\Admin\Widgets\Lists;
use Igniter\Local\Facades\Location as LocationFacade;
use Igniter\Local\Models\Concerns\Locationable;
use Igniter\System\Classes\ControllerAction;
use Illuminate\Routing\Controller;
use WeakMap;

class LocationAwareController extends ControllerAction
{
    /**
     * Define controller location configuration array.
     *  $locationConfig = [
     *      'applyScopeOnListQuery'  => true',
     *      'applyScopeOnFormQuery'  => true',
     *      'addAbsenceConstraint'  => false',
     *  ];
     */
    public array $locationConfig = [];

    public array $requiredProperties = [];

    protected array $requiredConfig = [];

    /** Whether this controller's list and filter widgets get the location scope. */
    protected bool $locationScopesListWidgets = false;

    /** @var WeakMap<Lists|Filter, true> The list and filter widgets already given the location scope. */
    protected WeakMap $locationBoundWidgets;

    /**
     * List_Controller constructor.
     *
     * @param Controller $controller
     *
     * @throws Exception
     */
    public function __construct($controller)
    {
        parent::__construct($controller);

        $this->locationConfig = $controller->locationConfig ?? [];

        // Build configuration
        $this->setConfig($controller->locationConfig, $this->requiredConfig);

        $this->locationBoundWidgets = new WeakMap;

        $this->hideAction([
            'locationApplyScope',
            'locationBindListWidget',
            'locationBindFilterWidget',
        ]);

        $this->controller->bindEvent('controller.beforeRemap', function(): void {
            $this->locationBindEvents();
        });
    }

    public function locationApplyScope($query): void
    {
        if (!in_array(Locationable::class, class_uses($query->getModel()))) {
            return;
        }

        if (empty($ids = LocationFacade::currentOrAssigned())) {
            return;
        }

        (bool)$this->getConfig('addAbsenceConstraint', true)
            ? $query->whereHasOrDoesntHaveLocation($ids)
            : $query->whereHasLocation($ids);
    }

    protected function locationBindEvents()
    {
        // The widgets are made later, by the page action; see locationBindListWidget().
        $this->locationScopesListWidgets = $this->controller->isClassExtendedWith(ListController::class);

        if ($this->controller->isClassExtendedWith(FormController::class)) {
            $this->controller->bindEvent('admin.controller.extendFormQuery', function($query): void {
                if ((bool)$this->getConfig('applyScopeOnFormQuery', true)) {
                    $this->locationApplyScope($query);
                }
            });
        }
    }

    /**
     * Scope a list widget made by this controller to the current or assigned locations. The listener
     * is bound to the widget, not the global dispatcher, so it goes away with the widget at the end of
     * the request instead of applying to every later request in a long-running worker.
     */
    public function locationBindListWidget(Lists $widget): void
    {
        if (!$this->locationScopesListWidgets || isset($this->locationBoundWidgets[$widget])) {
            return;
        }

        $this->locationBoundWidgets[$widget] = true;

        $widget->bindEvent('list.extendQuery', function($query): void {
            if ((bool)$this->getConfig('applyScopeOnListQuery', true)) {
                $this->locationApplyScope($query);
            }
        }, -1);
    }

    /**
     * Scope the options of this controller's location-aware filter scopes.
     */
    public function locationBindFilterWidget(Filter $widget): void
    {
        if (!$this->locationScopesListWidgets || isset($this->locationBoundWidgets[$widget])) {
            return;
        }

        $this->locationBoundWidgets[$widget] = true;

        $widget->bindEvent('filter.extendQuery', function($query, $scope): void {
            if (array_get($scope->config, 'locationAware') === true
                && (bool)$this->getConfig('applyScopeOnListQuery', true)
            ) {
                $this->locationApplyScope($query);
            }
        }, -1);
    }
}
