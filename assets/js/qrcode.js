/* Minimal zero-dependency QR Code SVG generator (ISO/IEC 18004 Byte Mode, Versions 1..8, EC Level M) */
(function (global) {
    'use strict';

    var EXP = new Array(256);
    var LOG = new Array(256);
    (function initGalois() {
        var x = 1;
        for (var i = 0; i < 255; i++) {
            EXP[i] = x;
            LOG[x] = i;
            x <<= 1;
            if (x & 0x100) x ^= 0x11d;
        }
        for (var j = 255; j < 512; j++) {
            EXP[j] = EXP[j - 255];
        }
    })();

    function gfMul(a, b) {
        if (a === 0 || b === 0) return 0;
        return EXP[(LOG[a] + LOG[b]) % 255];
    }

    function rsGenerator(ecCount) {
        var poly = [1];
        for (var i = 0; i < ecCount; i++) {
            var next = new Array(poly.length + 1).fill(0);
            var factor = EXP[i];
            for (var j = 0; j < poly.length; j++) {
                next[j] ^= poly[j];
                next[j + 1] ^= gfMul(poly[j], factor);
            }
            poly = next;
        }
        return poly;
    }

    function rsCompute(data, ecCount) {
        var gen = rsGenerator(ecCount);
        var buf = data.slice();
        for (var k = 0; k < ecCount; k++) buf.push(0);
        for (var i = 0; i < data.length; i++) {
            var coef = buf[i];
            if (coef !== 0) {
                for (var j = 0; j < gen.length; j++) {
                    buf[i + j] ^= gfMul(gen[j], coef);
                }
            }
        }
        return buf.slice(data.length);
    }

    // Version specs for EC Level M: [totalCodewords, ecPerBlock, [block1Count, block1Data], [block2Count, block2Data], alignCoords]
    var VERSIONS_M = {
        1: [26, 10, [1, 16], null, []],
        2: [44, 16, [1, 28], null, [6, 18]],
        3: [70, 26, [1, 44], null, [6, 22]],
        4: [100, 18, [2, 32], null, [6, 26]],
        5: [134, 24, [2, 43], null, [6, 30]],
        6: [172, 16, [4, 27], null, [6, 34]],
        7: [196, 18, [4, 31], null, [6, 22, 38]],
        8: [242, 22, [2, 38], [2, 39], [6, 24, 42]]
    };

    function encodeUtf8(str) {
        var bytes = [];
        for (var i = 0; i < str.length; i++) {
            var c = str.charCodeAt(i);
            if (c < 0x80) bytes.push(c);
            else if (c < 0x800) bytes.push(0xc0 | (c >> 6), 0x80 | (c & 0x3f));
            else bytes.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
        }
        return bytes;
    }

    function pickVersion(byteLen) {
        for (var v = 1; v <= 8; v++) {
            var spec = VERSIONS_M[v];
            var cap = spec[2][0] * spec[2][1] + (spec[3] ? spec[3][0] * spec[3][1] : 0);
            var bitCap = cap * 8;
            var headerBits = 4 + 8; // byte mode indicator + 8-bit length (versions 1..9)
            if (headerBits + byteLen * 8 <= bitCap) {
                return v;
            }
        }
        return 8;
    }

    function buildCodewords(bytes, version) {
        var spec = VERSIONS_M[version];
        var dataCap = spec[2][0] * spec[2][1] + (spec[3] ? spec[3][0] * spec[3][1] : 0);
        var bits = [];
        function pushBits(val, len) {
            for (var i = len - 1; i >= 0; i--) bits.push((val >> i) & 1);
        }

        pushBits(0x4, 4); // Byte mode
        pushBits(bytes.length, 8);
        for (var i = 0; i < bytes.length; i++) pushBits(bytes[i], 8);

        var maxBits = dataCap * 8;
        var termLen = Math.min(4, maxBits - bits.length);
        pushBits(0, termLen);
        while (bits.length % 8 !== 0) bits.push(0);

        var dataBytes = [];
        for (var j = 0; j < bits.length; j += 8) {
            var b = 0;
            for (var k = 0; k < 8; k++) b = (b << 1) | bits[j + k];
            dataBytes.push(b);
        }

        var pad = [0xec, 0x11];
        var p = 0;
        while (dataBytes.length < dataCap) {
            dataBytes.push(pad[p % 2]);
            p++;
        }

        var ecPerBlock = spec[1];
        var blocks = [];
        var ecs = [];
        var offset = 0;
        var groups = spec[3] ? [spec[2], spec[3]] : [spec[2]];
        for (var g = 0; g < groups.length; g++) {
            for (var cnt = 0; cnt < groups[g][0]; cnt++) {
                var slice = dataBytes.slice(offset, offset + groups[g][1]);
                offset += groups[g][1];
                blocks.push(slice);
                ecs.push(rsCompute(slice, ecPerBlock));
            }
        }

        var out = [];
        var maxDataLen = Math.max.apply(null, blocks.map(function (bl) { return bl.length; }));
        for (var d = 0; d < maxDataLen; d++) {
            for (var bi = 0; bi < blocks.length; bi++) {
                if (d < blocks[bi].length) out.push(blocks[bi][d]);
            }
        }
        for (var e = 0; e < ecPerBlock; e++) {
            for (var ei = 0; ei < ecs.length; ei++) {
                out.push(ecs[ei][e]);
            }
        }
        return out;
    }

    function createMatrix(version, codewords) {
        var size = version * 4 + 17;
        var grid = [];
        var reserved = [];
        for (var r = 0; r < size; r++) {
            grid.push(new Array(size).fill(0));
            reserved.push(new Array(size).fill(false));
        }

        function setMod(row, col, dark, isRes) {
            if (row < 0 || col < 0 || row >= size || col >= size) return;
            grid[row][col] = dark ? 1 : 0;
            if (isRes) reserved[row][col] = true;
        }

        function placeFinder(top, left) {
            for (var dr = -1; dr <= 7; dr++) {
                for (var dc = -1; dc <= 7; dc++) {
                    var rr = top + dr, cc = left + dc;
                    if (rr < 0 || cc < 0 || rr >= size || cc >= size) continue;
                    var inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
                    var border = dr === 0 || dr === 6 || dc === 0 || dc === 6;
                    var inner = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
                    setMod(rr, cc, inOuter && (border || inner), true);
                }
            }
        }

        placeFinder(0, 0);
        placeFinder(0, size - 7);
        placeFinder(size - 7, 0);

        // Alignment patterns
        var align = VERSIONS_M[version][4];
        for (var ai = 0; ai < align.length; ai++) {
            for (var aj = 0; aj < align.length; aj++) {
                var ar = align[ai], ac = align[aj];
                if (reserved[ar][ac]) continue;
                for (var dr = -2; dr <= 2; dr++) {
                    for (var dc = -2; dc <= 2; dc++) {
                        var dark = Math.max(Math.abs(dr), Math.abs(dc)) !== 1;
                        setMod(ar + dr, ac + dc, dark, true);
                    }
                }
            }
        }

        // Timing patterns
        for (var t = 8; t < size - 8; t++) {
            if (!reserved[6][t]) setMod(6, t, t % 2 === 0, true);
            if (!reserved[t][6]) setMod(t, 6, t % 2 === 0, true);
        }

        // Dark module
        setMod(size - 8, 8, true, true);

        // Reserve format info cells
        for (var f = 0; f < 9; f++) {
            if (f !== 6) {
                reserved[8][f] = true;
                reserved[f][8] = true;
            }
        }
        for (var f2 = 0; f2 < 8; f2++) {
            reserved[8][size - 1 - f2] = true;
            reserved[size - 1 - f2][8] = true;
        }

        // Place data bits
        var allBits = [];
        for (var cw = 0; cw < codewords.length; cw++) {
            for (var b = 7; b >= 0; b--) allBits.push((codewords[cw] >> b) & 1);
        }

        var bitIdx = 0;
        var up = true;
        for (var col = size - 1; col > 0; col -= 2) {
            if (col === 6) col--;
            for (var step = 0; step < size; step++) {
                var r2 = up ? size - 1 - step : step;
                for (var dx = 0; dx < 2; dx++) {
                    var c2 = col - dx;
                    if (!reserved[r2][c2]) {
                        var bit = bitIdx < allBits.length ? allBits[bitIdx++] : 0;
                        grid[r2][c2] = bit;
                    }
                }
            }
            up = !up;
        }

        // Format info BCH for EC Level M (00) + mask 0..7
        var FORMAT_BITS_M = [
            0x5412, 0x5125, 0x5e7c, 0x5b4b,
            0x45f9, 0x40ce, 0x4f97, 0x4aa0
        ];

        function applyMaskAndFormat(maskId) {
            var mGrid = grid.map(function (row) { return row.slice(); });
            for (var r = 0; r < size; r++) {
                for (var c = 0; c < size; c++) {
                    if (reserved[r][c]) continue;
                    var inv = false;
                    switch (maskId) {
                        case 0: inv = (r + c) % 2 === 0; break;
                        case 1: inv = r % 2 === 0; break;
                        case 2: inv = c % 3 === 0; break;
                        case 3: inv = (r + c) % 3 === 0; break;
                        case 4: inv = (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0; break;
                        case 5: inv = ((r * c) % 2) + ((r * c) % 3) === 0; break;
                        case 6: inv = (((r * c) % 2) + ((r * c) % 3)) % 2 === 0; break;
                        case 7: inv = (((r + c) % 2) + ((r * c) % 3)) % 2 === 0; break;
                    }
                    if (inv) mGrid[r][c] ^= 1;
                }
            }

            var fmt = FORMAT_BITS_M[maskId];
            for (var x = 0; x < 15; x++) {
                var val = (fmt >> x) & 1;
                // vertical around top-left and bottom-left finders
                if (x < 6) mGrid[x][8] = val;
                else if (x < 8) mGrid[x + 1][8] = val;
                else mGrid[size - 15 + x][8] = val;
                // horizontal around top-right and top-left finders
                if (x < 8) mGrid[8][size - 1 - x] = val;
                else if (x < 9) mGrid[8][15 - x] = val;
                else mGrid[8][14 - x] = val;
            }

            return mGrid;
        }

        function penaltyScore(m) {
            var pen = 0;
            for (var r = 0; r < size; r++) {
                var run = 1;
                for (var c = 1; c < size; c++) {
                    if (m[r][c] === m[r][c - 1]) {
                        run++;
                        if (run === 5) pen += 3;
                        else if (run > 5) pen += 1;
                    } else run = 1;
                }
            }
            for (var c2 = 0; c2 < size; c2++) {
                var run2 = 1;
                for (var r2 = 1; r2 < size; r2++) {
                    if (m[r2][c2] === m[r2 - 1][c2]) {
                        run2++;
                        if (run2 === 5) pen += 3;
                        else if (run2 > 5) pen += 1;
                    } else run2 = 1;
                }
            }
            return pen;
        }

        var bestGrid = null;
        var bestScore = Infinity;
        for (var mask = 0; mask < 8; mask++) {
            var cand = applyMaskAndFormat(mask);
            var sc = penaltyScore(cand);
            if (sc < bestScore) {
                bestScore = sc;
                bestGrid = cand;
            }
        }
        return bestGrid;
    }

    global.renderQrSvg = function (text, pxSize) {
        pxSize = pxSize || 148;
        var bytes = encodeUtf8(String(text || ''));
        var version = pickVersion(bytes.length);
        var cw = buildCodewords(bytes, version);
        var matrix = createMatrix(version, cw);
        var n = matrix.length;
        var quiet = 2;
        var total = n + quiet * 2;
        var rects = [];
        for (var r = 0; r < n; r++) {
            for (var c = 0; c < n; c++) {
                if (matrix[r][c]) {
                    rects.push('<rect x="' + (c + quiet) + '" y="' + (r + quiet) + '" width="1" height="1"/>');
                }
            }
        }
        return '<svg xmlns="http://www.w3.org/2000/svg" width="' + pxSize + '" height="' + pxSize + '" viewBox="0 0 ' + total + ' ' + total + '" shape-rendering="crispEdges"><rect width="' + total + '" height="' + total + '" fill="#fff"/><g fill="#111">' + rects.join('') + '</g></svg>';
    };
})(window);
