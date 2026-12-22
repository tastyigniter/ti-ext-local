/*
 * Schedule editor form widget
 *
 * Data attributes:
 * - data-control="scheduleeditor" - enables the widget on an element
 */
;(function () {
    "use strict";

    const {data: getData, dataOptions} = ti.utils

    class ScheduleEditor {
        constructor(element, options) {
            this.el = element
            this.options = options
            this.editorModal = null
            this.timesheet = null

            this.init()
        }

        init() {
            this.onControlClickHandler = (event, el) => this.onControlClick(event, el)
            ti.on(this.el, 'click', '[data-editor-control]', this.onControlClickHandler)
        }

        dispose() {
            ti.off(this.el, 'click', '[data-editor-control]', this.onControlClickHandler)
            ti.widget.forget(this.el, 'scheduleEditor')

            if (this.timesheet) this.timesheet.dispose()
            if (this.editorModal) this.editorModal.hide()

            this.timesheet = null
            this.editorModal = null
            this.el = null
            this.options = null
        }

        getTimesheetElement() {
            const modalEl = this.editorModal && this.editorModal.modalElement

            return (modalEl && modalEl.querySelector(this.options.timesheetSelector))
                || document.querySelector(this.options.timesheetSelector)
        }

        getTimesheetOptions() {
            return dataOptions(this.getTimesheetElement())
        }

        initTimesheet() {
            const timesheetEl = this.getTimesheetElement()
            if (!timesheetEl) return

            const timesheetOptions = this.getTimesheetOptions(),
                timesheetHeadings = this.getTimesheetHeadings(),
                timesheetData = this.parseTimesheetData()

            if (this.timesheet) this.timesheet.dispose()

            this.timesheet = new ti.TimeSheet(timesheetEl.querySelector('table > tbody'), {
                data: {
                    dimensions: [this.options.timesheetYCount, this.options.timesheetXCount * 60 / timesheetOptions.cellDuration],
                    colHead: timesheetHeadings,
                    rowHead: timesheetOptions.days,
                    sheetHead: {name: this.options.timesheetHeadText},
                    sheetData: timesheetData.data,
                },
                remarks: {title: '', default: this.options.timesheetEmptyText},
                end: () => this.onTimesheetEnd(),
            })

            timesheetData.remarks.forEach((remark, idx) => {
                this.timesheet.setRemark(idx, remark === '' ? '-' : remark)
            })

            this.onTimesheetEnd()
        }

        loadRecordForm(button) {
            const self = this

            this.editorModal = new ti.recordEditor.modal({
                alias: this.options.alias,
                recordId: getData(button, 'schedule-code'),
                onLoad() {
                    self.onModalLoad()
                },
                onSave() {
                    this.hide()
                },
                onClose() {
                    if (self.timesheet) self.timesheet.dispose()
                    self.timesheet = null
                    self.editorModal = null
                },
            })
        }

        getTimesheetHeadings() {
            const cellDuration = this.getTimesheetOptions().cellDuration,
                pad = (value) => value.toString().padStart(2, '0'),
                result = []

            for (let hourOfDay = 0; hourOfDay < 24; hourOfDay++) {
                const hourPadded = pad(hourOfDay),
                    nextHourPadded = pad(hourOfDay === 23 ? 0 : hourOfDay+1)

                for (let minuteOfDay = 0; minuteOfDay < 60; minuteOfDay += cellDuration) {
                    result.push({
                        name: (hourOfDay % 4 === 0) ? hourPadded : '&nbsp;&nbsp;&nbsp;&nbsp;',
                        title: hourPadded+':'+pad(minuteOfDay)+'-'+(minuteOfDay === (60 - cellDuration)
                            ? nextHourPadded+':00'
                            : hourPadded+':'+(minuteOfDay + (60 / cellDuration))),
                    })
                }
            }

            return result
        }

        parseTimesheetData() {
            const timesheetOptions = this.getTimesheetOptions(),
                result = {data: [], remarks: []}

            for (let dayOfWeek = 0; dayOfWeek < 7; dayOfWeek++) {
                const day = [],
                    dayValues = timesheetOptions.values[dayOfWeek]

                if (dayValues) {
                    const timesheetHours = dayValues.hours
                    let isOpen = false

                    for (let hourOfDay = 0; hourOfDay < 24; hourOfDay++) {
                        for (let minuteOfDay = 0; minuteOfDay < 60; minuteOfDay += timesheetOptions.cellDuration) {
                            timesheetHours.forEach((hours) => {
                                const openHour = hours.open.split(':').map((v) => parseInt(v)),
                                    closeHour = hours.close.split(':').map((v) => parseInt(v))

                                if (openHour[0] === hourOfDay && openHour[1] <= minuteOfDay) isOpen = true
                                if (closeHour[0] === hourOfDay && closeHour[1] <= minuteOfDay) isOpen = false
                            })
                            day.push(isOpen ? 1 : 0)
                        }
                    }

                    result.remarks.push(dayValues.hours.map((hours) => hours.open+'-'+hours.close).join(', '))
                } else {
                    result.remarks.push('-')
                }

                result.data.push(day)
            }

            return result
        }

        // EVENT HANDLERS
        // ============================

        onControlClick(event, button) {
            switch (getData(button, 'editor-control')) {
                case 'load-schedule':
                    this.loadRecordForm(button)
                    break
            }
        }

        onModalLoad() {
            this.initTimesheet()
        }

        onTimesheetEnd() {
            const timesheetOptions = this.getTimesheetOptions(),
                minuteDivisor = (60 / timesheetOptions.cellDuration),
                formatTime = (index) => {
                    let time = Math.floor(index / minuteDivisor)+':'+(index % minuteDivisor) * (60 / timesheetOptions.cellDuration)
                    if (time.indexOf(':') === 1) time = '0'+time
                    if (time.length === 4) time += '0'

                    return time
                },
                value = []

            this.timesheet.getSheetStates().forEach((day, idx) => {
                const hours = []
                let isOpen = false,
                    openTime = ''

                for (let dayIterator = 0; dayIterator < this.options.timesheetXCount; dayIterator++) {
                    if (day[dayIterator] === 1 && !isOpen) {
                        isOpen = true
                        openTime = formatTime(dayIterator)
                    } else if (day[dayIterator] === 0 && isOpen) {
                        isOpen = false
                        hours.push({open: openTime, close: formatTime(dayIterator)})
                        openTime = ''
                    }
                }

                if (isOpen) hours.push({open: openTime, close: '23:59'})

                value.push({day: idx, hours, status: hours.length > 0})

                const remark = hours.map((h) => h.open+'-'+h.close).join(', ')
                this.timesheet.setRemark(idx, remark === '' ? '-' : remark)
            })

            const scope = (this.editorModal && this.editorModal.modalElement) || document
            scope.querySelectorAll('[name="'+timesheetOptions.fieldName+'"]').forEach((input) => {
                input.value = JSON.stringify(value)
            })
        }
    }

    ScheduleEditor.DEFAULTS = {
        data: {},
        alias: undefined,
        timesheetSelector: '[data-control="timesheet"]',
        timesheetHeadText: "Date\\Time",
        timesheetEmptyText: '-',
        timesheetXCount: 24,
        timesheetYCount: 7,
    }

    ti.widget('scheduleEditor', ScheduleEditor, {selector: '[data-control="scheduleeditor"]'})
})();
