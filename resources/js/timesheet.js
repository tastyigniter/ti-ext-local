/*
 * TimeSheet grid (vanilla port of TimeSheet.js v1.0 by Li Bin)
 *
 * Renders a row × column grid of toggleable cells into a <tbody>. Drag across cells
 * (or column heads) to set the whole area to the opposite of the first cell's state.
 *
 *   const sheet = new ti.TimeSheet(tbody, {
 *       data: {dimensions: [rows, cols], colHead: [{name, title}], rowHead: [{name}], sheetHead: {name}, sheetData: [[0, 1, …]]},
 *       remarks: {title: '', default: '-'},
 *       start(event) {}, end(event, area) {},
 *   })
 *   sheet.getSheetStates() / getRowStates(row) / getCellState([row, col]) / setRemark(row, html)
 *   sheet.clean() / disable() / enable() / isFull() / dispose()
 */
;(function () {
    "use strict";

    class TimeSheet {
        constructor(tbody, options) {
            if (!tbody || tbody.tagName !== 'TBODY')
                throw new Error('TimeSheet needs to be bound on a TBODY element')

            this.el = tbody
            this.options = Object.assign({}, TimeSheet.DEFAULTS, options)

            const dimensions = this.options.data.dimensions
            if (!dimensions || dimensions.length !== 2 || dimensions[0] < 0 || dimensions[1] < 0)
                throw new Error('TimeSheet : wrong dimensions')

            this.rowCount = dimensions[0]
            this.colCount = dimensions[1]
            this.states = this.initStates(this.options.data.sheetData)
            this.startCell = null
            this.isSelecting = false
            this.isColSelecting = false
            this.enabled = false

            this.onMouseDown = (event) => this.handleMouseDown(event)
            this.onMouseOver = (event) => this.handleMouseOver(event)
            this.onMouseUp = (event) => this.handleMouseUp(event)
            this.onContextMenu = (event) => {
                if (event.target.closest('td')) event.preventDefault()
            }

            this.render()
            this.enable()
        }

        dispose() {
            this.disable()
            this.el = null
            this.options = null
            this.states = null
        }

        //
        // Model
        //

        initStates(sheetData) {
            const states = []
            for (let row = 0; row < this.rowCount; row++) {
                const rowStates = []
                for (let col = 0; col < this.colCount; col++) {
                    rowStates.push(sheetData && sheetData[row] ? (parseInt(sheetData[row][col]) ? 1 : 0) : 0)
                }
                states.push(rowStates)
            }

            return states
        }

        setArea(state, topLeft, bottomRight) {
            for (let row = topLeft[0]; row <= bottomRight[0]; row++) {
                for (let col = topLeft[1]; col <= bottomRight[1]; col++) {
                    this.states[row][col] = state ? 1 : 0
                }
            }
        }

        //
        // Rendering
        //

        render() {
            const {data, remarks, sheetClass} = this.options

            this.el.innerHTML = ''
            this.el.classList.add('TimeSheet')
            if (sheetClass) this.el.classList.add(...sheetClass.split(/\s+/).filter(Boolean))

            let html = '<tr>'
            html += '<td class="TimeSheet-head" style="'+((data.sheetHead && data.sheetHead.style) || '')+'">'+((data.sheetHead && data.sheetHead.name) || '')+'</td>'
            for (let col = 0; col < this.colCount; col++) {
                const head = data.colHead[col] || {}
                html += '<td title="'+(head.title || '')+'" data-col="'+col+'"'
                    +' class="TimeSheet-colHead '+(col === this.colCount-1 ? 'rightMost' : '')+'"'
                    +' style="'+(head.style || '')+'">'+(head.name || '')+'</td>'
            }
            if (remarks) html += '<td class="TimeSheet-remarkHead">'+remarks.title+'</td>'
            html += '</tr>'

            for (let row = 0; row < this.rowCount; row++) {
                const head = data.rowHead[row] || {},
                    bottom = row === this.rowCount-1 ? 'bottomMost ' : ' '

                html += '<tr class="TimeSheet-row">'
                html += '<td title="'+(head.title || '')+'" class="TimeSheet-rowHead '+bottom+'" style="'+(head.style || '')+'">'+(head.name || '')+'</td>'
                for (let col = 0; col < this.colCount; col++) {
                    html += '<td class="TimeSheet-cell '+bottom+(col === this.colCount-1 ? 'rightMost' : '')+'" data-row="'+row+'" data-col="'+col+'"></td>'
                }
                if (remarks) html += '<td class="TimeSheet-remark '+bottom+'">'+remarks.default+'</td>'
                html += '</tr>'
            }

            this.el.insertAdjacentHTML('beforeend', html)
            this.repaint()
        }

        rows() {
            return Array.from(this.el.querySelectorAll('.TimeSheet-row'))
        }

        repaint() {
            this.rows().forEach((rowEl, row) => {
                rowEl.querySelectorAll('.TimeSheet-cell').forEach((cellEl, col) => {
                    cellEl.classList.toggle('TimeSheet-cell-selected', this.states[row][col] === 1)
                })
            })
        }

        paintSelecting(topLeft, bottomRight) {
            this.clearSelecting()
            const rows = this.rows()
            for (let row = topLeft[0]; row <= bottomRight[0]; row++) {
                const cells = rows[row].querySelectorAll('.TimeSheet-cell')
                for (let col = topLeft[1]; col <= bottomRight[1]; col++) {
                    cells[col].classList.add('TimeSheet-cell-selecting')
                }
            }
        }

        clearSelecting() {
            this.el.querySelectorAll('.TimeSheet-cell-selecting').forEach((el) => el.classList.remove('TimeSheet-cell-selecting'))
        }

        //
        // Selection
        //

        // Normalises two cells into the top-left and bottom-right corners of their rectangle
        static compareCells(cell1, cell2) {
            return {
                topLeft: [Math.min(cell1[0], cell2[0]), Math.min(cell1[1], cell2[1])],
                bottomRight: [Math.max(cell1[0], cell2[0]), Math.max(cell1[1], cell2[1])],
            }
        }

        cellIndex(target, forColHead) {
            const col = parseInt(target.dataset.col)
            if (forColHead) return [this.rowCount-1, col]

            return [parseInt(target.dataset.row), col]
        }

        handleMouseDown(event) {
            const cell = event.target.closest('.TimeSheet-cell'),
                colHead = event.target.closest('.TimeSheet-colHead')

            if (cell && this.el.contains(cell)) {
                this.isSelecting = true
                this.startCell = this.cellIndex(cell)
            } else if (colHead && this.el.contains(colHead)) {
                this.isColSelecting = true
                this.startCell = [0, parseInt(colHead.dataset.col)]
            } else {
                return
            }

            if (this.options.start) this.options.start(event)
        }

        handleMouseOver(event) {
            const target = this.isSelecting
                ? event.target.closest('.TimeSheet-cell')
                : (this.isColSelecting ? event.target.closest('.TimeSheet-colHead') : null)

            if (!target || !this.startCell) return

            const area = TimeSheet.compareCells(this.startCell, this.cellIndex(target, this.isColSelecting))
            this.paintSelecting(area.topLeft, area.bottomRight)
        }

        handleMouseUp(event) {
            if (!this.startCell) return

            const target = this.isSelecting
                ? event.target.closest('.TimeSheet-cell')
                : (this.isColSelecting ? event.target.closest('.TimeSheet-colHead') : null)

            if (target && this.el.contains(target)) {
                const area = TimeSheet.compareCells(this.startCell, this.cellIndex(target, this.isColSelecting)),
                    targetState = !this.getCellState(this.startCell)

                this.setArea(targetState, area.topLeft, area.bottomRight)
                this.clearSelecting()
                this.repaint()

                if (this.options.end) this.options.end(event, area)
            } else {
                this.clearSelecting()
            }

            this.isSelecting = false
            this.isColSelecting = false
            this.startCell = null
        }

        //
        // Public API
        //

        getCellState(cellIndex) {
            return this.states[cellIndex[0]][cellIndex[1]]
        }

        getRowStates(row) {
            return this.states[row].slice()
        }

        getSheetStates() {
            return this.states.map((row) => row.slice())
        }

        setRemark(row, html) {
            if (String(html).trim() === '') return

            const rowEl = this.rows()[row],
                remark = rowEl ? rowEl.querySelector('.TimeSheet-remark') : null

            if (remark) {
                remark.title = html
                remark.innerHTML = html
            }
        }

        clean() {
            this.setArea(0, [0, 0], [this.rowCount-1, this.colCount-1])
            this.repaint()
            this.el.querySelectorAll('.TimeSheet-remark').forEach((el) => {
                el.title = ''
                el.innerHTML = this.options.remarks ? this.options.remarks.default : ''
            })
        }

        getDefaultRemark() {
            return this.options.remarks ? this.options.remarks.default : undefined
        }

        disable() {
            if (!this.enabled) return
            this.el.removeEventListener('mousedown', this.onMouseDown)
            this.el.removeEventListener('mouseover', this.onMouseOver)
            this.el.removeEventListener('mouseup', this.onMouseUp)
            this.el.removeEventListener('contextmenu', this.onContextMenu)
            this.enabled = false
        }

        enable() {
            if (this.enabled) return
            this.el.addEventListener('mousedown', this.onMouseDown)
            this.el.addEventListener('mouseover', this.onMouseOver)
            this.el.addEventListener('mouseup', this.onMouseUp)
            this.el.addEventListener('contextmenu', this.onContextMenu)
            this.enabled = true
        }

        isFull() {
            return this.states.every((row) => row.every((state) => state === 1))
        }
    }

    TimeSheet.DEFAULTS = {
        data: {},
        sheetClass: '',
        start: false,
        end: false,
        remarks: null,
    }

    ti.TimeSheet = TimeSheet

    // jQuery compat: $(tbody).timeSheet(options) returns the TimeSheet instance
    if (window.jQuery && window.jQuery.fn) {
        window.jQuery.fn.timeSheet = function (options) {
            return new TimeSheet(this[0], options)
        }
    }
})();
