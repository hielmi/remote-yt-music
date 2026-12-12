(function () {
    'use strict';

    function updateRanks(container) {
        var rows = container.querySelectorAll('.track-row[data-draggable="1"]');
        for (var i = 0; i < rows.length; i++) {
            var rankEl = rows[i].querySelector('.queue-rank');
            if (rankEl) {
                rankEl.textContent = String(i + 1);
            }
        }
    }

    function arraysEqual(a, b) {
        if (a.length !== b.length) return false;
        for (var i = 0; i < a.length; i++) {
            if (a[i] !== b[i]) return false;
        }
        return true;
    }

    /**
     * Enables pointer/touch drag-and-drop and ArrowUp/ArrowDown reordering
     * on `.track-row[data-draggable="1"]` children via `.drag-handle`.
     */
    window.attachQueueDragReorder = function attachQueueDragReorder(container, options) {
        if (!container) {
            return { isDragging: function () { return false; } };
        }
        options = options || {};
        var activeDrag = null;

        function getDraggableRows() {
            return Array.prototype.slice.call(container.querySelectorAll('.track-row[data-draggable="1"]'));
        }

        function stopAutoScroll() {
            if (activeDrag && activeDrag.scrollRaf) {
                cancelAnimationFrame(activeDrag.scrollRaf);
                activeDrag.scrollRaf = 0;
            }
        }

        function tickAutoScroll() {
            if (!activeDrag) return;
            var y = activeDrag.lastClientY;
            var topThreshold = 84;
            var bottomThreshold = window.innerHeight - 72;
            var dy = 0;
            if (y < topThreshold) {
                dy = -Math.max(4, Math.round((topThreshold - y) * 0.22));
            } else if (y > bottomThreshold) {
                dy = Math.max(4, Math.round((y - bottomThreshold) * 0.22));
            }
            if (dy !== 0) {
                var prevY = window.scrollY;
                window.scrollBy(0, dy);
                if (window.scrollY !== prevY) {
                    repositionPlaceholder(y);
                }
            }
            activeDrag.scrollRaf = requestAnimationFrame(tickAutoScroll);
        }

        function repositionPlaceholder(clientY) {
            if (!activeDrag) return;
            var ghostTop = clientY - activeDrag.offsetY;
            activeDrag.ghost.style.top = ghostTop + 'px';

            var ghostCenterY = ghostTop + (activeDrag.rowHeight / 2);
            var others = getDraggableRows().filter(function (el) {
                return el !== activeDrag.row;
            });
            if (others.length === 0) return;

            var insertedBefore = null;
            for (var i = 0; i < others.length; i++) {
                var box = others[i].getBoundingClientRect();
                var mid = box.top + (box.height / 2);
                if (ghostCenterY < mid) {
                    insertedBefore = others[i];
                    break;
                }
            }

            if (insertedBefore) {
                if (activeDrag.row.nextElementSibling !== insertedBefore) {
                    container.insertBefore(activeDrag.row, insertedBefore);
                    updateRanks(container);
                }
            } else {
                var lastOther = others[others.length - 1];
                if (lastOther && lastOther.nextSibling !== activeDrag.row) {
                    container.insertBefore(activeDrag.row, lastOther.nextSibling);
                    updateRanks(container);
                }
            }
        }

        function cleanupDrag(cancelled) {
            if (!activeDrag) return;
            var drag = activeDrag;
            activeDrag = null;

            stopAutoScroll();
            window.removeEventListener('pointermove', onPointerMove);
            window.removeEventListener('pointerup', onPointerUp);
            window.removeEventListener('pointercancel', onPointerCancel);

            try {
                if (drag.handle && drag.handle.hasPointerCapture && drag.handle.hasPointerCapture(drag.pointerId)) {
                    drag.handle.releasePointerCapture(drag.pointerId);
                }
            } catch (_) {}

            if (drag.ghost && drag.ghost.parentNode) {
                drag.ghost.parentNode.removeChild(drag.ghost);
            }
            drag.row.classList.remove('is-drag-placeholder');
            document.body.classList.remove('rytm-dragging');

            if (cancelled) {
                // Restore original DOM order before aborting.
                var anchor = drag.afterLastNode;
                if (anchor && anchor.parentNode !== container) {
                    anchor = null;
                }
                for (var i = 0; i < drag.initialNodes.length; i++) {
                    container.insertBefore(drag.initialNodes[i], anchor);
                }
                updateRanks(container);
                if (typeof options.onDragEnd === 'function') {
                    options.onDragEnd(false);
                }
                return;
            }

            updateRanks(container);
            var newIds = getDraggableRows().map(function (el) {
                return Number(el.dataset.id);
            });
            var changed = !arraysEqual(drag.initialIds, newIds);
            if (typeof options.onDragEnd === 'function') {
                options.onDragEnd(changed);
            }
            if (changed && typeof options.onReorder === 'function') {
                var movedId = Number(drag.row.dataset.id);
                var newPos = newIds.indexOf(movedId) + 1;
                options.onReorder(newIds, movedId, newPos);
            }
        }

        function onPointerMove(e) {
            if (!activeDrag || e.pointerId !== activeDrag.pointerId) return;
            activeDrag.lastClientY = e.clientY;
            repositionPlaceholder(e.clientY);
        }

        function onPointerUp(e) {
            if (!activeDrag || e.pointerId !== activeDrag.pointerId) return;
            cleanupDrag(false);
        }

        function onPointerCancel(e) {
            if (!activeDrag || e.pointerId !== activeDrag.pointerId) return;
            cleanupDrag(true);
        }

        container.addEventListener('pointerdown', function (e) {
            if (activeDrag) return;
            if (e.pointerType === 'mouse' && e.button !== 0) return;

            var handle = e.target.closest('.drag-handle');
            if (!handle || !container.contains(handle)) return;

            var row = handle.closest('.track-row[data-draggable="1"]');
            if (!row || !container.contains(row)) return;

            var rows = getDraggableRows();
            if (rows.length < 2) return;

            e.preventDefault();

            var rect = row.getBoundingClientRect();
            var ghost = row.cloneNode(true);
            ghost.removeAttribute('data-draggable');
            ghost.removeAttribute('data-id');
            ghost.classList.add('is-drag-ghost');
            ghost.style.left = rect.left + 'px';
            ghost.style.top = rect.top + 'px';
            ghost.style.width = rect.width + 'px';
            Array.prototype.forEach.call(ghost.querySelectorAll('img'), function (img) {
                img.removeAttribute('loading');
            });
            document.body.appendChild(ghost);

            row.classList.add('is-drag-placeholder');
            document.body.classList.add('rytm-dragging');

            var lastRow = rows[rows.length - 1];
            activeDrag = {
                pointerId: e.pointerId,
                handle: handle,
                row: row,
                ghost: ghost,
                offsetY: e.clientY - rect.top,
                rowHeight: rect.height,
                lastClientY: e.clientY,
                scrollRaf: 0,
                initialNodes: rows,
                afterLastNode: lastRow ? lastRow.nextSibling : null,
                initialIds: rows.map(function (el) { return Number(el.dataset.id); })
            };

            try {
                if (handle.setPointerCapture) {
                    handle.setPointerCapture(e.pointerId);
                }
            } catch (_) {}

            if (typeof options.onDragStart === 'function') {
                options.onDragStart();
            }

            window.addEventListener('pointermove', onPointerMove);
            window.addEventListener('pointerup', onPointerUp);
            window.addEventListener('pointercancel', onPointerCancel);
            activeDrag.scrollRaf = requestAnimationFrame(tickAutoScroll);
        });

        // Prevent Safari/mobile browsers from hijacking touch scroll when grabbing the drag handle.
        container.addEventListener('touchstart', function (e) {
            if (e.target.closest('.drag-handle')) {
                e.preventDefault();
            }
        }, { passive: false });

        container.addEventListener('touchmove', function (e) {
            if (activeDrag) {
                e.preventDefault();
            }
        }, { passive: false });

        container.addEventListener('contextmenu', function (e) {
            if (e.target.closest('.drag-handle')) {
                e.preventDefault();
            }
        });

        // Keyboard accessibility: ArrowUp / ArrowDown when focused on a drag handle.
        container.addEventListener('keydown', function (e) {
            if (activeDrag) return;
            if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
            var handle = e.target.closest('.drag-handle');
            if (!handle || !container.contains(handle)) return;
            var row = handle.closest('.track-row[data-draggable="1"]');
            if (!row || !container.contains(row)) return;

            var rows = getDraggableRows();
            var idx = rows.indexOf(row);
            if (idx === -1 || rows.length < 2) return;

            var moved = false;
            if (e.key === 'ArrowUp' && idx > 0) {
                e.preventDefault();
                container.insertBefore(row, rows[idx - 1]);
                moved = true;
            } else if (e.key === 'ArrowDown' && idx < rows.length - 1) {
                e.preventDefault();
                container.insertBefore(row, rows[idx + 1].nextSibling);
                moved = true;
            }

            if (moved) {
                updateRanks(container);
                handle.focus();
                var newIds = getDraggableRows().map(function (el) {
                    return Number(el.dataset.id);
                });
                if (typeof options.onReorder === 'function') {
                    var movedId = Number(row.dataset.id);
                    options.onReorder(newIds, movedId, newIds.indexOf(movedId) + 1);
                }
            }
        });

        return {
            isDragging: function () {
                return activeDrag !== null;
            }
        };
    };
})();
