/*
 * Map View for google maps
 *
 * Data attributes:
 * - data-control="map-view" - the map container (initialised on demand, e.g. by the map area widget)
 *
 * JavaScript API:
 * ti.widget.getOrCreate(element, 'mapView').refresh()
 */
;(function () {
    "use strict";

    const {dataOptions} = ti.utils

    class MapView {
        constructor(element, options) {
            this.options = options
            this.el = element
            this.map = null
            this.marker = null
            this.mapShapes = {}
        }

        init() {
            this.form = this.el.closest('form')
            this.mapViewEl = this.el.querySelector('.map-view')

            this.initMap()
        }

        dispose() {
            Object.values(this.mapShapes).forEach((shape) => {
                if (shape) shape.dispose()
            })
            ti.widget.forget(this.el, 'mapView')

            this.options = null
            this.el = null
            this.mapViewEl = null
            this.map = null
            this.marker = null
            this.mapShapes = {}
        }

        refresh() {
            this.init()
        }

        resize() {
            if (!this.map || !Object.keys(this.mapShapes).length) {
                return
            }

            const allBounds = new google.maps.LatLngBounds(),
                selectedShape = this.getSelectedShape(),
                shapes = selectedShape ? [selectedShape] : Object.values(this.mapShapes)

            shapes.forEach((shape) => {
                const bounds = shape ? shape.getBounds() : null
                if (bounds) allBounds.union(bounds)
            })

            this.map.fitBounds(allBounds)
        }

        initMap() {
            const mapCenter = this.options.mapCenter

            if (!mapCenter || !mapCenter.lat || !mapCenter.lng) {
                alert('Map is missing center coordinates, please enter an address then click save.')
                return
            }

            if (!(typeof google === "object" && typeof google.maps === "object")) {
                alert('Missing Google Maps Javascript Library, please provide your maps api key on the general system settings page.')
                return
            }

            // Map Div must have an height
            const height = this.options.mapHeight
            this.mapViewEl.style.height = typeof height === 'number' ? height+'px' : height

            const center = new google.maps.LatLng(parseFloat(mapCenter.lat), parseFloat(mapCenter.lng))

            this.map = new google.maps.Map(this.mapViewEl, {
                zoom: this.options.mapZoom,
                center: center,
                mapTypeId: google.maps.MapTypeId.ROADMAP,
                zoomControl: true,
                fullscreenControl: true,
                mapTypeControl: false,
                rotateControl: true,
                streetViewControl: false,
                disableDefaultUI: true,
            })

            this.marker = new google.maps.Marker({
                position: center,
                map: this.map,
            })

            this.initShapes()
        }

        //
        // Shape
        //

        initShapes() {
            document.querySelectorAll(this.options.mapShapeSelector).forEach((el) => {
                this.createShape(el, dataOptions(el))
            })
        }

        getShapeData() {
            if (!this.mapShapes)
                return

            const data = {}
            Object.keys(this.mapShapes).forEach((shapeId) => {
                const shape = this.mapShapes[shapeId]
                if (!shapeId || !shape) return

                const innerData = {circle: {}, polygon: {}, vertices: []},
                    circle = shape.getMapObject('circle'),
                    polygon = shape.getMapObject('polygon')

                if (circle) {
                    innerData.circle = {
                        lat: circle.getCenter().lat(),
                        lng: circle.getCenter().lng(),
                        radius: circle.getRadius(),
                    }
                }

                if (polygon) {
                    const vertices = polygon.getPath(),
                        encodedPath = google.maps.geometry.encoding.encodePath(vertices)

                    innerData.polygon = encodedPath.replace(/\\/g, ',').replace(/\//g, '-')
                    for (let i = 0; i < vertices.getLength(); i++) {
                        const xy = vertices.getAt(i)
                        innerData.vertices.push({lat: xy.lat(), lng: xy.lng()})
                    }
                }

                data[shapeId] = innerData
            })

            return data
        }

        createShape(el, shapeOptions) {
            el = ti.utils.toElement(el)
            shapeOptions.options = Object.assign({}, shapeOptions.options)
            shapeOptions.options.map = this.map
            shapeOptions.options.mapView = this.mapViewEl
            shapeOptions.editable = !!this.options.mapEditableShape

            const shape = new ti.mapView.shape(el, shapeOptions)
            this.setShape(shape)

            return shape
        }

        removeShape(shape) {
            const shapeObj = this.getShape(shape)

            if (!shapeObj)
                return

            const shapeIndex = shapeObj.getId()

            shapeObj.dispose()
            delete this.mapShapes[shapeIndex]
            this.resize()
        }

        setShape(shape) {
            this.mapShapes[shape.options.id] = shape
            this.resize()
        }

        getShape(shape) {
            if (!shape)
                return null

            if (typeof shape == "object")
                return shape

            return this.mapShapes[shape] ? this.mapShapes[shape] : undefined
        }

        getSelectedShape() {
            return Object.values(this.mapShapes).find((shape) => shape && shape.getSelectedMapObject())
        }

        toggleVisibleShape(shape) {
            const shapeObj = this.getShape(shape)
            if (shapeObj) shapeObj.toggleVisible()
        }

        showShape(shape, type) {
            const shapeObj = this.getShape(shape)
            if (shapeObj) shapeObj.show(type)
        }

        hideShape(shape, type) {
            const shapeObj = this.getShape(shape)
            if (shapeObj) shapeObj.hide(type)
        }

        editShape(shape) {
            const shapeObj = this.getShape(shape)

            if (!shapeObj)
                return

            this.clearAllEditable()
            shapeObj.edit()
            shapeObj.bringToFront()
        }

        clearEditShape(shape) {
            const shapeObj = this.getShape(shape)
            if (shapeObj) shapeObj.clearEdit()
        }

        clearAllEditable() {
            Object.values(this.mapShapes).forEach((shape) => {
                if (shape) shape.clearEdit()
            })
        }
    }

    MapView.DEFAULTS = {
        mapHeight: 300,
        mapZoom: 14,
        mapCenter: null,
        mapShapeSelector: '[data-map-shape]',
        mapEditableShape: false,
    }

    // Not auto-initialised: the map is created when a consumer calls refresh()
    ti.widget('mapView', MapView, {selector: '[data-control="map-view"]', auto: false})
})();
