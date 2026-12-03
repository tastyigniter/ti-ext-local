/*
 * Map area form widget
 *
 * Data attributes:
 * - data-control="map-area" - enables the widget on an element
 */
;(function () {
    "use strict";

    const {data: getData} = ti.utils

    class MapArea {
        constructor(element, options) {
            this.el = element
            this.form = this.el.closest('form')
            this.mapViewEl = null
            this.options = options || {}
            this.sortable = null
            this.sortableEl = null

            this.init()
        }

        init() {
            this.onModalShownHandler = (event) => this.onModalShown(event)
            this.onLoadAreaHandler = (event, el) => this.onLoadArea(event, el)
            this.onRemoveAreaHandler = (event, el) => this.onRemoveArea(event, el)
            this.onShapeClickedHandler = (event) => this.onShapeClicked(event)
            this.onShapeTypeToggleHandler = (event) => this.onShapeTypeToggle(event)
            this.bindSortingHandler = () => this.bindSorting()

            window.addEventListener('ti:recordEditor.modalShown', this.onModalShownHandler)
            ti.on(this.el, 'click', '[data-control="load-area"]', this.onLoadAreaHandler)
            ti.on(this.el, 'click', '[data-control="remove-area"]', this.onRemoveAreaHandler)
            document.addEventListener('ti:render', this.bindSortingHandler)

            this.bindSorting()
        }

        dispose() {
            window.removeEventListener('ti:recordEditor.modalShown', this.onModalShownHandler)
            ti.off(this.el, 'click', '[data-control="load-area"]', this.onLoadAreaHandler)
            ti.off(this.el, 'click', '[data-control="remove-area"]', this.onRemoveAreaHandler)
            document.removeEventListener('ti:render', this.bindSortingHandler)
            this.unbindMapView()
            this.destroySortable()
            ti.widget.forget(this.el, 'mapArea')

            this.el = null
            this.form = null
            this.options = null
        }

        getSortableContainer() {
            return this.el.querySelector(this.options.sortableContainer)
        }

        bindSorting() {
            if (!this.el) return

            const el = this.getSortableContainer()
            if (!el)
                return

            if (this.sortable && this.sortableEl === el)
                return

            this.destroySortable()

            this.sortableEl = el
            this.sortable = Sortable.create(el, {
                handle: this.options.sortableHandle,
                onEnd: (event) => this.onSortEnd(event),
            })
        }

        destroySortable() {
            if (this.sortable) {
                try {
                    this.sortable.destroy()
                } catch (e) {
                }
            }

            this.sortable = null
            this.sortableEl = null
        }

        getMapView() {
            return this.mapViewEl ? ti.widget.getOrCreate(this.mapViewEl, 'mapView') : null
        }

        unbindMapView() {
            if (!this.mapViewEl) return

            this.mapViewEl.removeEventListener('ti:mapView.shapeClick', this.onShapeClickedHandler)
            this.mapViewEl = null
        }

        onModalShown(event) {
            const modalEl = event.detail.element,
                checkedTypeInput = modalEl.querySelector('[data-toggle="map-shape"]:checked')

            this.unbindMapView()
            this.mapViewEl = modalEl.querySelector('[data-control="map-view"]')

            modalEl.querySelectorAll('[data-toggle="map-shape"]').forEach((input) => {
                input.addEventListener('change', this.onShapeTypeToggleHandler)
            })

            if (checkedTypeInput && (checkedTypeInput.value === 'polygon' || checkedTypeInput.value === 'circle'))
                this.refreshMap()

            if (this.mapViewEl)
                this.mapViewEl.addEventListener('ti:mapView.shapeClick', this.onShapeClickedHandler)
        }

        refreshMap() {
            if (!this.mapViewEl) return

            const mapContainer = this.mapViewEl.querySelector('.map-view')
            if (mapContainer && !mapContainer.children.length) {
                this.getMapView().refresh()
            }
        }

        onLoadArea(event, button) {
            const area = button.closest('[data-control="area"]')

            new ti.recordEditor.modal({
                alias: this.options.alias,
                recordId: getData(area, 'area-id'),
                onSubmit: (context) => this.onSubmitForm(context),
                onSave() {
                    this.hide()
                },
            })
        }

        onRemoveArea(event, button) {
            const confirmMsg = getData(button, 'confirm-message'),
                selectedArea = button.closest('[data-control="area"]'),
                areaId = getData(selectedArea, 'area-id')

            const removeArea = () => {
                ti.loadingIndicator.show()
                ti.request(this.options.removeHandler, {
                    data: {areaId},
                }).then(() => {
                    selectedArea.remove()
                }).catch(() => {
                }).finally(() => {
                    ti.loadingIndicator.hide()
                })
            }

            if (confirmMsg && String(confirmMsg).length) {
                ti.flashMessage.confirm(confirmMsg, removeArea)

                return
            }

            removeArea()
        }

        onSortEnd(event) {
            if (event.oldIndex === event.newIndex)
                return

            const container = this.getSortableContainer(),
                ids = Array.from(container.querySelectorAll('[data-control="area"] input[type="hidden"]')).map((input) => input.value),
                data = {}

            data[this.options.sortableInputName] = ids

            ti.loadingIndicator.show()
            ti.request(this.options.sortHandler, {
                data,
            }).catch(() => {
            }).finally(() => {
                ti.loadingIndicator.hide()
            })
        }

        createShape(shapeId) {
            const areaContainer = this.el.querySelector('#'+shapeId),
                areaShape = areaContainer ? areaContainer.querySelector('[data-map-shape]') : null

            if (!areaShape || !this.getMapView()) return

            this.getMapView().createShape(areaShape, ti.utils.dataOptions(areaShape))
        }

        // EVENT HANDLERS
        // ============================

        onShapeClicked(event) {
            const shape = event.detail.shape

            if (!shape || !shape.getId())
                return

            const mapView = this.getMapView()
            mapView.editShape(shape)
            mapView.resize()
        }

        onShapeTypeToggle(event) {
            const input = event.target,
                container = input.closest('[data-control="area-form"]'),
                shapeEl = container ? container.querySelector('[data-map-shape]') : null,
                areaId = shapeEl ? getData(shapeEl, 'id') : undefined,
                type = input.value

            if (type === 'address')
                return

            this.refreshMap()

            const mapView = this.getMapView(),
                shape = mapView ? mapView.getShape(areaId) : null

            if (shape && shape.options) {
                shape.options.default = type
                mapView.hideShape(areaId)
                mapView.showShape(areaId, type)
                window.setTimeout(() => mapView.resize(), 200)
            }
        }

        onSubmitForm() {
            const mapView = this.getMapView()
            if (!mapView) return

            const shapeData = mapView.getShapeData(),
                modalForm = this.mapViewEl.closest('[data-control="area-form"]')

            if (!shapeData || !modalForm) return

            const setValue = (key, value) => {
                const input = modalForm.querySelector('[data-shape-value="'+key+'"]')
                if (input) input.value = value
            }

            Object.keys(shapeData).forEach((shapeId) => {
                const {circle, polygon, vertices} = shapeData[shapeId],
                    shapeEl = modalForm.querySelector('[data-map-shape]')

                setValue('color', shapeEl ? getData(shapeEl, 'color') : '')
                setValue('circle', JSON.stringify(circle))
                setValue('polygon', polygon)
                setValue('vertices', JSON.stringify(vertices))
            })
        }
    }

    MapArea.DEFAULTS = {
        alias: undefined,
        removeHandler: undefined,
        sortHandler: undefined,
        sortableInputName: undefined,
        sortableHandle: '.maparea-item-handle',
        sortableContainer: '.field-maparea-items',
    }

    ti.widget('mapArea', MapArea, {selector: '[data-control="map-area"]'})
})();
