(function () {
    'use strict';

    function esc(str) {
        return String(str || '').replace(/[&<>"']/g, function (c) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
        });
    }

    function fmtSec(sec) {
        var s = Math.max(0, Math.floor(Number(sec) || 0));
        var m = Math.floor(s / 60);
        var r = s % 60;
        return m + ':' + (r < 10 ? '0' : '') + r;
    }

    var SIZE_ORDER = ['sm', 'md', 'lg'];
    var clientCache = {};
    var overlaySingleton = null;

    function createLyricsSingleton() {
        if (overlaySingleton) return overlaySingleton;

        var savedSize = localStorage.getItem('rytm_lyrics_size') || 'md';
        if (SIZE_ORDER.indexOf(savedSize) === -1) savedSize = 'md';

        var root = document.createElement('div');
        root.className = 'lyrics-overlay size-' + savedSize;
        root.innerHTML =
            '<div class="lyrics-backdrop">' +
                '<img class="lyrics-bg-art" referrerpolicy="no-referrer" alt="">' +
                '<div class="lyrics-bg-scrim"></div>' +
            '</div>' +
            '<div class="lyrics-shell" role="dialog" aria-modal="true" aria-label="Lirik Lagu">' +
                '<header class="lyrics-header">' +
                    '<div class="lyrics-track-meta">' +
                        '<img class="lyrics-cover" referrerpolicy="no-referrer" alt="">' +
                        '<div class="lyrics-track-text">' +
                            '<div class="lyrics-track-title">Memuat lirik...</div>' +
                            '<div class="lyrics-track-sub"></div>' +
                        '</div>' +
                    '</div>' +
                    '<div class="lyrics-header-actions">' +
                        '<span class="badge lyrics-sync-badge" style="display:none;"></span>' +
                        '<div class="lyrics-offset-group" style="display:none;">' +
                            '<button class="btn btn-sm lyrics-nudge-down" type="button" title="Majukan lirik 0.5 detik">-0.5s</button>' +
                            '<button class="btn btn-sm lyrics-nudge-reset" type="button" title="Reset sinkronisasi">0.0s</button>' +
                            '<button class="btn btn-sm lyrics-nudge-up" type="button" title="Mundurkan lirik 0.5 detik">+0.5s</button>' +
                        '</div>' +
                        '<button class="btn btn-sm lyrics-size-btn" type="button" title="Ubah ukuran teks lirik">Aa</button>' +
                        '<button class="btn btn-sm lyrics-search-toggle-btn" type="button" title="Cari manual atau ganti sumber lirik">🔍 Cari</button>' +
                        '<button class="lyrics-close-btn" type="button" aria-label="Tutup Lirik">✕</button>' +
                    '</div>' +
                '</header>' +
                '<div class="lyrics-search-panel" style="display:none;">' +
                    '<form class="lyrics-search-form">' +
                        '<input class="input lyrics-search-input" type="search" placeholder="Cari judul lagu atau artis (mis. Badai Bulan Desember)..." autocomplete="off">' +
                        '<button class="btn btn-primary btn-sm lyrics-search-submit" type="submit">Cari</button>' +
                        '<button class="btn btn-sm lyrics-search-close" type="button">Tutup</button>' +
                    '</form>' +
                    '<div class="lyrics-search-results"></div>' +
                '</div>' +
                '<div class="lyrics-stage-wrap">' +
                    '<div class="lyrics-stage"></div>' +
                    '<button class="btn btn-primary btn-sm lyrics-follow-btn" type="button" style="display:none;">↓ Ikuti Lirik Aktif</button>' +
                '</div>' +
                '<footer class="lyrics-footer">' +
                    '<div class="lyrics-progress-row">' +
                        '<span class="lyrics-elapsed">0:00</span>' +
                        '<div class="lyrics-progress-bar"><div class="lyrics-progress-fill"></div></div>' +
                        '<span class="lyrics-duration">0:00</span>' +
                    '</div>' +
                    '<div class="lyrics-footer-controls">' +
                        '<span class="lyrics-source-note"></span>' +
                        '<div style="display:flex;gap:8px;align-items:center;">' +
                            '<button class="btn btn-sm lyrics-play-btn" type="button" style="display:none;">Play / Pause</button>' +
                            '<button class="btn btn-danger btn-sm lyrics-skip-btn" type="button" style="display:none;">Vote Skip</button>' +
                        '</div>' +
                    '</div>' +
                '</footer>' +
            '</div>';
        document.body.appendChild(root);

        var bgArtEl = root.querySelector('.lyrics-bg-art');
        var coverEl = root.querySelector('.lyrics-cover');
        var titleEl = root.querySelector('.lyrics-track-title');
        var subEl = root.querySelector('.lyrics-track-sub');
        var syncBadgeEl = root.querySelector('.lyrics-sync-badge');
        var offsetGroupEl = root.querySelector('.lyrics-offset-group');
        var nudgeDownBtn = root.querySelector('.lyrics-nudge-down');
        var nudgeResetBtn = root.querySelector('.lyrics-nudge-reset');
        var nudgeUpBtn = root.querySelector('.lyrics-nudge-up');
        var sizeBtn = root.querySelector('.lyrics-size-btn');
        var searchToggleBtn = root.querySelector('.lyrics-search-toggle-btn');
        var searchPanelEl = root.querySelector('.lyrics-search-panel');
        var searchFormEl = root.querySelector('.lyrics-search-form');
        var searchInputEl = root.querySelector('.lyrics-search-input');
        var searchSubmitBtn = root.querySelector('.lyrics-search-submit');
        var searchCloseBtn = root.querySelector('.lyrics-search-close');
        var searchResultsEl = root.querySelector('.lyrics-search-results');
        var closeBtn = root.querySelector('.lyrics-close-btn');
        var stageEl = root.querySelector('.lyrics-stage');
        var followBtn = root.querySelector('.lyrics-follow-btn');
        var elapsedEl = root.querySelector('.lyrics-elapsed');
        var durationEl = root.querySelector('.lyrics-duration');
        var progressFillEl = root.querySelector('.lyrics-progress-fill');
        var sourceNoteEl = root.querySelector('.lyrics-source-note');
        var playBtn = root.querySelector('.lyrics-play-btn');
        var skipBtn = root.querySelector('.lyrics-skip-btn');

        var st = {
            open: false,
            track: null,
            videoId: '',
            lyrics: null,
            activeIdx: -2,
            autoScroll: true,
            offsetSec: 0,
            offsetsByVid: {},
            size: savedSize,
            fetchSeq: 0,
            lastElapsedSec: 0,
            isPlaying: false,
            hostOnline: false,
            canSeek: false,
            lineEls: [],
            options: {}
        };

        function updateFollowVisibility() {
            var show = !!(st.lyrics && st.lyrics.synced && !st.autoScroll);
            followBtn.style.display = show ? 'inline-flex' : 'none';
        }

        function updateOffsetLabel() {
            var v = Math.round(st.offsetSec * 10) / 10;
            nudgeResetBtn.textContent = (v > 0 ? '+' : '') + v.toFixed(1) + 's';
        }

        function setThumb(url, videoId) {
            var fb = videoId ? ('https://i.ytimg.com/vi/' + encodeURIComponent(videoId) + '/hqdefault.jpg') : '';
            var src = url || fb;
            coverEl.onerror = function () {
                if (fb && coverEl.src !== fb) coverEl.src = fb;
                else coverEl.onerror = null;
            };
            coverEl.src = src;
            bgArtEl.onerror = function () {
                if (fb && bgArtEl.src !== fb) bgArtEl.src = fb;
                else bgArtEl.onerror = null;
            };
            bgArtEl.src = src;
        }

        function scrollToActiveLine(immediate) {
            if (!st.autoScroll || st.activeIdx < 0 || !st.lineEls[st.activeIdx]) return;
            var lineEl = st.lineEls[st.activeIdx];
            var targetTop = lineEl.offsetTop - (stageEl.clientHeight * 0.38) + (lineEl.clientHeight / 2);
            stageEl.scrollTo({
                top: Math.max(0, targetTop),
                behavior: immediate ? 'auto' : 'smooth'
            });
        }

        function renderLyricsBody() {
            st.lineEls = [];
            st.activeIdx = -2;
            var data = st.lyrics;

            if (!st.track) {
                syncBadgeEl.style.display = 'none';
                offsetGroupEl.style.display = 'none';
                sourceNoteEl.textContent = '';
                stageEl.innerHTML = '<div class="lyrics-empty">Belum ada lagu yang sedang diputar.</div>';
                return;
            }

            if (!data) {
                syncBadgeEl.style.display = 'none';
                offsetGroupEl.style.display = 'none';
                sourceNoteEl.textContent = 'Mencari lirik...';
                stageEl.innerHTML = '<div class="lyrics-empty"><div class="lyrics-pulse">♪</div>Mencari lirik untuk "' + esc(st.track.title) + '"...</div>';
                return;
            }

            if (!data.found) {
                syncBadgeEl.style.display = 'inline-flex';
                syncBadgeEl.className = 'badge lyrics-sync-badge';
                syncBadgeEl.textContent = 'Tidak tersedia';
                offsetGroupEl.style.display = 'none';
                sourceNoteEl.textContent = '';
                stageEl.innerHTML =
                    '<div class="lyrics-empty">' +
                        '<div style="font-size:2rem;margin-bottom:8px;">🎤</div>' +
                        '<strong>Lirik tidak ditemukan secara otomatis</strong>' +
                        '<p style="margin:6px 0 14px;color:rgba(255,255,255,0.68);font-size:0.86rem;">Instrumental, remix, judul berbeda, atau lagu cover. Coba cari manual berdasarkan judul lagu!</p>' +
                        '<div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;">' +
                            '<button class="btn btn-primary btn-sm lyrics-open-search-btn" type="button">🔍 Cari Lirik Manual</button>' +
                            '<button class="btn btn-sm lyrics-retry-btn" type="button">↻ Coba Ulang</button>' +
                        '</div>' +
                    '</div>';
                return;
            }

            if (data.synced && Array.isArray(data.lines) && data.lines.length > 0) {
                syncBadgeEl.style.display = 'inline-flex';
                syncBadgeEl.className = 'badge badge-playlist lyrics-sync-badge';
                syncBadgeEl.textContent = '● Live Sync';
                offsetGroupEl.style.display = 'inline-flex';
                updateOffsetLabel();
                sourceNoteEl.textContent = 'Sumber: ' + (data.source || 'LRCLIB (Synced)') + (st.canSeek ? ' • Klik baris untuk lompat' : '');

                var introHtml = '<div class="lyrics-intro-pill">♪ Bersiap nyanyi bareng... ♪</div>';
                var linesHtml = data.lines.map(function (ln, idx) {
                    var cls = 'lyrics-line' + (ln.isBreak ? ' is-break' : '') + (st.canSeek ? ' is-clickable' : '');
                    return '<div class="' + cls + '" data-idx="' + idx + '" data-ms="' + Number(ln.timeMs || 0) + '">' + esc(ln.text) + '</div>';
                }).join('');

                stageEl.innerHTML = '<div class="lyrics-lines-wrap">' + introHtml + linesHtml + '</div>';
                st.lineEls = Array.prototype.slice.call(stageEl.querySelectorAll('.lyrics-line'));
                stageEl.scrollTop = 0;
                updateActiveLine(st.lastElapsedSec, true);
                return;
            }

            // Unsynced plain lyrics fallback
            syncBadgeEl.style.display = 'inline-flex';
            syncBadgeEl.className = 'badge badge-radio lyrics-sync-badge';
            syncBadgeEl.textContent = 'Teks Lirik';
            offsetGroupEl.style.display = 'none';
            sourceNoteEl.textContent = 'Sumber: ' + (data.source || 'YouTube Music') + ' • Gulir manual';

            var plain = data.plainLines || [];
            var plainHtml = plain.map(function (line) {
                if (!String(line || '').trim()) {
                    return '<div class="lyrics-plain-gap"></div>';
                }
                return '<div class="lyrics-plain-line">' + esc(line) + '</div>';
            }).join('');

            stageEl.innerHTML = '<div class="lyrics-lines-wrap is-plain">' + plainHtml + '</div>';
            stageEl.scrollTop = 0;
        }

        function updateActiveLine(elapsedSec, forceScroll) {
            if (!st.open || !st.lyrics || !st.lyrics.synced || !st.lineEls.length) return;
            var lines = st.lyrics.lines;
            var targetMs = (Number(elapsedSec || 0) + st.offsetSec) * 1000;

            var newIdx = -1;
            for (var i = 0; i < lines.length; i++) {
                if (lines[i].timeMs <= targetMs) {
                    newIdx = i;
                } else {
                    break;
                }
            }

            if (newIdx === st.activeIdx && !forceScroll) return;
            st.activeIdx = newIdx;

            var introEl = stageEl.querySelector('.lyrics-intro-pill');
            if (introEl) {
                introEl.classList.toggle('is-visible', newIdx === -1);
            }

            for (var j = 0; j < st.lineEls.length; j++) {
                var elLine = st.lineEls[j];
                elLine.classList.toggle('is-active', j === newIdx);
                elLine.classList.toggle('is-past', newIdx >= 0 && j < newIdx);
                elLine.classList.toggle('is-upcoming', j > newIdx);
            }

            if (st.autoScroll && newIdx >= 0) {
                scrollToActiveLine(forceScroll);
            }
        }

        async function fetchLyricsForTrack(track, forceRefresh) {
            if (!track || !track.video_id) return;
            var vid = String(track.video_id);
            if (!forceRefresh && Object.prototype.hasOwnProperty.call(clientCache, vid)) {
                st.lyrics = clientCache[vid];
                renderLyricsBody();
                return;
            }

            var mySeq = ++st.fetchSeq;
            st.lyrics = null;
            renderLyricsBody();

            try {
                var qs = 'api.php?action=lyrics&video_id=' + encodeURIComponent(vid)
                    + '&title=' + encodeURIComponent(track.title || '')
                    + '&artist=' + encodeURIComponent(track.artist || '')
                    + '&duration_sec=' + encodeURIComponent(String(track.duration_sec || 0))
                    + (forceRefresh ? '&refresh=1' : '');
                var res = await fetch(qs);
                var data = await res.json();
                if (!res.ok || !data.ok) {
                    throw new Error(data.error || ('HTTP ' + res.status));
                }
                if (mySeq !== st.fetchSeq || vid !== st.videoId) return;
                clientCache[vid] = data;
                st.lyrics = data;
                renderLyricsBody();
            } catch (err) {
                if (mySeq !== st.fetchSeq || vid !== st.videoId) return;
                st.lyrics = { found: false, synced: false, lines: [], plainLines: [], error: err.message };
                renderLyricsBody();
            }
        }

        function applyPlayback(playback) {
            playback = playback || {};
            var track = playback.track || null;
            st.lastElapsedSec = Number(playback.elapsedSec || 0);
            st.isPlaying = !!playback.isPlaying;
            st.hostOnline = playback.hostOnline !== false;
            st.canSeek = !!playback.canSeek;

            if (!track) {
                if (st.videoId !== '') {
                    st.track = null;
                    st.videoId = '';
                    st.lyrics = null;
                    titleEl.textContent = 'Belum ada lagu diputar';
                    subEl.textContent = 'Putar atau antrekan lagu untuk mulai sing along';
                    renderLyricsBody();
                }
                elapsedEl.textContent = '0:00';
                durationEl.textContent = '0:00';
                progressFillEl.style.width = '0%';
                playBtn.style.display = 'none';
                skipBtn.style.display = 'none';
                return;
            }

            var vid = String(track.video_id || '');
            var trackChanged = vid !== st.videoId;
            st.track = track;

            if (trackChanged) {
                st.videoId = vid;
                st.autoScroll = true;
                st.offsetSec = st.offsetsByVid[vid] || 0;
                closeSearchPanel();
                if (searchResultsEl) searchResultsEl.innerHTML = '';
                if (searchInputEl) searchInputEl.value = '';
                updateFollowVisibility();
                setThumb(track.thumbnail_url, vid);
                titleEl.textContent = track.title || 'Untitled';
                subEl.textContent = track.artist || 'YouTube Music';
                if (st.open) {
                    fetchLyricsForTrack(track, false);
                }
            }

            var total = Number(track.duration_sec || 0);
            var elapsed = st.lastElapsedSec;
            if (total > 0 && elapsed > total) elapsed = total;
            elapsedEl.textContent = fmtSec(elapsed);
            durationEl.textContent = track.duration_text || fmtSec(total);
            progressFillEl.style.width = total > 0 ? Math.min(100, (elapsed / total) * 100).toFixed(1) + '%' : '0%';

            if (playback.canControl && typeof st.options.onTogglePlay === 'function') {
                playBtn.style.display = '';
                playBtn.textContent = st.isPlaying ? '⏸ Pause' : '▶ Play';
            } else {
                playBtn.style.display = 'none';
            }

            if (typeof st.options.onVoteSkip === 'function') {
                skipBtn.style.display = '';
                skipBtn.textContent = playback.skipLabel || 'Skip';
                skipBtn.disabled = !!playback.skipDisabled;
            } else {
                skipBtn.style.display = 'none';
            }

            if (st.open) {
                updateActiveLine(elapsed, false);
            }
        }

        function pauseAutoScroll() {
            if (st.lyrics && st.lyrics.synced && st.autoScroll) {
                st.autoScroll = false;
                updateFollowVisibility();
            }
        }

        stageEl.addEventListener('wheel', pauseAutoScroll, { passive: true });
        stageEl.addEventListener('touchstart', pauseAutoScroll, { passive: true });
        stageEl.addEventListener('pointerdown', function (e) {
            if (!e.target.closest('.lyrics-line.is-clickable')) {
                pauseAutoScroll();
            }
        }, { passive: true });

        async function runManualSearch() {
            var q = (searchInputEl.value || '').trim();
            if (!q) return;
            searchSubmitBtn.disabled = true;
            searchResultsEl.innerHTML = '<div style="padding:10px;color:rgba(255,255,255,0.7);font-size:0.82rem;">Mencari lirik...</div>';
            try {
                var res = await fetch('api.php?action=lyrics_search&q=' + encodeURIComponent(q));
                var data = await res.json();
                if (!res.ok || !data.ok) throw new Error(data.error || ('HTTP ' + res.status));
                var items = data.items || [];
                if (items.length === 0) {
                    searchResultsEl.innerHTML = '<div style="padding:10px;color:rgba(255,255,255,0.65);font-size:0.82rem;">Tidak ada hasil untuk "' + esc(q) + '". Coba kata kunci judul yang lebih pendek.</div>';
                    return;
                }
                searchResultsEl.innerHTML = items.map(function (it) {
                    var badge = it.synced
                        ? '<span class="badge badge-playlist">● Synced</span>'
                        : '<span class="badge badge-radio">' + esc(it.source || 'Teks') + '</span>';
                    var dur = it.durationSec > 0 ? (' • ' + fmtSec(it.durationSec)) : '';
                    return '<div class="lyrics-search-row">' +
                        '<div style="min-width:0;flex:1;">' +
                            '<div class="lyrics-search-title">' + esc(it.title) + '</div>' +
                            '<div class="lyrics-search-sub">' + esc(it.artist || 'Unknown') + dur + '</div>' +
                        '</div>' +
                        badge +
                        '<button class="btn btn-sm btn-primary lyrics-pick-btn" type="button" data-pick=\'' + esc(JSON.stringify(it)) + '\'>Pakai</button>' +
                    '</div>';
                }).join('');
            } catch (err) {
                searchResultsEl.innerHTML = '<div style="padding:10px;color:#fecaca;font-size:0.82rem;">' + esc(err.message) + '</div>';
            } finally {
                searchSubmitBtn.disabled = false;
            }
        }

        function openSearchPanel(autoSearch) {
            if (!searchPanelEl) return;
            searchPanelEl.style.display = '';
            if (st.track && !searchInputEl.value) {
                searchInputEl.value = String(st.track.title || '').replace(/\([^)]*\)|\[[^\]]*\]/g, '').trim();
            }
            searchInputEl.focus();
            if (autoSearch && searchInputEl.value.trim()) {
                runManualSearch();
            }
        }

        function closeSearchPanel() {
            if (searchPanelEl) searchPanelEl.style.display = 'none';
        }

        if (searchToggleBtn) {
            searchToggleBtn.addEventListener('click', function () {
                if (searchPanelEl.style.display === 'none') {
                    searchInputEl.value = st.track ? String(st.track.title || '').replace(/\([^)]*\)|\[[^\]]*\]/g, '').trim() : '';
                    openSearchPanel(false);
                } else {
                    closeSearchPanel();
                }
            });
        }
        if (searchCloseBtn) {
            searchCloseBtn.addEventListener('click', closeSearchPanel);
        }
        if (searchFormEl) {
            searchFormEl.addEventListener('submit', function (e) {
                e.preventDefault();
                runManualSearch();
            });
        }
        if (searchResultsEl) {
            searchResultsEl.addEventListener('click', async function (e) {
                var pickBtn = e.target.closest('.lyrics-pick-btn');
                if (!pickBtn || !st.videoId) return;
                pickBtn.disabled = true;
                try {
                    var pick = JSON.parse(pickBtn.dataset.pick || '{}');
                    var res = await fetch('api.php?action=lyrics_pick', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            video_id: st.videoId,
                            kind: pick.kind,
                            lrclib_id: pick.lrclibId || 0,
                            ytm_vid: pick.videoId || ''
                        })
                    });
                    var data = await res.json();
                    if (!res.ok || !data.ok) throw new Error(data.error || ('HTTP ' + res.status));
                    clientCache[st.videoId] = data;
                    st.lyrics = data;
                    st.autoScroll = true;
                    closeSearchPanel();
                    renderLyricsBody();
                } catch (err) {
                    pickBtn.disabled = false;
                    searchResultsEl.insertAdjacentHTML('afterbegin', '<div style="padding:6px 10px;color:#fecaca;font-size:0.8rem;">' + esc(err.message) + '</div>');
                }
            });
        }

        stageEl.addEventListener('click', function (e) {
            var openSearchBtn = e.target.closest('.lyrics-open-search-btn');
            if (openSearchBtn) {
                searchInputEl.value = st.track ? String(st.track.title || '').replace(/\([^)]*\)|\[[^\]]*\]/g, '').trim() : '';
                openSearchPanel(true);
                return;
            }
            var retryBtn = e.target.closest('.lyrics-retry-btn');
            if (retryBtn && st.track) {
                fetchLyricsForTrack(st.track, true);
                return;
            }
            var lineEl = e.target.closest('.lyrics-line.is-clickable');
            if (lineEl && st.canSeek && typeof st.options.onSeek === 'function') {
                var targetSec = Math.max(0, Number(lineEl.dataset.ms || 0) / 1000 - st.offsetSec);
                st.autoScroll = true;
                updateFollowVisibility();
                st.options.onSeek(targetSec);
            }
        });

        followBtn.addEventListener('click', function () {
            st.autoScroll = true;
            updateFollowVisibility();
            scrollToActiveLine(false);
        });

        nudgeDownBtn.addEventListener('click', function () {
            st.offsetSec = Math.max(-15, Math.round((st.offsetSec - 0.5) * 10) / 10);
            if (st.videoId) st.offsetsByVid[st.videoId] = st.offsetSec;
            updateOffsetLabel();
            updateActiveLine(st.lastElapsedSec, false);
        });

        nudgeUpBtn.addEventListener('click', function () {
            st.offsetSec = Math.min(15, Math.round((st.offsetSec + 0.5) * 10) / 10);
            if (st.videoId) st.offsetsByVid[st.videoId] = st.offsetSec;
            updateOffsetLabel();
            updateActiveLine(st.lastElapsedSec, false);
        });

        nudgeResetBtn.addEventListener('click', function () {
            st.offsetSec = 0;
            if (st.videoId) st.offsetsByVid[st.videoId] = 0;
            updateOffsetLabel();
            updateActiveLine(st.lastElapsedSec, false);
        });

        sizeBtn.addEventListener('click', function () {
            var nextIdx = (SIZE_ORDER.indexOf(st.size) + 1) % SIZE_ORDER.length;
            root.classList.remove('size-' + st.size);
            st.size = SIZE_ORDER[nextIdx];
            root.classList.add('size-' + st.size);
            localStorage.setItem('rytm_lyrics_size', st.size);
            scrollToActiveLine(true);
        });

        playBtn.addEventListener('click', function () {
            if (typeof st.options.onTogglePlay === 'function') st.options.onTogglePlay();
        });

        skipBtn.addEventListener('click', function () {
            if (typeof st.options.onVoteSkip === 'function') st.options.onVoteSkip();
        });

        function close() {
            st.open = false;
            root.classList.remove('open');
        }

        closeBtn.addEventListener('click', close);
        document.addEventListener('keydown', function (e) {
            if (e.key === 'Escape' && st.open) {
                close();
            }
        });

        overlaySingleton = {
            open: function (playback, options) {
                st.options = options || st.options || {};
                st.open = true;
                st.autoScroll = true;
                root.classList.add('open');
                applyPlayback(playback);
                if (st.track && (!st.lyrics || st.lyrics.videoId !== st.videoId)) {
                    fetchLyricsForTrack(st.track, false);
                } else {
                    updateFollowVisibility();
                    scrollToActiveLine(true);
                }
            },
            close: close,
            isOpen: function () {
                return st.open;
            },
            sync: function (playback, options) {
                if (options) st.options = options;
                applyPlayback(playback);
            },
            tickTime: function (elapsedSec) {
                if (!st.open) return;
                st.lastElapsedSec = Number(elapsedSec || 0);
                var total = st.track ? Number(st.track.duration_sec || 0) : 0;
                var shown = total > 0 && st.lastElapsedSec > total ? total : st.lastElapsedSec;
                elapsedEl.textContent = fmtSec(shown);
                progressFillEl.style.width = total > 0 ? Math.min(100, (shown / total) * 100).toFixed(1) + '%' : '0%';
                updateActiveLine(shown, false);
            }
        };

        return overlaySingleton;
    }

    window.getLyricsOverlay = createLyricsSingleton;
})();
