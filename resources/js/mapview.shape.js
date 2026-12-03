/*
 * Map view shape (circle / polygon) for Google Maps
 *
 *   new ti.mapView.shape(element, {id, default, circle, polygon, options: {map, mapView, …}})
 *
 * Events, dispatched on the map element (options.options.mapView) and bubbling:
 *   ti:mapView.shapeDrawn, ti:mapView.shapeEdit, ti:mapView.shapeShow, ti:mapView.shapeHide,
 *   ti:mapView.shapeChanged, ti:mapView.shapeClick, ti:mapView.shapeMouseover, ti:mapView.shapeMouseout,
 *   ti:mapView.shapeDrag, ti:mapView.shapeDragging, ti:mapView.shapeDragged
 *   detail: {shape, mapObject} (+ {event} for shapeChanged)
 *
 * When jQuery is loaded, the old jQuery events (e.g. click.shape.ti.mapview) are also triggered
 * with their original positional arguments.
 */
;(function () {
    "use strict";

    if (typeof google === "object" && typeof google.maps === "object" && !google.maps.Polygon.prototype.getBounds) {
        google.maps.Polygon.prototype.getBounds = function () {
            const bounds = new google.maps.LatLngBounds(),
                paths = this.getPaths()

            for (let i = 0; i < paths.getLength(); i++) {
                const path = paths.getAt(i)
                for (let ii = 0; ii < path.getLength(); ii++) {
                    bounds.extend(path.getAt(ii))
                }
            }

            return bounds
        }
    }

    // Native event name → [old jQuery event name, positional args builder]
    const EVENTS = {
        drawn: ['shapeDrawn', 'drawn.shape.ti.mapview', (d) => [d.shape, d.mapObject]],
        edit: ['shapeEdit', 'edit.shape.ti.mapview', (d) => [d.mapObject, d.shape]],
        show: ['shapeShow', 'show.shape.ti.mapview', (d) => [d.mapObject, d.shape]],
        hide: ['shapeHide', 'hide.shape.ti.mapview', (d) => [d.mapObject, d.shape]],
        changed: ['shapeChanged', 'changed.shape.ti.mapview', (d) => [d.event, d.mapObject, d.shape]],
        click: ['shapeClick', 'click.shape.ti.mapview', (d) => [d.mapObject, d.shape]],
        mouseover: ['shapeMouseover', 'mouseover.shape.ti.mapview', (d) => [d.mapObject, d.shape]],
        mouseout: ['shapeMouseout', 'mouseout.shape.ti.mapview', (d) => [d.mapObject, d.shape]],
        drag: ['shapeDrag', 'drag.shape.ti.mapview', (d) => [d.mapObject, d.shape]],
        dragging: ['shapeDragging', 'dragging.shape.ti.mapview', (d) => [d.mapObject, d.shape]],
        dragged: ['shapeDragged', 'dragged.shape.ti.mapview', (d) => [d.mapObject, d.shape]],
    }

    class MapViewShape {
        constructor(element, options) {
            this.el = element
            this.mapViewEl = options.options.mapView || null
            this.mapObjects = {}

            this.options = Object.assign({}, MapViewShape.DEFAULTS, options)
            this.drawOptions = Object.assign({}, MapViewShape.DRAWING_DEFAULTS, options.options)
            delete this.drawOptions.mapView

            this.visibleType = this.options.default

            this.init()
        }

        dispose() {
            this.clearMapObjects()
            this.options = null
            this.mapViewEl = null
            this.el = null
            this.visibleType = null
            this.drawOptions = null
        }

        init() {
            this.makeCircle()
            this.makePolygon()
        }

        trigger(type, detail) {
            if (!this.mapViewEl) return

            const [nativeName, jqueryName, toArgs] = EVENTS[type],
                eventDetail = Object.assign({shape: this}, detail)

            ti.trigger(this.mapViewEl, 'ti:mapView.'+nativeName, eventDetail, {cancelable: false})

            if (window.jQuery) window.jQuery(this.mapViewEl).trigger(jqueryName, toArgs(eventDetail))
        }

        setVisibleType(type) {
            this.visibleType = type
        }

        makeCircle() {
            const self = this,
                shape = this.options,
                drawOptions = this.drawOptions,
                center = this.getOrCreateCenter(shape)

            if (!center)
                return

            drawOptions.center = new google.maps.LatLng(center.lat, center.lng)
            drawOptions.radius = center.radius
            drawOptions.visible = shape.default === 'circle'

            const drawing = new google.maps.Circle(drawOptions),
                circleInfoWindow = new google.maps.InfoWindow({}),
                circleMarker = new google.maps.Marker({map: drawOptions.map}),
                distanceUnit = shape.options.distanceUnit,
                radiusLabel = (radius) => '<b>Radius: '+(Math.round(radius * (distanceUnit == 'mi' ? 0.621371 : 1) / 100)) / 10+distanceUnit+'</b>'

            google.maps.event.addListener(circleInfoWindow, 'domready', function () {
                const closeButton = document.querySelector('.gm-style-iw button')
                if (closeButton) closeButton.style.display = 'none'
            })

            google.maps.event.addListener(drawing, 'mouseover', function () {
                circleMarker.setPosition(this.getCenter())
                circleInfoWindow.setContent(radiusLabel(this.radius))
                circleInfoWindow.open(drawOptions.map, circleMarker)
                circleMarker.setVisible(false)
            })

            google.maps.event.addListener(drawing, 'mouseout', function () {
                circleInfoWindow.close()
            })

            google.maps.event.addListener(drawing, 'radius_changed', function () {
                circleInfoWindow.setContent(radiusLabel(this.radius))
                self.onEventTriggered('radius_changed')
            })

            google.maps.event.addListener(drawing, 'center_changed', function () {
                circleMarker.setPosition(this.getCenter())
                self.onEventTriggered('center_changed')
            })

            this.setMapObject('circle', drawing)
        }

        makePolygon() {
            const shape = this.options,
                drawOptions = this.drawOptions,
                paths = this.getOrCreatePaths(shape)

            if (!paths)
                return

            drawOptions.paths = paths
            drawOptions.visible = shape.default === 'polygon'

            const drawing = new google.maps.Polygon(drawOptions)

            google.maps.event.addListener(drawing.getPath(), 'insert_at', () => this.onEventTriggered('insert_at'))
            google.maps.event.addListener(drawing.getPath(), 'set_at', () => this.onEventTriggered('set_at'))

            this.setMapObject('polygon', drawing)
        }

        setMapObject(type, drawing) {
            drawing.addListener('click', () => this.onEventTriggered('click'))
            drawing.addListener('mouseover', () => this.onEventTriggered('mouseover'))
            drawing.addListener('mouseout', () => this.onEventTriggered('mouseout'))
            drawing.addListener('dragend', () => this.onEventTriggered('dragend'))

            drawing.type = type
            this.mapObjects[type] = drawing

            this.trigger('drawn', {mapObject: drawing})
        }

        getMapObject(type) {
            return this.mapObjects[type] ? this.mapObjects[type] : null
        }

        getVisibleMapObject() {
            return this.getMapObject(this.visibleType)
        }

        getSelectedMapObject() {
            const shapeObj = this.getMapObject(this.visibleType)
            if (!shapeObj || !shapeObj.editable) {
                return null
            }

            return shapeObj
        }

        edit() {
            const shapeObj = this.getVisibleMapObject()

            this.clearEdit()

            if (!shapeObj) return

            shapeObj.setOptions({
                editable: true,
                fillOpacity: this.drawOptions.fillOpacity * 4,
                zIndex: this.drawOptions.zIndex * 100,
            })

            this.trigger('edit', {mapObject: shapeObj})
        }

        clearEdit() {
            this.setObjectsOptions({
                editable: false,
                fillOpacity: this.drawOptions.fillOpacity,
                strokeWeight: this.drawOptions.strokeWeight,
                zIndex: this.drawOptions.zIndex,
            })
        }

        bringToFront() {
            const shapeObj = this.getVisibleMapObject()

            if (!shapeObj) return

            shapeObj.setOptions({
                strokeWeight: this.drawOptions.strokeWeight * 2,
                zIndex: this.drawOptions.zIndex * 100,
            })
        }

        toggleVisible() {
            Object.values(this.mapObjects).forEach((shapeObj) => {
                if (!shapeObj) return

                shapeObj.setOptions({visible: !shapeObj.visible})
                if (shapeObj.visible) this.setVisibleType(shapeObj.type)

                this.trigger(shapeObj.visible ? 'hide' : 'show', {mapObject: shapeObj})
            })
        }

        show(type) {
            Object.keys(this.mapObjects).forEach((index) => {
                const shapeObj = this.mapObjects[index]
                if (!shapeObj || (type && index != type)) return

                shapeObj.setOptions({visible: true})
                if (shapeObj.visible) this.setVisibleType(shapeObj.type)

                this.trigger('show', {mapObject: shapeObj})
            })
        }

        hide(type) {
            Object.keys(this.mapObjects).forEach((index) => {
                const shapeObj = this.mapObjects[index]
                if (!shapeObj || (type && index != type)) return

                shapeObj.setOptions({visible: false})
                if (shapeObj.visible) this.setVisibleType(shapeObj.type)

                this.trigger('hide', {mapObject: shapeObj})
            })
        }

        // HELPER METHODS
        // ============================

        setObjectsOptions(options) {
            Object.values(this.mapObjects).forEach((shapeObj) => {
                if (shapeObj) shapeObj.setOptions(options)
            })
        }

        clearMapObjects() {
            Object.values(this.mapObjects).forEach((shapeObj) => {
                if (shapeObj) shapeObj.setMap(null)
            })

            this.mapObjects = {}
        }

        getId() {
            return this.options.id
        }

        getBounds() {
            const visibleObj = this.getVisibleMapObject()

            return visibleObj ? visibleObj.getBounds() : undefined
        }

        getOrCreateCenter(shape) {
            if (!this.drawOptions.map)
                return

            const centerLatLng = this.drawOptions.map.getCenter()

            if (shape.circle && shape.circle.center) {
                return {
                    lat: shape.circle.center.lat,
                    lng: shape.circle.center.lng,
                    radius: shape.circle.radius,
                }
            }

            if (shape.circle && shape.circle.radius) {
                return {
                    lat: shape.circle.lat,
                    lng: shape.circle.lng,
                    radius: shape.circle.radius,
                }
            }

            return {
                lat: centerLatLng.lat(),
                lng: centerLatLng.lng(),
                radius: 1000 * (1 / 2),
            }
        }

        getOrCreatePaths(shape) {
            if (!this.drawOptions.map)
                return

            if (shape.polygon) {
                return google.maps.geometry.encoding.decodePath(
                    shape.polygon.replace(/,/g, '\\').replace(/-/g, '/')
                )
            }

            const scale = 0.15,
                circleBounds = this.getMapObject('circle').getBounds(),
                ne = circleBounds.getNorthEast(),
                sw = circleBounds.getSouthWest(),
                top = ne.lat() - ((ne.lat() - sw.lat()) * scale),
                bottom = sw.lat() + ((ne.lat() - sw.lat()) * scale),
                left = sw.lng() + ((ne.lng() - sw.lng()) * scale),
                right = ne.lng() - ((ne.lng() - sw.lng()) * scale)

            return [
                new google.maps.LatLng(top, right),
                new google.maps.LatLng(bottom, right),
                new google.maps.LatLng(bottom, left),
                new google.maps.LatLng(top, left),
            ]
        }

        // EVENT HANDLERS
        // ============================

        onEventTriggered(event) {
            const mapObject = this.getVisibleMapObject()

            if (!mapObject)
                return

            switch (event) {
                case 'set_at':
                case 'insert_at':
                case 'radius_changed':
                case 'center_changed':
                    this.trigger('changed', {event, mapObject})
                    break
                case 'click':
                    this.trigger('click', {mapObject})
                    break
                case 'mouseover':
                    if (!mapObject.editable)
                        mapObject.setOptions({fillOpacity: this.drawOptions.fillOpacity * 3})
                    this.trigger('mouseover', {mapObject})
                    break
                case 'mouseout':
                    if (!mapObject.editable)
                        mapObject.setOptions({fillOpacity: this.drawOptions.fillOpacity})
                    this.trigger('mouseout', {mapObject})
                    break
                case 'dragstart':
                    this.trigger('drag', {mapObject})
                    break
                case 'drag':
                    this.trigger('dragging', {mapObject})
                    break
                case 'dragend':
                    this.trigger('dragged', {mapObject})
                    break
            }
        }
    }

    // Default shape options when creating map objects
    // Can be overridden within shapes array 'options' index
    MapViewShape.DRAWING_DEFAULTS = {
        map: undefined,
        editable: false,
        visible: false,
        draggable: true,
        strokeColor: '#F16745',
        fillColor: '#F16745',
        strokeOpacity: 0.8,
        strokeWeight: 2,
        fillOpacity: 0.15,
        zIndex: 2,
    }

    MapViewShape.DEFAULTS = {
        id: undefined,
        default: null,
        options: {},
        circle: null,
        polygon: null,
        vertices: null,
        serialized: false,
        editable: false, // turn on or off
    }

    if (ti.mapView === undefined)
        ti.mapView = {}

    ti.mapView.shape = MapViewShape
})();
