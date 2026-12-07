// Turns a Cast LOAD request into the lines and times the receiver shows.
// Loaded by sample_receiver.html; also runs under Node for tests.
;(function (root) {
    function str(value) {
        return value ? String(value) : ''
    }

    function firstUrl(images) {
        return (images && images[0] && images[0].url) || ''
    }

    function buildModel(load) {
        var queueData = (load && load.queueData) || {}
        var items = queueData.items || []
        var container = queueData.containerMetadata || {}
        var meta = (load && load.customData && load.customData.abs && load.customData.abs.meta) || {}
        var first = (items[0] && items[0].media && items[0].media.metadata) || {}
        var isPodcast = queueData.queueType === 'PODCAST_SERIES'

        var itemOffsets = []
        var sum = 0
        items.forEach(function (item) {
            itemOffsets.push(sum)
            sum += (item.media && item.media.duration) || 0
        })

        var series = str(meta.series)
        if (isPodcast) {
            var parts = [str(first.albumName || container.title || queueData.name)]
            if (meta.season) parts.push('Season ' + meta.season)
            if (meta.episode) parts.push('Episode ' + meta.episode)
            series = parts.filter(Boolean).join(' · ')
        }

        return {
            mediaType: isPodcast ? 'podcast' : 'book',
            bookTitle: str(isPodcast ? first.albumName || container.title : container.title || queueData.name),
            subtitle: str(meta.subtitle),
            series: series,
            author: str((container.authors && container.authors.join(', ')) || first.artist),
            narrator: str(container.narrators && container.narrators.join(', ')),
            coverUrl: firstUrl(container.containerImages) || firstUrl(first.images),
            duration: container.containerDuration || sum,
            itemOffsets: itemOffsets,
            itemTitles: items.map(function (item) {
                return str(item.media && item.media.metadata && item.media.metadata.title)
            }),
            sections: (container.sections || []).map(function (s) {
                return { start: s.sectionStartTimeInContainer || 0, duration: s.sectionDuration || 0, title: str(s.title || s.chapterTitle) }
            })
        }
    }

    function bookTime(model, itemIndex, currentTimeSec) {
        return (model.itemOffsets[itemIndex] || 0) + (currentTimeSec || 0)
    }

    function currentChapter(model, time) {
        var sections = model.sections
        var lo = 0
        var hi = sections.length - 1
        while (lo <= hi) {
            var mid = (lo + hi) >> 1
            var s = sections[mid]
            if (time < s.start) hi = mid - 1
            else if (time >= s.start + s.duration) lo = mid + 1
            else return { index: mid, start: s.start, duration: s.duration, title: s.title }
        }
        return null
    }

    function pad(n) {
        return n < 10 ? '0' + n : String(n)
    }

    function formatTime(sec) {
        sec = Math.max(0, Math.floor(sec || 0))
        var h = Math.floor(sec / 3600)
        var m = Math.floor((sec % 3600) / 60)
        var s = sec % 60
        return h ? h + ':' + pad(m) + ':' + pad(s) : m + ':' + pad(s)
    }

    function progress(elapsed, total) {
        return { elapsed: formatTime(elapsed), remaining: '-' + formatTime(total - elapsed), fraction: total > 0 ? Math.min(1, elapsed / total) : 0 }
    }

    function viewLines(model, itemIndex, time) {
        var chapter = currentChapter(model, time)
        var itemTitle = model.itemTitles[itemIndex] || ''
        var large = (chapter && chapter.title) || itemTitle || model.bookTitle
        var middle = model.mediaType === 'podcast' ? itemTitle : model.bookTitle
        var book = progress(time, model.duration)
        book.percent = Math.floor(book.fraction * 100)
        var chapterView = null
        if (chapter) {
            chapterView = progress(time - chapter.start, chapter.duration)
            chapterView.label = 'Chapter ' + (chapter.index + 1) + ' / ' + model.sections.length
        }
        return {
            large: large,
            middle: middle === large ? '' : middle,
            subtitle: model.subtitle,
            series: model.series,
            by: model.author ? 'by ' + model.author : '',
            readBy: model.narrator ? 'read by ' + model.narrator : '',
            chapter: chapterView,
            book: book
        }
    }

    var api = { buildModel: buildModel, bookTime: bookTime, currentChapter: currentChapter, viewLines: viewLines, formatTime: formatTime }
    if (typeof module !== 'undefined' && module.exports) module.exports = api
    else root.AbsReceiverView = api
})(this)
