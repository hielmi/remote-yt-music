(function () {
    'use strict';

    var W = 1080;
    var H = 1920;
    var FONT_STACK = "'Segoe UI', system-ui, -apple-system, BlinkMacSystemFont, sans-serif";

    var THEMES = {
        rose: {
            label: 'Neon Rose',
            dot: '#ff2d55',
            bgTop: '#2a0b24',
            bgMid: '#4f102e',
            bgBot: '#090c16',
            accent: '#ff2d55',
            accent2: '#fda4af',
            glow1: 'rgba(255, 45, 85, 0.42)',
            glow2: 'rgba(124, 58, 237, 0.34)'
        },
        violet: {
            label: 'Violet',
            dot: '#a855f7',
            bgTop: '#190b38',
            bgMid: '#37176c',
            bgBot: '#090c18',
            accent: '#a855f7',
            accent2: '#7dd3fc',
            glow1: 'rgba(168, 85, 247, 0.42)',
            glow2: 'rgba(56, 189, 248, 0.32)'
        },
        emerald: {
            label: 'Emerald',
            dot: '#10b981',
            bgTop: '#062922',
            bgMid: '#0d4e42',
            bgBot: '#070b14',
            accent: '#10b981',
            accent2: '#6ee7b7',
            glow1: 'rgba(16, 185, 129, 0.40)',
            glow2: 'rgba(59, 130, 246, 0.28)'
        },
        gold: {
            label: 'Sunset',
            dot: '#f59e0b',
            bgTop: '#301309',
            bgMid: '#5c1f1a',
            bgBot: '#0a0c16',
            accent: '#f59e0b',
            accent2: '#fde68a',
            glow1: 'rgba(245, 158, 11, 0.38)',
            glow2: 'rgba(255, 45, 85, 0.30)'
        }
    };

    var TEMPLATES = [
        { id: 'ringkas', label: 'Kartu Recap' },
        { id: 'top1', label: '#1 Lagu' },
        { id: 'top5', label: 'Top 5 Lagu' },
        { id: 'vibe', label: 'Vibe & DJ' }
    ];

    var imageCache = {};

    function esc(str) {
        return String(str || '').replace(/[&<>"']/g, function (c) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
        });
    }

    function fmtDurationWords(totalSec) {
        var s = Math.max(0, Math.floor(Number(totalSec) || 0));
        if (s <= 0) return '0 mnt';
        var h = Math.floor(s / 3600);
        var m = Math.floor((s % 3600) / 60);
        if (h > 0) return h + 'j ' + m + 'm';
        return Math.max(1, m) + ' mnt';
    }

    function fmtHour(hr) {
        if (hr === null || hr === undefined || hr === '') return '-';
        var h = Math.max(0, Math.min(23, Number(hr) || 0));
        return (h < 10 ? '0' : '') + h + ':00';
    }

    function loadProxyImage(videoId, hiRes) {
        if (!videoId) return Promise.resolve(null);
        var key = videoId + ':' + (hiRes ? '1' : '0');
        if (Object.prototype.hasOwnProperty.call(imageCache, key)) {
            return imageCache[key];
        }
        var p = new Promise(function (resolve) {
            var img = new Image();
            img.onload = function () { resolve(img); };
            img.onerror = function () { resolve(null); };
            img.src = 'api.php?action=thumb_proxy&vid=' + encodeURIComponent(videoId) + (hiRes ? '&hi=1' : '');
        });
        imageCache[key] = p;
        return p;
    }

    function roundRectPath(ctx, x, y, w, h, r) {
        var radius = Math.min(r, w / 2, h / 2);
        ctx.beginPath();
        ctx.moveTo(x + radius, y);
        ctx.arcTo(x + w, y, x + w, y + h, radius);
        ctx.arcTo(x + w, y + h, x, y + h, radius);
        ctx.arcTo(x, y + h, x, y, radius);
        ctx.arcTo(x, y, x + w, y, radius);
        ctx.closePath();
    }

    function drawGlassBox(ctx, x, y, w, h, r, fill, stroke) {
        ctx.save();
        roundRectPath(ctx, x, y, w, h, r || 28);
        ctx.fillStyle = fill || 'rgba(255, 255, 255, 0.075)';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = stroke || 'rgba(255, 255, 255, 0.15)';
        ctx.stroke();
        ctx.restore();
    }

    function drawPill(ctx, text, x, y, padX, height, bg, color, font, alignCenter) {
        ctx.save();
        ctx.font = font;
        var tw = ctx.measureText(text).width;
        var pw = tw + padX * 2;
        var px = alignCenter ? (x - pw / 2) : x;
        roundRectPath(ctx, px, y, pw, height, height / 2);
        ctx.fillStyle = bg;
        ctx.fill();
        ctx.fillStyle = color;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(text, px + pw / 2, y + height / 2 + 1);
        ctx.restore();
        return pw;
    }

    function fitEllipsis(ctx, text, maxW) {
        var s = String(text || '');
        if (!s || ctx.measureText(s).width <= maxW) return s;
        var lo = 0;
        var hi = s.length;
        while (lo < hi) {
            var mid = Math.ceil((lo + hi) / 2);
            if (ctx.measureText(s.slice(0, mid) + '…').width <= maxW) {
                lo = mid;
            } else {
                hi = mid - 1;
            }
        }
        return s.slice(0, lo) + '…';
    }

    function wrapTextLines(ctx, text, maxW, maxLines) {
        var words = String(text || '').trim().split(/\s+/);
        if (!words[0]) return [''];
        var lines = [];
        var cur = '';
        for (var i = 0; i < words.length; i++) {
            var test = cur ? (cur + ' ' + words[i]) : words[i];
            if (ctx.measureText(test).width <= maxW) {
                cur = test;
            } else {
                if (cur) {
                    lines.push(cur);
                    if (lines.length === maxLines) {
                        lines[maxLines - 1] = fitEllipsis(ctx, lines[maxLines - 1] + ' ' + words.slice(i).join(' '), maxW);
                        return lines;
                    }
                    cur = words[i];
                } else {
                    lines.push(fitEllipsis(ctx, words[i], maxW));
                    if (lines.length === maxLines) return lines;
                    cur = '';
                }
            }
        }
        if (cur && lines.length < maxLines) {
            lines.push(fitEllipsis(ctx, cur, maxW));
        }
        return lines;
    }

    function drawCoverImage(ctx, img, x, y, size, radius, theme) {
        ctx.save();
        roundRectPath(ctx, x, y, size, size, radius);
        ctx.clip();

        if (img && img.width > 0 && img.height > 0) {
            var scale = Math.max(size / img.width, size / img.height);
            var dw = img.width * scale;
            var dh = img.height * scale;
            var dx = x + (size - dw) / 2;
            var dy = y + (size - dh) / 2;
            ctx.drawImage(img, dx, dy, dw, dh);
        } else {
            var g = ctx.createLinearGradient(x, y, x + size, y + size);
            g.addColorStop(0, theme.bgMid);
            g.addColorStop(1, theme.bgBot);
            ctx.fillStyle = g;
            ctx.fillRect(x, y, size, size);
            ctx.fillStyle = 'rgba(255,255,255,0.45)';
            ctx.font = '700 ' + Math.round(size * 0.42) + 'px ' + FONT_STACK;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('♪', x + size / 2, y + size / 2 + 2);
        }
        ctx.restore();

        ctx.save();
        roundRectPath(ctx, x, y, size, size, radius);
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
        ctx.stroke();
        ctx.restore();
    }

    function drawBackdrop(ctx, theme) {
        var bg = ctx.createLinearGradient(0, 0, W * 0.35, H);
        bg.addColorStop(0, theme.bgTop);
        bg.addColorStop(0.42, theme.bgMid);
        bg.addColorStop(1, theme.bgBot);
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        var orb1 = ctx.createRadialGradient(210, 310, 20, 210, 310, 620);
        orb1.addColorStop(0, theme.glow1);
        orb1.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = orb1;
        ctx.fillRect(0, 0, W, H);

        var orb2 = ctx.createRadialGradient(890, 1460, 20, 890, 1460, 640);
        orb2.addColorStop(0, theme.glow2);
        orb2.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = orb2;
        ctx.fillRect(0, 0, W, H);

        // Subtle texture dots
        ctx.fillStyle = 'rgba(255, 255, 255, 0.032)';
        for (var gx = 36; gx < W; gx += 54) {
            for (var gy = 48; gy < H; gy += 54) {
                ctx.beginPath();
                ctx.arc(gx, gy, 1.8, 0, Math.PI * 2);
                ctx.fill();
            }
        }
    }

    function drawFooter(ctx, theme, periodLabel) {
        ctx.save();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
        roundRectPath(ctx, 76, 1756, W - 152, 76, 38);
        ctx.fill();

        ctx.beginPath();
        ctx.arc(122, 1794, 20, 0, Math.PI * 2);
        ctx.fillStyle = theme.accent;
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.font = '800 20px ' + FONT_STACK;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('▶', 124, 1795);

        ctx.textAlign = 'left';
        ctx.font = '700 24px ' + FONT_STACK;
        ctx.fillStyle = '#f8fafc';
        ctx.fillText('Remote YT Music', 158, 1795);

        ctx.textAlign = 'right';
        ctx.font = '600 22px ' + FONT_STACK;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.68)';
        ctx.fillText(periodLabel + ' • LAN Party Recap', W - 114, 1795);
        ctx.restore();
    }

    function renderRingkas(ctx, recap, theme, imgMap) {
        var sum = recap.summary || {};
        var songs = recap.top_songs || [];
        var artists = recap.top_artists || [];
        var reqs = recap.top_requesters || [];
        var vibe = sum.vibe || {};
        var top1 = songs[0] || null;
        var artist1 = artists[0] || null;
        var dj1 = reqs[0] || null;

        drawPill(ctx, 'YT MUSIC RECAP • ' + String(recap.selected_month_label || '').toUpperCase(), 76, 138, 22, 46, 'rgba(255,255,255,0.12)', theme.accent2, '800 21px ' + FONT_STACK, false);

        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillStyle = '#ffffff';
        ctx.font = '900 56px ' + FONT_STACK;
        var titleLines = wrapTextLines(ctx, vibe.title || 'Recap Musik Ruangan', W - 152, 2);
        for (var t = 0; t < titleLines.length; t++) {
            ctx.fillText(titleLines[t], 76, 206 + t * 66);
        }

        // #1 Top Song Card
        var cardY = 358;
        drawGlassBox(ctx, 76, cardY, W - 152, 266, 32, 'rgba(255,255,255,0.09)', 'rgba(255,255,255,0.2)');
        if (top1) {
            drawCoverImage(ctx, imgMap[top1.video_id] || null, 110, cardY + 33, 200, 24, theme);
            ctx.textAlign = 'left';
            ctx.textBaseline = 'top';
            ctx.fillStyle = theme.accent2;
            ctx.font = '800 21px ' + FONT_STACK;
            ctx.fillText('#1 LAGU PALING SERING DIPUTAR', 340, cardY + 34);

            ctx.fillStyle = '#ffffff';
            ctx.font = '800 38px ' + FONT_STACK;
            var t1Lines = wrapTextLines(ctx, top1.title, 624, 2);
            for (var j = 0; j < t1Lines.length; j++) {
                ctx.fillText(t1Lines[j], 340, cardY + 72 + j * 44);
            }
            ctx.fillStyle = 'rgba(255,255,255,0.72)';
            ctx.font = '600 25px ' + FONT_STACK;
            ctx.fillText(fitEllipsis(ctx, top1.artist || 'YouTube Music', 624), 340, cardY + (t1Lines.length > 1 ? 166 : 128));

            drawPill(ctx, 'Diputar ' + top1.plays + 'x', 340, cardY + 202, 20, 40, theme.accent, '#ffffff', '800 21px ' + FONT_STACK, false);
        }

        // Top 5 Songs Card
        var listY = 652;
        drawGlassBox(ctx, 76, listY, W - 152, 578, 32);
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillStyle = 'rgba(255,255,255,0.72)';
        ctx.font = '800 22px ' + FONT_STACK;
        ctx.fillText('TOP 5 LAGU', 112, listY + 28);

        var top5 = songs.slice(0, 5);
        for (var i = 0; i < top5.length; i++) {
            var it = top5[i];
            var ry = listY + 74 + i * 96;
            if (i > 0) {
                ctx.fillStyle = 'rgba(255,255,255,0.08)';
                ctx.fillRect(112, ry - 8, W - 224, 1.5);
            }
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillStyle = i === 0 ? theme.accent2 : 'rgba(255,255,255,0.65)';
            ctx.font = '800 28px ' + FONT_STACK;
            ctx.fillText(String(i + 1), 130, ry + 40);

            drawCoverImage(ctx, imgMap[it.video_id] || null, 162, ry + 6, 68, 14, theme);

            ctx.textAlign = 'left';
            ctx.textBaseline = 'top';
            ctx.fillStyle = '#ffffff';
            ctx.font = '700 27px ' + FONT_STACK;
            ctx.fillText(fitEllipsis(ctx, it.title, 595), 252, ry + 10);

            ctx.fillStyle = 'rgba(255,255,255,0.66)';
            ctx.font = '500 21px ' + FONT_STACK;
            ctx.fillText(fitEllipsis(ctx, it.artist || 'YouTube Music', 595), 252, ry + 46);

            drawPill(ctx, it.plays + 'x', W - 146, ry + 22, 18, 36, 'rgba(255,255,255,0.12)', '#ffffff', '800 20px ' + FONT_STACK, true);
        }

        // Bottom 2 Boxes: Top Artist & Top DJ
        var twoY = 1258;
        var boxW = (W - 152 - 26) / 2;
        drawGlassBox(ctx, 76, twoY, boxW, 244, 30);
        drawGlassBox(ctx, 76 + boxW + 26, twoY, boxW, 244, 30);

        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillStyle = theme.accent2;
        ctx.font = '800 20px ' + FONT_STACK;
        ctx.fillText('ARTIS TERFAVORIT', 108, twoY + 26);
        if (artist1) {
            drawCoverImage(ctx, imgMap[artist1.sample_video_id] || null, 108, twoY + 72, 92, 46, theme);
            ctx.fillStyle = '#ffffff';
            ctx.font = '800 28px ' + FONT_STACK;
            var arLines = wrapTextLines(ctx, artist1.artist, boxW - 158, 2);
            for (var a = 0; a < arLines.length; a++) {
                ctx.fillText(arLines[a], 216, twoY + 74 + a * 34);
            }
            ctx.fillStyle = 'rgba(255,255,255,0.68)';
            ctx.font = '600 21px ' + FONT_STACK;
            ctx.fillText(artist1.plays + 'x diputar', 108, twoY + 186);
        } else {
            ctx.fillStyle = 'rgba(255,255,255,0.6)';
            ctx.font = '600 24px ' + FONT_STACK;
            ctx.fillText('Belum ada data', 108, twoY + 95);
        }

        var rx = 76 + boxW + 26;
        ctx.fillStyle = theme.accent2;
        ctx.font = '800 20px ' + FONT_STACK;
        ctx.fillText('TOP DJ SESI INI', rx + 32, twoY + 26);
        if (dj1) {
            ctx.fillStyle = '#ffffff';
            ctx.font = '800 32px ' + FONT_STACK;
            ctx.fillText(fitEllipsis(ctx, '👑 ' + dj1.label, boxW - 64), rx + 32, twoY + 78);
            ctx.fillStyle = 'rgba(255,255,255,0.72)';
            ctx.font = '600 22px ' + FONT_STACK;
            ctx.fillText(dj1.requests + ' request lagu', rx + 32, twoY + 130);
            ctx.fillStyle = 'rgba(255,255,255,0.6)';
            ctx.font = '500 20px ' + FONT_STACK;
            ctx.fillText(fitEllipsis(ctx, 'Favorit: ' + (dj1.top_song || '-'), boxW - 64), rx + 32, twoY + 186);
        } else {
            ctx.fillStyle = 'rgba(255,255,255,0.6)';
            ctx.font = '600 24px ' + FONT_STACK;
            ctx.fillText('Auto-Radio Session', rx + 32, twoY + 95);
        }

        // Bottom 4 Stat Strip
        var stY = 1530;
        drawGlassBox(ctx, 76, stY, W - 152, 184, 30);
        var cols = [
            { lbl: 'LAGU DIPUTAR', val: String(sum.total_plays || 0) },
            { lbl: 'DURASI', val: fmtDurationWords(sum.known_duration_sec) },
            { lbl: 'SKIP RATE', val: (sum.skip_rate || 0) + '%' },
            { lbl: 'JAM RAMAI', val: fmtHour(sum.peak_hour) }
        ];
        var colW = (W - 152) / 4;
        for (var c = 0; c < cols.length; c++) {
            var cx = 76 + colW * c + colW / 2;
            if (c > 0) {
                ctx.fillStyle = 'rgba(255,255,255,0.1)';
                ctx.fillRect(76 + colW * c, stY + 34, 1.5, 116);
            }
            ctx.textAlign = 'center';
            ctx.textBaseline = 'top';
            ctx.fillStyle = 'rgba(255,255,255,0.62)';
            ctx.font = '700 18px ' + FONT_STACK;
            ctx.fillText(cols[c].lbl, cx, stY + 40);

            ctx.fillStyle = '#ffffff';
            ctx.font = '900 38px ' + FONT_STACK;
            ctx.fillText(cols[c].val, cx, stY + 86);
        }
    }

    function renderTop1(ctx, recap, theme, imgMap) {
        var sum = recap.summary || {};
        var songs = recap.top_songs || [];
        var top1 = songs[0] || null;
        var artist1 = (recap.top_artists || [])[0] || null;
        var dj1 = (recap.top_requesters || [])[0] || null;
        var vibe = sum.vibe || {};

        drawPill(ctx, String(recap.selected_month_label || 'Recap').toUpperCase(), W / 2, 152, 28, 48, 'rgba(255,255,255,0.12)', theme.accent2, '800 22px ' + FONT_STACK, true);

        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.fillStyle = 'rgba(255,255,255,0.8)';
        ctx.font = '800 26px ' + FONT_STACK;
        ctx.fillText('LAGU #1 PALING SERING DIPUTAR', W / 2, 232);

        if (top1) {
            // Cover glow behind artwork
            var cg = ctx.createRadialGradient(W / 2, 600, 40, W / 2, 600, 420);
            cg.addColorStop(0, theme.glow1);
            cg.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = cg;
            ctx.fillRect(0, 220, W, 760);

            drawCoverImage(ctx, imgMap[top1.video_id] || null, (W - 560) / 2, 316, 560, 44, theme);

            ctx.textAlign = 'center';
            ctx.textBaseline = 'top';
            ctx.fillStyle = '#ffffff';
            ctx.font = '900 58px ' + FONT_STACK;
            var tLines = wrapTextLines(ctx, top1.title, W - 160, 2);
            for (var i = 0; i < tLines.length; i++) {
                ctx.fillText(tLines[i], W / 2, 938 + i * 70);
            }

            ctx.fillStyle = 'rgba(255,255,255,0.76)';
            ctx.font = '600 34px ' + FONT_STACK;
            ctx.fillText(fitEllipsis(ctx, top1.artist || 'YouTube Music', W - 160), W / 2, tLines.length > 1 ? 1094 : 1030);

            var badgeLabel = '🔥 Diputar ' + top1.plays + 'x' + (top1.total_duration_sec > 0 ? ' • ' + fmtDurationWords(top1.total_duration_sec) : '');
            drawPill(ctx, badgeLabel, W / 2, 1172, 34, 62, theme.accent, '#ffffff', '800 28px ' + FONT_STACK, true);
        }

        // Bottom summary card
        var by = 1320;
        drawGlassBox(ctx, 76, by, W - 152, 376, 34);
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillStyle = theme.accent2;
        ctx.font = '800 22px ' + FONT_STACK;
        ctx.fillText('VIBE RUANGAN • ' + String(vibe.badge || 'RECAP').toUpperCase(), 118, by + 36);

        ctx.fillStyle = '#ffffff';
        ctx.font = '800 40px ' + FONT_STACK;
        ctx.fillText(fitEllipsis(ctx, vibe.title || 'LAN Party DJ', W - 236), 118, by + 76);

        ctx.fillStyle = 'rgba(255,255,255,0.72)';
        ctx.font = '500 25px ' + FONT_STACK;
        var descLines = wrapTextLines(ctx, vibe.desc || '', W - 236, 2);
        for (var d = 0; d < descLines.length; d++) {
            ctx.fillText(descLines[d], 118, by + 132 + d * 34);
        }

        ctx.fillStyle = 'rgba(255,255,255,0.12)';
        ctx.fillRect(118, by + 230, W - 236, 1.5);

        ctx.fillStyle = 'rgba(255,255,255,0.65)';
        ctx.font = '600 22px ' + FONT_STACK;
        ctx.fillText('Artis Terfavorit', 118, by + 256);
        ctx.fillText('Top DJ', 560, by + 256);

        ctx.fillStyle = '#ffffff';
        ctx.font = '800 28px ' + FONT_STACK;
        ctx.fillText(fitEllipsis(ctx, artist1 ? (artist1.artist + ' (' + artist1.plays + 'x)') : '-', 400), 118, by + 294);
        ctx.fillText(fitEllipsis(ctx, dj1 ? ('👑 ' + dj1.label + ' (' + dj1.requests + ')') : 'Auto-Radio', 400), 560, by + 294);
    }

    function renderTop5(ctx, recap, theme, imgMap) {
        var sum = recap.summary || {};
        var top5 = (recap.top_songs || []).slice(0, 5);

        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillStyle = theme.accent2;
        ctx.font = '800 26px ' + FONT_STACK;
        ctx.fillText('YT MUSIC LAN RECAP • ' + String(recap.selected_month_label || '').toUpperCase(), 76, 146);

        ctx.fillStyle = '#ffffff';
        ctx.font = '900 68px ' + FONT_STACK;
        ctx.fillText('TOP 5 LAGU', 76, 192);

        for (var i = 0; i < top5.length; i++) {
            var it = top5[i];
            var cy = 304 + i * 244;
            drawGlassBox(ctx, 76, cy, W - 152, 216, 32, i === 0 ? 'rgba(255,255,255,0.1)' : 'rgba(255,255,255,0.065)', i === 0 ? theme.accent : 'rgba(255,255,255,0.14)');

            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillStyle = i === 0 ? theme.accent2 : 'rgba(255,255,255,0.65)';
            ctx.font = '900 44px ' + FONT_STACK;
            ctx.fillText('#' + (i + 1), 132, cy + 108);

            drawCoverImage(ctx, imgMap[it.video_id] || null, 186, cy + 32, 152, 22, theme);

            ctx.textAlign = 'left';
            ctx.textBaseline = 'top';
            ctx.fillStyle = '#ffffff';
            ctx.font = '800 33px ' + FONT_STACK;
            var lines = wrapTextLines(ctx, it.title, 495, 2);
            for (var k = 0; k < lines.length; k++) {
                ctx.fillText(lines[k], 366, cy + (lines.length > 1 ? 38 : 54) + k * 40);
            }

            ctx.fillStyle = 'rgba(255,255,255,0.7)';
            ctx.font = '600 24px ' + FONT_STACK;
            ctx.fillText(fitEllipsis(ctx, it.artist || 'YouTube Music', 495), 366, cy + (lines.length > 1 ? 132 : 108));

            drawPill(ctx, it.plays + 'x', W - 150, cy + 84, 24, 48, i === 0 ? theme.accent : 'rgba(255,255,255,0.14)', '#ffffff', '800 24px ' + FONT_STACK, true);
        }

        drawGlassBox(ctx, 76, 1546, W - 152, 160, 30);
        var items = [
            { l: 'TOTAL DIPUTAR', v: (sum.total_plays || 0) + ' lagu' },
            { l: 'LAGU UNIK', v: (sum.unique_songs || 0) + ' judul' },
            { l: 'JAM PUNCAK', v: fmtHour(sum.peak_hour) }
        ];
        var cw = (W - 152) / 3;
        for (var j = 0; j < items.length; j++) {
            var cx = 76 + cw * j + cw / 2;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'top';
            ctx.fillStyle = 'rgba(255,255,255,0.62)';
            ctx.font = '700 19px ' + FONT_STACK;
            ctx.fillText(items[j].l, cx, 1580);
            ctx.fillStyle = '#ffffff';
            ctx.font = '800 34px ' + FONT_STACK;
            ctx.fillText(items[j].v, cx, 1622);
        }
    }

    function renderVibe(ctx, recap, theme) {
        var sum = recap.summary || {};
        var vibe = sum.vibe || {};
        var djs = (recap.top_requesters || []).slice(0, 3);
        var hours = recap.hourly_counts || [];

        drawPill(ctx, 'ROOM VIBE • ' + String(recap.selected_month_label || '').toUpperCase(), 76, 146, 24, 48, 'rgba(255,255,255,0.12)', theme.accent2, '800 22px ' + FONT_STACK, false);

        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillStyle = '#ffffff';
        ctx.font = '900 58px ' + FONT_STACK;
        var vLines = wrapTextLines(ctx, vibe.title || 'LAN Party DJ', W - 152, 2);
        for (var i = 0; i < vLines.length; i++) {
            ctx.fillText(vLines[i], 76, 218 + i * 68);
        }

        ctx.fillStyle = 'rgba(255,255,255,0.78)';
        ctx.font = '500 27px ' + FONT_STACK;
        var dLines = wrapTextLines(ctx, vibe.desc || '', W - 152, 2);
        var descY = vLines.length > 1 ? 364 : 300;
        for (var d = 0; d < dLines.length; d++) {
            ctx.fillText(dLines[d], 76, descY + d * 36);
        }

        // 2x2 Stat Tiles
        var tiles = [
            { lbl: 'LAGU DIPUTAR', val: String(sum.total_plays || 0), sub: (sum.unique_songs || 0) + ' lagu unik' },
            { lbl: 'TOTAL DURASI', val: fmtDurationWords(sum.known_duration_sec), sub: (sum.active_days || 0) + ' hari aktif' },
            { lbl: 'ARTIS UNIK', val: String(sum.unique_artists || 0), sub: (sum.request_plays || 0) + ' req • ' + (sum.autoradio_plays || 0) + ' radio' },
            { lbl: 'SKIP RATE', val: (sum.skip_rate || 0) + '%', sub: (sum.total_skips || 0) + ' kali di-skip' }
        ];
        var tw = (W - 152 - 26) / 2;
        var th = 196;
        for (var t = 0; t < tiles.length; t++) {
            var col = t % 2;
            var row = Math.floor(t / 2);
            var tx = 76 + col * (tw + 26);
            var ty = 480 + row * (th + 24);
            drawGlassBox(ctx, tx, ty, tw, th, 28);
            ctx.textAlign = 'left';
            ctx.textBaseline = 'top';
            ctx.fillStyle = theme.accent2;
            ctx.font = '800 20px ' + FONT_STACK;
            ctx.fillText(tiles[t].lbl, tx + 30, ty + 28);

            ctx.fillStyle = '#ffffff';
            ctx.font = '900 50px ' + FONT_STACK;
            ctx.fillText(tiles[t].val, tx + 30, ty + 68);

            ctx.fillStyle = 'rgba(255,255,255,0.65)';
            ctx.font = '600 21px ' + FONT_STACK;
            ctx.fillText(tiles[t].sub, tx + 30, ty + 140);
        }

        // Top 3 DJs
        var djY = 932;
        drawGlassBox(ctx, 76, djY, W - 152, 412, 32);
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillStyle = theme.accent2;
        ctx.font = '800 22px ' + FONT_STACK;
        ctx.fillText('👑 DJ PALING RAJIN REQUEST', 112, djY + 30);

        if (djs.length === 0) {
            ctx.fillStyle = 'rgba(255,255,255,0.68)';
            ctx.font = '600 26px ' + FONT_STACK;
            ctx.fillText('Sesi didominasi oleh Auto-Radio YT Music', 112, djY + 110);
        } else {
            for (var q = 0; q < djs.length; q++) {
                var dj = djs[q];
                var ry = djY + 86 + q * 102;
                if (q > 0) {
                    ctx.fillStyle = 'rgba(255,255,255,0.08)';
                    ctx.fillRect(112, ry - 10, W - 224, 1.5);
                }
                ctx.fillStyle = '#ffffff';
                ctx.font = '800 30px ' + FONT_STACK;
                ctx.fillText((q === 0 ? '👑 ' : '#' + (q + 1) + '  ') + fitEllipsis(ctx, dj.label, 520), 112, ry + 8);

                ctx.fillStyle = 'rgba(255,255,255,0.66)';
                ctx.font = '500 22px ' + FONT_STACK;
                ctx.fillText(fitEllipsis(ctx, 'Favorit: ' + (dj.top_song || '-'), 560), 112, ry + 50);

                drawPill(ctx, dj.requests + ' req', W - 166, ry + 20, 22, 44, q === 0 ? theme.accent : 'rgba(255,255,255,0.13)', '#ffffff', '800 22px ' + FONT_STACK, true);
            }
        }

        // 24-Hour Activity Sparkline Card
        var chY = 1372;
        drawGlassBox(ctx, 76, chY, W - 152, 344, 32);
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillStyle = theme.accent2;
        ctx.font = '800 22px ' + FONT_STACK;
        ctx.fillText('JAM PALING RAMAI', 112, chY + 28);

        ctx.textAlign = 'right';
        ctx.fillStyle = '#ffffff';
        ctx.font = '700 24px ' + FONT_STACK;
        var peakText = sum.peak_hour !== null && sum.peak_hour !== undefined
            ? ('Puncak ' + fmtHour(sum.peak_hour) + ' (' + sum.peak_hour_count + ' lagu)')
            : '';
        ctx.fillText(peakText, W - 112, chY + 28);

        var maxH = Math.max.apply(null, [1].concat(hours));
        var chartX = 112;
        var chartW = W - 224;
        var barGap = 8;
        var barW = (chartW - barGap * 23) / 24;
        var baseLineY = chY + 266;
        var maxBarH = 166;

        for (var h = 0; h < 24; h++) {
            var val = hours[h] || 0;
            var bh = val > 0 ? Math.max(12, Math.round((val / maxH) * maxBarH)) : 6;
            var bx = chartX + h * (barW + barGap);
            var by = baseLineY - bh;
            var isPeak = sum.peak_hour === h && val > 0;
            ctx.fillStyle = isPeak ? theme.accent : 'rgba(255, 255, 255, 0.28)';
            roundRectPath(ctx, bx, by, barW, bh, 6);
            ctx.fill();

            if (h % 3 === 0) {
                ctx.textAlign = 'center';
                ctx.textBaseline = 'top';
                ctx.fillStyle = 'rgba(255,255,255,0.6)';
                ctx.font = '600 18px ' + FONT_STACK;
                ctx.fillText((h < 10 ? '0' : '') + h, bx + barW / 2, baseLineY + 12);
            }
        }
    }

    async function renderStoryPng(recap, templateId, themeId) {
        var theme = THEMES[themeId] || THEMES.rose;
        var songs = (recap.top_songs || []).slice(0, 5);
        var artist1 = (recap.top_artists || [])[0] || null;

        // Collect unique image fetches needed for the chosen template
        var fetches = {};
        if (templateId === 'top1' && songs[0]) {
            fetches[songs[0].video_id] = loadProxyImage(songs[0].video_id, true);
        } else if (templateId === 'ringkas') {
            for (var i = 0; i < songs.length; i++) {
                fetches[songs[i].video_id] = loadProxyImage(songs[i].video_id, i === 0);
            }
            if (artist1 && artist1.sample_video_id && !fetches[artist1.sample_video_id]) {
                fetches[artist1.sample_video_id] = loadProxyImage(artist1.sample_video_id, false);
            }
        } else if (templateId === 'top5') {
            for (var j = 0; j < songs.length; j++) {
                fetches[songs[j].video_id] = loadProxyImage(songs[j].video_id, false);
            }
        }

        var keys = Object.keys(fetches);
        var imgs = await Promise.all(keys.map(function (k) { return fetches[k]; }));
        var imgMap = {};
        for (var m = 0; m < keys.length; m++) {
            imgMap[keys[m]] = imgs[m];
        }

        var canvas = document.createElement('canvas');
        canvas.width = W;
        canvas.height = H;
        var ctx = canvas.getContext('2d');

        drawBackdrop(ctx, theme);
        if (templateId === 'top1') {
            renderTop1(ctx, recap, theme, imgMap);
        } else if (templateId === 'top5') {
            renderTop5(ctx, recap, theme, imgMap);
        } else if (templateId === 'vibe') {
            renderVibe(ctx, recap, theme);
        } else {
            renderRingkas(ctx, recap, theme, imgMap);
        }
        drawFooter(ctx, theme, recap.selected_month_label || 'Recap');

        return new Promise(function (resolve, reject) {
            if (canvas.toBlob) {
                canvas.toBlob(function (blob) {
                    if (blob) resolve(blob);
                    else reject(new Error('Gagal membuat gambar PNG'));
                }, 'image/png');
            } else {
                try {
                    var dataUrl = canvas.toDataURL('image/png');
                    var bin = atob(dataUrl.split(',')[1]);
                    var arr = new Uint8Array(bin.length);
                    for (var n = 0; n < bin.length; n++) arr[n] = bin.charCodeAt(n);
                    resolve(new Blob([arr], { type: 'image/png' }));
                } catch (err) {
                    reject(err);
                }
            }
        });
    }

    var exportModalSingleton = null;

    function ensureExportModal() {
        if (exportModalSingleton) return exportModalSingleton;

        var modal = document.createElement('div');
        modal.className = 'modal-backdrop ig-export-backdrop';
        modal.innerHTML =
            '<div class="modal-card ig-export-card" role="dialog" aria-modal="true" aria-label="Buat Story Instagram">' +
                '<div class="card-title">' +
                    '<span>📲 Versi Upload Story IG (9:16)</span>' +
                    '<button class="btn btn-sm ig-close-btn" type="button">Tutup</button>' +
                '</div>' +
                '<div class="ig-controls">' +
                    '<div class="ig-chips-row ig-tpl-chips"></div>' +
                    '<div class="ig-chips-row ig-theme-chips"></div>' +
                '</div>' +
                '<div class="ig-preview-stage">' +
                    '<div class="ig-preview-loading">Menyiapkan gambar 1080×1920...</div>' +
                    '<img class="ig-preview-img" alt="Preview Story IG Recap" style="display:none;">' +
                '</div>' +
                '<div class="ig-actions">' +
                    '<button class="btn btn-primary ig-download-btn" type="button" disabled>⬇ Download PNG (1080×1920)</button>' +
                    '<button class="btn btn-blue ig-share-btn" type="button" style="display:none;">📤 Share ke IG / App</button>' +
                '</div>' +
                '<p class="ig-tip">Tips di HP: Klik <strong>Download PNG</strong>, atau tekan &amp; tahan gambar pratinjau di atas lalu pilih <strong>Simpan ke Foto</strong> untuk langsung di-upload ke Instagram Story.</p>' +
            '</div>';
        document.body.appendChild(modal);

        var tplChipsEl = modal.querySelector('.ig-tpl-chips');
        var themeChipsEl = modal.querySelector('.ig-theme-chips');
        var loadingEl = modal.querySelector('.ig-preview-loading');
        var imgEl = modal.querySelector('.ig-preview-img');
        var dlBtn = modal.querySelector('.ig-download-btn');
        var shareBtn = modal.querySelector('.ig-share-btn');
        var closeBtn = modal.querySelector('.ig-close-btn');

        var st = {
            recap: null,
            template: 'ringkas',
            theme: 'rose',
            blob: null,
            objectUrl: '',
            renderSeq: 0
        };

        function revokeOldUrl() {
            if (st.objectUrl) {
                URL.revokeObjectURL(st.objectUrl);
                st.objectUrl = '';
            }
        }

        function buildFileName() {
            var m = (st.recap && st.recap.selected_month) ? st.recap.selected_month : 'recap';
            return 'ytmusic-story-' + m + '-' + st.template + '.png';
        }

        function canShareFile(blob) {
            if (!blob || !navigator.share || !navigator.canShare || typeof File !== 'function') {
                return false;
            }
            try {
                var f = new File([blob], buildFileName(), { type: 'image/png' });
                return navigator.canShare({ files: [f] });
            } catch (_) {
                return false;
            }
        }

        function renderChips() {
            tplChipsEl.innerHTML = TEMPLATES.map(function (t) {
                return '<button class="chip' + (t.id === st.template ? ' active' : '') + '" type="button" data-tpl="' + esc(t.id) + '">' + esc(t.label) + '</button>';
            }).join('');
            themeChipsEl.innerHTML = Object.keys(THEMES).map(function (k) {
                var th = THEMES[k];
                return '<button class="chip ig-theme-chip' + (k === st.theme ? ' active' : '') + '" type="button" data-theme="' + esc(k) + '">' +
                    '<span class="ig-theme-dot" style="background:' + esc(th.dot) + ';"></span>' + esc(th.label) +
                '</button>';
            }).join('');
        }

        async function rebuildPreview() {
            if (!st.recap) return;
            var mySeq = ++st.renderSeq;
            dlBtn.disabled = true;
            shareBtn.style.display = 'none';
            loadingEl.style.display = '';
            loadingEl.textContent = 'Membuat kartu 1080×1920...';

            try {
                var blob = await renderStoryPng(st.recap, st.template, st.theme);
                if (mySeq !== st.renderSeq) return;
                revokeOldUrl();
                st.blob = blob;
                st.objectUrl = URL.createObjectURL(blob);
                imgEl.src = st.objectUrl;
                imgEl.style.display = '';
                loadingEl.style.display = 'none';
                dlBtn.disabled = false;
                shareBtn.style.display = canShareFile(blob) ? '' : 'none';
            } catch (err) {
                if (mySeq !== st.renderSeq) return;
                loadingEl.textContent = 'Gagal merender gambar: ' + err.message;
                loadingEl.style.display = '';
            }
        }

        function close() {
            modal.classList.remove('open');
        }

        tplChipsEl.addEventListener('click', function (e) {
            var btn = e.target.closest('[data-tpl]');
            if (!btn) return;
            st.template = btn.dataset.tpl;
            renderChips();
            rebuildPreview();
        });

        themeChipsEl.addEventListener('click', function (e) {
            var btn = e.target.closest('[data-theme]');
            if (!btn) return;
            st.theme = btn.dataset.theme;
            renderChips();
            rebuildPreview();
        });

        dlBtn.addEventListener('click', function () {
            if (!st.objectUrl) return;
            var a = document.createElement('a');
            a.href = st.objectUrl;
            a.download = buildFileName();
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
        });

        shareBtn.addEventListener('click', async function () {
            if (!st.blob || !navigator.share) return;
            try {
                var file = new File([st.blob], buildFileName(), { type: 'image/png' });
                await navigator.share({
                    title: 'Remote YT Music Recap',
                    text: 'Recap ' + (st.recap ? st.recap.selected_month_label : '') + ' bareng teman!',
                    files: [file]
                });
            } catch (err) {
                if (err && err.name !== 'AbortError') {
                    dlBtn.click();
                }
            }
        });

        closeBtn.addEventListener('click', close);
        modal.addEventListener('click', function (e) {
            if (e.target === modal) close();
        });
        document.addEventListener('keydown', function (e) {
            if (e.key === 'Escape' && modal.classList.contains('open')) {
                close();
            }
        });

        exportModalSingleton = {
            open: function (recap, initialTemplate) {
                st.recap = recap;
                if (initialTemplate && TEMPLATES.some(function (t) { return t.id === initialTemplate; })) {
                    st.template = initialTemplate;
                }
                renderChips();
                modal.classList.add('open');
                rebuildPreview();
            },
            close: close,
            isOpen: function () {
                return modal.classList.contains('open');
            }
        };
        return exportModalSingleton;
    }

    window.openRecapIgExport = function (recap, initialTemplate) {
        ensureExportModal().open(recap, initialTemplate);
    };

    window.isRecapIgExportOpen = function () {
        return exportModalSingleton ? exportModalSingleton.isOpen() : false;
    };
})();
