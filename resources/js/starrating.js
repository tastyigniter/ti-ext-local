/*
 * Star rating form widget
 *
 * Renders clickable star icons into the element's .rating container and keeps the score
 * in a hidden input named after the scoreName option (replaces the jQuery Raty plugin).
 *
 * Data attributes:
 * - data-control="star-rating" - enables the widget on an element
 * - data-score, data-score-name, data-hints, data-read-only
 */
;(function () {
    "use strict";

    class StarRating {
        constructor(element, options) {
            this.el = element
            this.options = options
            this.stars = []

            this.init()
        }

        init() {
            this.ratingElement = this.el.querySelector('.rating')
            if (!this.ratingElement) return

            this.score = this.normalizeScore(this.options.score)
            this.readOnly = this.options.readOnly === true || this.options.readOnly === 'true'

            this.createStars()
            this.createScoreField()
            this.fill(this.score)

            if (this.readOnly) {
                this.lock()
            } else {
                this.ratingElement.style.cursor = 'pointer'
                this.bind()
            }
        }

        dispose() {
            if (this.ratingElement) {
                this.ratingElement.removeEventListener('mouseover', this.onMouseOver)
                this.ratingElement.removeEventListener('mouseleave', this.onMouseLeave)
                this.ratingElement.removeEventListener('click', this.onClick)
            }
            if (window.ti && ti.widget) {
                ti.widget.forget(this.el, 'starRating')
            } else {
                initialized.delete(this.el)
            }

            this.stars = []
            this.ratingElement = null
            this.el = null
            this.options = null
        }

        normalizeScore(score) {
            const value = parseInt(score, 10)
            if (isNaN(value)) return 0

            return Math.min(Math.max(value, 0), this.options.number)
        }

        getHint(score) {
            if (!score) return this.options.noRatedMsg

            const hint = (this.options.hints || [])[score-1]

            return hint === '' ? '' : (hint || String(score))
        }

        createStars() {
            this.ratingElement.innerHTML = ''

            for (let i = 1; i <= this.options.number; i++) {
                const star = document.createElement(this.options.starType)
                star.dataset.alt = i
                star.className = this.options.starOff
                star.title = this.getHint(i)
                this.ratingElement.append(star)
                this.stars.push(star)

                if (i < this.options.number) this.ratingElement.append(' ')
            }
        }

        createScoreField() {
            this.scoreField = document.createElement('input')
            this.scoreField.type = 'hidden'
            this.scoreField.name = this.options.scoreName
            this.scoreField.value = this.score || ''
            this.ratingElement.append(this.scoreField)
        }

        fill(score) {
            this.stars.forEach((star, idx) => {
                star.className = idx < score ? this.options.starOn : this.options.starOff
            })
        }

        lock() {
            const hint = this.getHint(this.score)

            this.ratingElement.style.cursor = ''
            this.ratingElement.title = hint
            this.scoreField.readOnly = true
            this.stars.forEach((star) => star.title = hint)
        }

        bind() {
            const starFromEvent = (event) => {
                const star = event.target.closest('[data-alt]')

                return star && this.ratingElement.contains(star) ? parseInt(star.dataset.alt, 10) : null
            }

            this.onMouseOver = (event) => {
                const score = starFromEvent(event)
                if (score !== null) this.fill(score)
            }

            this.onMouseLeave = () => this.fill(this.score)

            this.onClick = (event) => {
                const score = starFromEvent(event)
                if (score !== null) this.setScore(score)
            }

            this.ratingElement.addEventListener('mouseover', this.onMouseOver)
            this.ratingElement.addEventListener('mouseleave', this.onMouseLeave)
            this.ratingElement.addEventListener('click', this.onClick)
        }

        // PUBLIC API
        // ============================

        setScore(score) {
            this.score = this.normalizeScore(score)
            this.scoreField.value = this.score || ''
            this.fill(this.score)

            this.scoreField.dispatchEvent(new Event('change', {bubbles: true}))
        }

        getScore() {
            return this.score
        }
    }

    StarRating.DEFAULTS = {
        score: null,
        scoreName: null,
        readOnly: false,
        hints: [],
        number: 5,
        noRatedMsg: 'Not rated yet!',
        starOff: 'far fa-star',
        starOn: 'fas fa-star',
        starType: 'i',
    }

    const SELECTOR = '[data-control="star-rating"]'

    // Admin: register with the ti widget registry
    if (window.ti && ti.widget) {
        ti.widget('starRating', StarRating, {selector: SELECTOR})
        return
    }

    // Frontend (no window.ti, e.g. themes without jQuery): initialise each element once
    const initialized = new WeakSet()

    const parseDataValue = (value) => {
        if (value === 'true') return true
        if (value === 'false') return false
        if (value === 'null') return null
        if (value === +value+'') return +value
        if (/^(?:\{[\w\W]*\}|\[[\w\W]*\])$/.test(value)) {
            try {
                return JSON.parse(value)
            } catch (e) {
            }
        }

        return value
    }

    const initAll = () => {
        document.querySelectorAll(SELECTOR).forEach((el) => {
            if (initialized.has(el)) return
            initialized.add(el)

            const options = Object.assign({}, StarRating.DEFAULTS)
            Object.keys(el.dataset).forEach((key) => options[key] = parseDataValue(el.dataset[key]))

            el.starRating = new StarRating(el, options)
        })
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initAll)
    } else {
        initAll()
    }

    // Re-scan after Livewire updates: the orange theme dispatches "render" on document after
    // livewire:init and every Livewire response; livewire:navigated covers wire:navigate page swaps
    document.addEventListener('render', initAll)
    document.addEventListener('livewire:navigated', initAll)
})();
