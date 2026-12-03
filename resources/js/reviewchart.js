/*
 * Review chart widget
 *
 * Data attributes:
 * - data-control="review-chart" - enables the widget on an element
 * - data-data - Chart.js data object
 */
;(function () {
    "use strict";

    class ReviewChart {
        constructor(element, options) {
            this.el = element
            this.options = options
            this.chartJs = null

            this.initChartJs()
        }

        initChartJs() {
            const canvas = this.el.querySelector('canvas')
            if (!canvas) return

            this.chartJs = new Chart(canvas, this.options)
            this.chartJs.resize()
        }

        dispose() {
            if (this.chartJs) this.chartJs.destroy()
            ti.widget.forget(this.el, 'reviewChart')

            this.chartJs = null
            this.el = null
            this.options = null
        }

        // Kept for backwards compatibility
        unbind() {
            this.dispose()
        }
    }

    ReviewChart.DEFAULTS = {
        alias: undefined,
        responsive: true,
        type: 'bar',
        options: {
            responsive: true,
            legend: {
                display: false,
            },
            maintainAspectRatio: true,
            tooltips: {
                callbacks: {
                    label: function (tooltipItem, data) {
                        return data.labels[tooltipItem.index]
                    },
                },
            },
        },
    }

    ti.widget('reviewChart', ReviewChart, {selector: '[data-control="review-chart"]'})
})();
