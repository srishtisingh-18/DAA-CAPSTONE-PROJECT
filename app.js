(function () {
    'use strict';

    const { buildConflictGraph, findMinimumExamSlots } = window.ExamGraphColoring;
    const { SLOT_PALETTE, DEFAULT_SLOT_LABELS, PRESETS } = window.ExamPresets;

    const SVG_WIDTH = 760;
    const SVG_HEIGHT = 440;

    const state = {
        presetKey: 'cs-finals',
        subjects: [],
        students: [],
        manualEdges: [],
        slotLabels: DEFAULT_SLOT_LABELS.slice(),
        ordering: 'degree-desc',
        useSymmetryBreaking: true,
        graph: null,
        solution: null,
        nodePositions: new Map(),
        selectedVertex: -1,
        selectedEdgeKey: null,
        // Trace player state
        traceCursor: -1, // -1 means final solution view
        isPlaying: false,
        playTimer: null,
        speed: 6
    };

    // DOM references
    const els = {
        presetSelect: document.getElementById('presetSelect'),
        solveBtn: document.getElementById('solveBtn'),
        themeToggle: document.getElementById('themeToggle'),
        relayoutBtn: document.getElementById('relayoutBtn'),
        kpiVertices: document.getElementById('kpiVertices'),
        kpiEdges: document.getElementById('kpiEdges'),
        kpiDensity: document.getElementById('kpiDensity'),
        kpiSlots: document.getElementById('kpiSlots'),
        kpiKTested: document.getElementById('kpiKTested'),
        kpiAssignments: document.getElementById('kpiAssignments'),
        kpiBacktracks: document.getElementById('kpiBacktracks'),
        kpiRuntime: document.getElementById('kpiRuntime'),
        kpiStatus: document.getElementById('kpiStatus'),
        kpiClashes: document.getElementById('kpiClashes'),
        svg: document.getElementById('conflictGraphSvg'),
        graphInspector: document.getElementById('graphInspector'),
        slotLegend: document.getElementById('slotLegend'),
        playPauseBtn: document.getElementById('playPauseBtn'),
        stepBackBtn: document.getElementById('stepBackBtn'),
        stepNextBtn: document.getElementById('stepNextBtn'),
        resetTraceBtn: document.getElementById('resetTraceBtn'),
        speedRange: document.getElementById('speedRange'),
        stepCounter: document.getElementById('stepCounter'),
        traceNarration: document.getElementById('traceNarration'),
        timetableGrid: document.getElementById('timetableGrid'),
        exportCsvBtn: document.getElementById('exportCsvBtn'),
        exportJsonBtn: document.getElementById('exportJsonBtn'),
        printBtn: document.getElementById('printBtn'),
        studentSearch: document.getElementById('studentSearch'),
        studentVerifyBadge: document.getElementById('studentVerifyBadge'),
        studentSchedulesList: document.getElementById('studentSchedulesList'),
        matrixContainer: document.getElementById('matrixContainer'),
        addStudentForm: document.getElementById('addStudentForm'),
        newStudentName: document.getElementById('newStudentName'),
        studentsEditorList: document.getElementById('studentsEditorList'),
        addSubjectForm: document.getElementById('addSubjectForm'),
        newSubjectCode: document.getElementById('newSubjectCode'),
        newSubjectName: document.getElementById('newSubjectName'),
        newSubjectDept: document.getElementById('newSubjectDept'),
        subjectsEditorList: document.getElementById('subjectsEditorList'),
        orderingSelect: document.getElementById('orderingSelect'),
        symmetryToggle: document.getElementById('symmetryToggle'),
        traceLogCount: document.getElementById('traceLogCount'),
        traceLogList: document.getElementById('traceLogList')
    };

    function getSlotStyle(slotIdx) {
        if (slotIdx === undefined || slotIdx < 0) {
            return { name: 'Unassigned', color: '#94a3b8', soft: 'rgba(148,163,184,0.18)', border: '#64748b', text: '#ffffff' };
        }
        return SLOT_PALETTE[slotIdx % SLOT_PALETTE.length];
    }

    function getSlotLabel(slotIdx) {
        return state.slotLabels[slotIdx] || `Exam Slot ${slotIdx + 1}`;
    }

    function clonePresetData(key) {
        const preset = PRESETS[key];
        state.subjects = preset.subjects.map((s) => ({ ...s }));
        state.students = preset.students.map((st) => ({ ...st, subjects: st.subjects.slice() }));
        state.manualEdges = preset.manualEdges.map((e) => e.slice());
    }

    /**
     * Compute clean initial node positions on an ellipse, then apply light force relaxation
     * so non-adjacent nodes spread naturally and edges avoid crossing unnecessarily.
     */
    function computeGraphLayout(forceReset) {
        const subjects = state.subjects;
        const n = subjects.length;
        if (n === 0) return;

        const cx = SVG_WIDTH / 2;
        const cy = SVG_HEIGHT / 2;
        const rx = Math.min(275, 130 + n * 18);
        const ry = Math.min(165, 95 + n * 10);

        const pos = [];
        for (let i = 0; i < n; i++) {
            const id = subjects[i].id;
            const existing = !forceReset && state.nodePositions.get(id);
            if (existing) {
                pos.push({ id, x: existing.x, y: existing.y });
            } else {
                const angle = (2 * Math.PI * i) / n - Math.PI / 2;
                pos.push({
                    id,
                    x: cx + rx * Math.cos(angle),
                    y: cy + ry * Math.sin(angle)
                });
            }
        }

        // Run force relaxation only when resetting or adding brand new nodes
        if (forceReset || pos.some((p) => !state.nodePositions.has(p.id))) {
            const iterations = 70;
            for (let iter = 0; iter < iterations; iter++) {
                const disp = pos.map(() => ({ dx: 0, dy: 0 }));

                // Repulsion between all pairs
                for (let i = 0; i < n; i++) {
                    for (let j = i + 1; j < n; j++) {
                        let vx = pos[i].x - pos[j].x;
                        let vy = pos[i].y - pos[j].y;
                        let dist = Math.hypot(vx, vy) || 0.1;
                        const repulse = 6500 / (dist * dist);
                        const fx = (vx / dist) * repulse;
                        const fy = (vy / dist) * repulse;
                        disp[i].dx += fx;
                        disp[i].dy += fy;
                        disp[j].dx -= fx;
                        disp[j].dy -= fy;
                    }
                }

                // Spring attraction along edges
                for (const edge of state.graph.edges) {
                    const vx = pos[edge.v].x - pos[edge.u].x;
                    const vy = pos[edge.v].y - pos[edge.u].y;
                    const dist = Math.hypot(vx, vy) || 0.1;
                    const ideal = 165;
                    const force = (dist - ideal) * 0.045;
                    const fx = (vx / dist) * force;
                    const fy = (vy / dist) * force;
                    disp[edge.u].dx += fx;
                    disp[edge.u].dy += fy;
                    disp[edge.v].dx -= fx;
                    disp[edge.v].dy -= fy;
                }

                // Weak gravity toward center
                for (let i = 0; i < n; i++) {
                    disp[i].dx += (cx - pos[i].x) * 0.03;
                    disp[i].dy += (cy - pos[i].y) * 0.03;

                    pos[i].x = Math.max(58, Math.min(SVG_WIDTH - 58, pos[i].x + Math.max(-18, Math.min(18, disp[i].dx))));
                    pos[i].y = Math.max(48, Math.min(SVG_HEIGHT - 54, pos[i].y + Math.max(-18, Math.min(18, disp[i].dy))));
                }
            }
        }

        state.nodePositions.clear();
        pos.forEach((p) => state.nodePositions.set(p.id, { x: p.x, y: p.y }));
    }

    function solveAndRender(resetLayout) {
        stopPlayback();
        state.graph = buildConflictGraph(state.subjects, state.students, state.manualEdges);
        state.solution = findMinimumExamSlots(state.graph, {
            ordering: state.ordering,
            useSymmetryBreaking: state.useSymmetryBreaking,
            students: state.students,
            maxTraceSteps: 2000
        });
        state.traceCursor = -1;
        state.selectedVertex = -1;
        state.selectedEdgeKey = null;

        computeGraphLayout(resetLayout);
        renderAll();
    }

    function renderAll() {
        renderKPIs();
        renderConflictGraph();
        renderLegend();
        renderTraceControls();
        renderTimetable();
        renderStudentSchedules();
        renderAdjacencyMatrix();
        renderStudentsEditor();
        renderSubjectsEditor();
        renderTraceLog();
    }

    function renderKPIs() {
        const g = state.graph;
        const sol = state.solution;
        const n = g.subjects.length;
        const m = g.edges.length;

        els.kpiVertices.textContent = String(n);
        els.kpiEdges.textContent = String(m);
        els.kpiDensity.textContent = `Density: ${(g.density * 100).toFixed(0)}% · Max Degree: ${g.maxDegree}`;
        els.kpiSlots.textContent = String(sol.minSlots);
        els.kpiKTested.textContent = sol.stats.kTested.length
            ? `Tested k = ${sol.stats.kTested.join(', ')}`
            : 'No subjects';
        els.kpiAssignments.textContent = String(sol.stats.assignments);
        els.kpiBacktracks.textContent = String(sol.stats.backtracks);
        els.kpiRuntime.textContent = `Solved in ${sol.stats.durationMs} ms · ${sol.stats.attempts} checks`;

        if (sol.verification.valid) {
            els.kpiStatus.textContent = 'Conflict-Free';
            els.kpiStatus.style.color = 'var(--success)';
        } else {
            els.kpiStatus.textContent = 'Violation!';
            els.kpiStatus.style.color = 'var(--danger)';
        }
        els.kpiClashes.textContent = `${sol.verification.edgeViolations.length} edge violations · ${sol.verification.studentClashes.length} student clashes`;
    }

    function getActiveTraceStep() {
        if (state.traceCursor < 0 || !state.solution.trace.length) return null;
        return state.solution.trace[state.traceCursor] || null;
    }

    function renderTraceControls() {
        const trace = state.solution.trace;
        const step = getActiveTraceStep();

        els.playPauseBtn.textContent = state.isPlaying ? 'Pause' : 'Play Trace';
        els.stepBackBtn.disabled = trace.length === 0 || state.traceCursor === 0;
        els.stepNextBtn.disabled = trace.length === 0 || state.traceCursor >= trace.length - 1;

        if (!step) {
            els.stepCounter.textContent = `Final (${trace.length} steps)`;
            els.traceNarration.className = 'trace-narration is-solved';
            els.traceNarration.innerHTML = `<strong>Optimal Schedule Found:</strong> χ(G) = ${state.solution.minSlots} slot${state.solution.minSlots === 1 ? '' : 's'} with 0 student conflicts. Click <strong>Play Trace</strong> to replay Backtracking.`;
        } else {
            els.stepCounter.textContent = `Step ${state.traceCursor + 1} / ${trace.length}`;
            let cls = 'trace-narration';
            if (step.type === 'conflict' || step.type === 'fail-k') cls += ' is-conflict';
            else if (step.type === 'backtrack') cls += ' is-backtrack';
            else if (step.type === 'solved') cls += ' is-solved';
            els.traceNarration.className = cls;
            els.traceNarration.textContent = step.message;
        }
    }

    function renderLegend() {
        const k = state.solution.minSlots;
        els.slotLegend.innerHTML = '';
        for (let i = 0; i < k; i++) {
            const style = getSlotStyle(i);
            const pill = document.createElement('span');
            pill.className = 'legend-pill';
            pill.innerHTML = `<span class="legend-swatch" style="background:${style.color}"></span>Slot ${i + 1}: ${escapeHtml(getSlotLabel(i))}`;
            els.slotLegend.appendChild(pill);
        }
    }

    function renderConflictGraph() {
        const svg = els.svg;
        svg.innerHTML = '';

        const g = state.graph;
        const step = getActiveTraceStep();
        const activeColors = step ? step.colors : state.solution.colors;

        if (g.subjects.length === 0) {
            const text = createSvgEl('text', {
                x: SVG_WIDTH / 2,
                y: SVG_HEIGHT / 2,
                'text-anchor': 'middle',
                fill: 'var(--text-soft)',
                'font-size': 14
            });
            text.textContent = 'Add subjects on the right panel to build the conflict graph.';
            svg.appendChild(text);
            return;
        }

        const edgeLayer = createSvgEl('g');
        const nodeLayer = createSvgEl('g');
        svg.appendChild(edgeLayer);
        svg.appendChild(nodeLayer);

        // Draw edges
        for (const edge of g.edges) {
            const p1 = state.nodePositions.get(edge.uId);
            const p2 = state.nodePositions.get(edge.vId);
            if (!p1 || !p2) continue;

            const key = `${edge.u}:${edge.v}`;
            const isSelectedEdge = state.selectedEdgeKey === key;
            const isVertexHighlighted = state.selectedVertex === edge.u || state.selectedVertex === edge.v;
            const isStepConflict = step && step.type === 'conflict' &&
                ((step.vertexIdx === edge.u && step.conflictWith === edge.v) ||
                 (step.vertexIdx === edge.v && step.conflictWith === edge.u));

            const line = createSvgEl('line', {
                x1: p1.x,
                y1: p1.y,
                x2: p2.x,
                y2: p2.y,
                class: `graph-edge${(isSelectedEdge || isVertexHighlighted) ? ' highlighted' : ''}${isStepConflict ? ' conflict-active' : ''}`
            });
            if (edge.isManual && edge.sharedStudents.length === 0) {
                line.setAttribute('stroke-dasharray', '5 4');
            }

            const hit = createSvgEl('line', {
                x1: p1.x,
                y1: p1.y,
                x2: p2.x,
                y2: p2.y,
                class: 'graph-edge-hit'
            });

            const inspectEdge = () => {
                state.selectedEdgeKey = key;
                state.selectedVertex = -1;
                showEdgeInspector(edge);
                renderConflictGraph();
            };

            hit.addEventListener('click', inspectEdge);
            hit.addEventListener('mouseenter', () => showEdgeInspector(edge));

            edgeLayer.appendChild(line);
            edgeLayer.appendChild(hit);
        }

        // Draw vertices
        g.subjects.forEach((subj, idx) => {
            const pos = state.nodePositions.get(subj.id);
            if (!pos) return;

            const colorIdx = activeColors[idx];
            const slotStyle = getSlotStyle(colorIdx);

            const isStepActive = step && step.vertexIdx === idx;
            const isStepConflictTarget = step && step.conflictWith === idx;
            const isSelected = state.selectedVertex === idx;

            const group = createSvgEl('g', {
                class: `graph-node${isStepActive ? ' is-active' : ''}${isStepConflictTarget ? ' is-conflict' : ''}${isSelected ? ' is-selected' : ''}`,
                transform: `translate(${pos.x}, ${pos.y})`
            });

            const ring = createSvgEl('circle', { r: 28, class: 'node-ring' });
            const body = createSvgEl('circle', {
                r: 23,
                class: 'node-body',
                fill: slotStyle.color
            });
            const codeText = createSvgEl('text', {
                class: 'node-code',
                fill: slotStyle.text
            });
            codeText.textContent = subj.code;

            const slotTag = colorIdx >= 0 ? `S${colorIdx + 1}` : '—';
            const subText = createSvgEl('text', {
                y: 35,
                class: 'node-sublabel'
            });
            subText.textContent = `${truncate(subj.name, 16)} (${slotTag})`;

            group.appendChild(ring);
            group.appendChild(body);
            group.appendChild(codeText);
            group.appendChild(subText);

            attachDragAndInspect(group, idx, subj);
            nodeLayer.appendChild(group);
        });
    }

    function attachDragAndInspect(group, idx, subj) {
        let dragging = false;
        let moved = false;

        group.addEventListener('pointerdown', (e) => {
            e.stopPropagation();
            dragging = true;
            moved = false;
            group.setPointerCapture(e.pointerId);
        });

        group.addEventListener('pointermove', (e) => {
            if (!dragging) return;
            moved = true;
            const rect = els.svg.getBoundingClientRect();
            const scaleX = SVG_WIDTH / rect.width;
            const scaleY = SVG_HEIGHT / rect.height;
            const nx = Math.max(40, Math.min(SVG_WIDTH - 40, (e.clientX - rect.left) * scaleX));
            const ny = Math.max(36, Math.min(SVG_HEIGHT - 46, (e.clientY - rect.top) * scaleY));
            state.nodePositions.set(subj.id, { x: nx, y: ny });
            renderConflictGraph();
        });

        const endDrag = (e) => {
            if (!dragging) return;
            dragging = false;
            if (!moved) {
                state.selectedVertex = state.selectedVertex === idx ? -1 : idx;
                state.selectedEdgeKey = null;
                showVertexInspector(idx);
                renderConflictGraph();
            }
            if (group.hasPointerCapture && group.hasPointerCapture(e.pointerId)) {
                group.releasePointerCapture(e.pointerId);
            }
        };

        group.addEventListener('pointerup', endDrag);
        group.addEventListener('pointercancel', endDrag);
    }

    function showVertexInspector(idx) {
        if (idx < 0) {
            els.graphInspector.textContent = 'Hover or click a subject node or conflict edge to inspect common students.';
            return;
        }
        const subj = state.graph.subjects[idx];
        const neighbors = state.graph.adj[idx].map((nb) => state.graph.subjects[nb].code);
        const slot = state.solution.colors[idx];
        const enrolled = state.students.filter((s) => s.subjects.includes(subj.id)).map((s) => s.name);

        els.graphInspector.innerHTML = `<strong>${escapeHtml(subj.code)} (${escapeHtml(subj.name)})</strong> → Assigned <strong>Slot ${slot + 1}</strong> · Conflicts with: ${neighbors.length ? neighbors.map(escapeHtml).join(', ') : 'None'} · Enrolled (${enrolled.length}): ${enrolled.length ? enrolled.map(escapeHtml).join(', ') : 'None'}`;
    }

    function showEdgeInspector(edge) {
        const u = state.graph.subjects[edge.u];
        const v = state.graph.subjects[edge.v];
        const studentNames = edge.sharedStudents.map((s) => s.name);
        const manualNote = edge.isManual ? ' + Manual constraint' : '';
        els.graphInspector.innerHTML = `<strong>Conflict Edge:</strong> ${escapeHtml(u.code)} &harr; ${escapeHtml(v.code)} · Common students (${studentNames.length}): ${studentNames.length ? studentNames.map(escapeHtml).join(', ') : 'None'}${manualNote}`;
    }

    function renderTimetable() {
        const slots = state.solution.slots;
        if (slots.length === 0) {
            els.timetableGrid.innerHTML = '<p class="muted">No subjects to schedule.</p>';
            return;
        }

        els.timetableGrid.innerHTML = '';
        slots.forEach((slot) => {
            const style = getSlotStyle(slot.slotIndex);
            const card = document.createElement('div');
            card.className = 'slot-card';
            card.style.borderTopColor = style.color;

            const studentCount = countDistinctStudentsInSlot(slot.subjects);

            card.innerHTML = `
                <div class="slot-card-header">
                    <span class="slot-badge" style="background:${style.color};color:${style.text}">Slot ${slot.slotIndex + 1}</span>
                    <span class="muted">${slot.subjects.length} exam${slot.subjects.length === 1 ? '' : 's'} · ${studentCount} students</span>
                </div>
                <input class="slot-time-input" type="text" value="${escapeAttr(getSlotLabel(slot.slotIndex))}" data-slot-idx="${slot.slotIndex}" aria-label="Time label for Slot ${slot.slotIndex + 1}">
            `;

            const timeInput = card.querySelector('.slot-time-input');
            timeInput.addEventListener('input', (e) => {
                state.slotLabels[slot.slotIndex] = e.target.value;
                renderLegend();
                renderStudentSchedules();
            });

            slot.subjects.forEach((subj) => {
                const enrolledCount = state.students.filter((st) => st.subjects.includes(subj.id)).length;
                const item = document.createElement('div');
                item.className = 'slot-subject-item';
                item.innerHTML = `
                    <div class="slot-subject-top">
                        <span class="slot-subject-code">${escapeHtml(subj.code)}</span>
                        <span class="slot-subject-dept">${escapeHtml(subj.department || 'GEN')} · ${enrolledCount} stu</span>
                    </div>
                    <div class="slot-subject-name">${escapeHtml(subj.name)}</div>
                `;
                card.appendChild(item);
            });

            els.timetableGrid.appendChild(card);
        });
    }

    function countDistinctStudentsInSlot(subjects) {
        const ids = new Set(subjects.map((s) => s.id));
        return state.students.filter((st) => st.subjects.some((id) => ids.has(id))).length;
    }

    function renderStudentSchedules() {
        const query = (els.studentSearch.value || '').trim().toLowerCase();
        const clashes = state.solution.verification.studentClashes;
        els.studentVerifyBadge.textContent = `${clashes.length} Clash${clashes.length === 1 ? '' : 'es'} Across All ${state.students.length} Students`;

        const filtered = state.students.filter((st) => {
            if (!query) return true;
            if (st.name.toLowerCase().includes(query) || st.id.toLowerCase().includes(query)) return true;
            return st.subjects.some((id) => id.toLowerCase().includes(query));
        });

        if (filtered.length === 0) {
            els.studentSchedulesList.innerHTML = '<p class="muted">No matching students.</p>';
            return;
        }

        els.studentSchedulesList.innerHTML = '';
        filtered.forEach((st) => {
            const row = document.createElement('div');
            row.className = 'student-schedule-row';

            const scheduled = st.subjects
                .map((id) => {
                    const idx = state.graph.idToIndex.get(id);
                    if (idx === undefined) return null;
                    return {
                        subj: state.graph.subjects[idx],
                        slot: state.solution.colors[idx]
                    };
                })
                .filter(Boolean)
                .sort((a, b) => a.slot - b.slot);

            const pillsHtml = scheduled.map(({ subj, slot }) => {
                const style = getSlotStyle(slot);
                return `<span class="exam-pill"><span class="exam-pill-dot" style="background:${style.color}"></span><strong>${escapeHtml(subj.code)}</strong> · Slot ${slot + 1} (${escapeHtml(getSlotLabel(slot))})</span>`;
            }).join('');

            row.innerHTML = `
                <div class="student-schedule-head">
                    <span>${escapeHtml(st.name)} <span class="muted">(${escapeHtml(st.id)})</span></span>
                    <span class="muted">${scheduled.length} exam${scheduled.length === 1 ? '' : 's'}</span>
                </div>
                <div class="student-exam-pills">${pillsHtml || '<span class="muted">No exams enrolled</span>'}</div>
            `;
            els.studentSchedulesList.appendChild(row);
        });
    }

    function renderAdjacencyMatrix() {
        const subjects = state.graph.subjects;
        const n = subjects.length;
        if (n === 0) {
            els.matrixContainer.innerHTML = '<p class="muted">No subjects to display.</p>';
            return;
        }

        const table = document.createElement('table');
        table.className = 'adj-table';

        const thead = document.createElement('thead');
        const headRow = document.createElement('tr');
        headRow.innerHTML = '<th>Subject</th>' + subjects.map((s) => `<th>${escapeHtml(s.code)}</th>`).join('');
        thead.appendChild(headRow);
        table.appendChild(thead);

        const tbody = document.createElement('tbody');
        for (let i = 0; i < n; i++) {
            const tr = document.createElement('tr');
            const rowHead = document.createElement('th');
            rowHead.textContent = subjects[i].code;
            tr.appendChild(rowHead);

            for (let j = 0; j < n; j++) {
                const td = document.createElement('td');
                if (i === j) {
                    td.className = 'adj-cell-diag';
                    td.textContent = '—';
                } else {
                    const edge = state.graph.edgeMap.get(i < j ? `${i}:${j}` : `${j}:${i}`);
                    td.className = `adj-cell-toggle${edge ? ' adj-cell-conflict' : ''}`;
                    if (edge) {
                        td.textContent = edge.sharedStudents.length > 0 ? String(edge.sharedStudents.length) : 'M';
                        td.title = edge.sharedStudents.length > 0
                            ? `Shared students: ${edge.sharedStudents.map((s) => s.name).join(', ')}`
                            : 'Manual conflict (click to remove)';
                    } else {
                        td.textContent = '0';
                        td.title = 'Click to add manual conflict';
                    }
                    td.addEventListener('click', () => toggleManualEdge(subjects[i].id, subjects[j].id));
                }
                tr.appendChild(td);
            }
            tbody.appendChild(tr);
        }
        table.appendChild(tbody);

        els.matrixContainer.innerHTML = '';
        els.matrixContainer.appendChild(table);
    }

    function toggleManualEdge(idA, idB) {
        const idx = state.manualEdges.findIndex(([a, b]) => (a === idA && b === idB) || (a === idB && b === idA));
        if (idx >= 0) {
            state.manualEdges.splice(idx, 1);
        } else {
            state.manualEdges.push([idA, idB]);
        }
        solveAndRender(false);
    }

    function renderStudentsEditor() {
        els.studentsEditorList.innerHTML = '';
        state.students.forEach((student, stIdx) => {
            const card = document.createElement('div');
            card.className = 'editor-card';

            const head = document.createElement('div');
            head.className = 'editor-card-head';
            head.innerHTML = `<span class="editor-card-title">${escapeHtml(student.name)} <span class="muted">(${escapeHtml(student.id)})</span></span>`;

            const delBtn = document.createElement('button');
            delBtn.type = 'button';
            delBtn.className = 'btn btn-danger-ghost';
            delBtn.textContent = 'Remove';
            delBtn.addEventListener('click', () => {
                state.students.splice(stIdx, 1);
                solveAndRender(false);
            });
            head.appendChild(delBtn);

            const chips = document.createElement('div');
            chips.className = 'chip-grid';
            state.subjects.forEach((subj) => {
                const isSelected = student.subjects.includes(subj.id);
                const chip = document.createElement('button');
                chip.type = 'button';
                chip.className = `subj-chip${isSelected ? ' selected' : ''}`;
                chip.textContent = subj.code;
                chip.title = subj.name;
                chip.addEventListener('click', () => {
                    if (isSelected) {
                        student.subjects = student.subjects.filter((id) => id !== subj.id);
                    } else {
                        student.subjects.push(subj.id);
                    }
                    solveAndRender(false);
                });
                chips.appendChild(chip);
            });

            card.appendChild(head);
            card.appendChild(chips);
            els.studentsEditorList.appendChild(card);
        });
    }

    function renderSubjectsEditor() {
        els.subjectsEditorList.innerHTML = '';
        state.subjects.forEach((subj, sIdx) => {
            const card = document.createElement('div');
            card.className = 'editor-card';
            const slot = state.solution.colors[sIdx];
            const style = getSlotStyle(slot);
            const degree = state.graph.degrees[sIdx] || 0;

            card.innerHTML = `
                <div class="editor-card-head">
                    <span class="editor-card-title">
                        <span class="legend-swatch" style="display:inline-block;background:${style.color};margin-right:6px;"></span>
                        <code>${escapeHtml(subj.code)}</code> · ${escapeHtml(subj.name)}
                    </span>
                </div>
                <div class="muted">Dept: ${escapeHtml(subj.department || 'GEN')} · Degree: ${degree} conflicts · Assigned: Slot ${slot + 1}</div>
            `;

            const delBtn = document.createElement('button');
            delBtn.type = 'button';
            delBtn.className = 'btn btn-danger-ghost';
            delBtn.textContent = 'Delete';
            delBtn.addEventListener('click', () => {
                const removedId = subj.id;
                state.subjects.splice(sIdx, 1);
                state.students.forEach((st) => {
                    st.subjects = st.subjects.filter((id) => id !== removedId);
                });
                state.manualEdges = state.manualEdges.filter(([a, b]) => a !== removedId && b !== removedId);
                solveAndRender(false);
            });

            card.querySelector('.editor-card-head').appendChild(delBtn);
            els.subjectsEditorList.appendChild(card);
        });
    }

    function renderTraceLog() {
        const trace = state.solution.trace;
        els.traceLogCount.textContent = `${trace.length} steps${state.solution.stats.traceTruncated ? ' (capped)' : ''}`;
        els.traceLogList.innerHTML = '';

        trace.forEach((step, idx) => {
            const item = document.createElement('div');
            item.className = `trace-item type-${step.type}${state.traceCursor === idx ? ' active' : ''}`;
            item.innerHTML = `<span class="muted">#${idx + 1}</span><span>${escapeHtml(step.message)}</span>`;
            item.addEventListener('click', () => {
                stopPlayback();
                state.traceCursor = idx;
                renderConflictGraph();
                renderTraceControls();
                renderTraceLog();
            });
            els.traceLogList.appendChild(item);
        });
    }

    // Playback Controls
    function stopPlayback() {
        state.isPlaying = false;
        if (state.playTimer) {
            clearInterval(state.playTimer);
            state.playTimer = null;
        }
    }

    function startPlayback() {
        const trace = state.solution.trace;
        if (trace.length === 0) return;

        if (state.traceCursor < 0 || state.traceCursor >= trace.length - 1) {
            state.traceCursor = 0;
        }
        state.isPlaying = true;
        renderConflictGraph();
        renderTraceControls();
        renderTraceLog();

        const intervalMs = Math.max(80, 950 - state.speed * 85);
        state.playTimer = setInterval(() => {
            if (state.traceCursor < trace.length - 1) {
                state.traceCursor++;
                renderConflictGraph();
                renderTraceControls();
                renderTraceLog();
            } else {
                stopPlayback();
                renderTraceControls();
            }
        }, intervalMs);
    }

    // Export Helpers
    function downloadFile(filename, content, mimeType) {
        const blob = new Blob([content], { type: mimeType });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
    }

    function exportCsv() {
        const rows = [['Slot Number', 'Schedule Label', 'Subject Code', 'Subject Name', 'Department', 'Enrolled Students']];
        state.solution.slots.forEach((slot) => {
            const label = getSlotLabel(slot.slotIndex);
            slot.subjects.forEach((subj) => {
                const count = state.students.filter((st) => st.subjects.includes(subj.id)).length;
                rows.push([
                    `Slot ${slot.slotIndex + 1}`,
                    label,
                    subj.code,
                    subj.name,
                    subj.department || 'GEN',
                    String(count)
                ]);
            });
        });
        const csv = rows.map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(',')).join('\n');
        downloadFile('exam-timetable.csv', csv, 'text/csv;charset=utf-8;');
    }

    function exportJson() {
        const payload = {
            minimumSlots: state.solution.minSlots,
            stats: state.solution.stats,
            verification: state.solution.verification,
            timetable: state.solution.slots.map((slot) => ({
                slotNumber: slot.slotIndex + 1,
                scheduleLabel: getSlotLabel(slot.slotIndex),
                subjects: slot.subjects
            }))
        };
        downloadFile('exam-timetable.json', JSON.stringify(payload, null, 2), 'application/json');
    }

    // Utility
    function createSvgEl(tag, attrs) {
        const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
        if (attrs) {
            Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, String(v)));
        }
        return el;
    }

    function escapeHtml(str) {
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    function escapeAttr(str) {
        return escapeHtml(str).replace(/'/g, '&#39;');
    }

    function truncate(str, maxLen) {
        return str.length > maxLen ? `${str.slice(0, maxLen - 1)}…` : str;
    }

    // Event Wiring
    function bindEvents() {
        // Main tabs
        document.querySelectorAll('[data-tab]').forEach((btn) => {
            btn.addEventListener('click', () => {
                const target = btn.dataset.tab;
                document.querySelectorAll('[data-tab]').forEach((b) => {
                    b.classList.toggle('active', b === btn);
                    b.setAttribute('aria-selected', String(b === btn));
                });
                document.querySelectorAll('.tab-pane').forEach((pane) => {
                    pane.classList.toggle('active', pane.id === `tab-${target}`);
                });
                els.relayoutBtn.style.display = target === 'graph' ? '' : 'none';
            });
        });

        // Side tabs
        document.querySelectorAll('[data-side-tab]').forEach((btn) => {
            btn.addEventListener('click', () => {
                const target = btn.dataset.sideTab;
                document.querySelectorAll('[data-side-tab]').forEach((b) => {
                    b.classList.toggle('active', b === btn);
                    b.setAttribute('aria-selected', String(b === btn));
                });
                document.querySelectorAll('.side-pane').forEach((pane) => {
                    pane.classList.toggle('active', pane.id === `side-${target}`);
                });
            });
        });

        els.presetSelect.addEventListener('change', (e) => {
            state.presetKey = e.target.value;
            clonePresetData(state.presetKey);
            solveAndRender(true);
        });

        els.solveBtn.addEventListener('click', () => solveAndRender(false));
        els.relayoutBtn.addEventListener('click', () => {
            computeGraphLayout(true);
            renderConflictGraph();
        });

        els.themeToggle.addEventListener('click', () => {
            const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
            document.documentElement.setAttribute('data-theme', isDark ? 'light' : 'dark');
        });

        els.playPauseBtn.addEventListener('click', () => {
            if (state.isPlaying) {
                stopPlayback();
                renderTraceControls();
            } else {
                startPlayback();
            }
        });

        els.stepBackBtn.addEventListener('click', () => {
            stopPlayback();
            if (state.traceCursor < 0) {
                state.traceCursor = Math.max(0, state.solution.trace.length - 1);
            } else if (state.traceCursor > 0) {
                state.traceCursor--;
            }
            renderConflictGraph();
            renderTraceControls();
            renderTraceLog();
        });

        els.stepNextBtn.addEventListener('click', () => {
            stopPlayback();
            if (state.traceCursor < state.solution.trace.length - 1) {
                state.traceCursor++;
            }
            renderConflictGraph();
            renderTraceControls();
            renderTraceLog();
        });

        els.resetTraceBtn.addEventListener('click', () => {
            stopPlayback();
            state.traceCursor = -1;
            renderConflictGraph();
            renderTraceControls();
            renderTraceLog();
        });

        els.speedRange.addEventListener('input', (e) => {
            state.speed = Number(e.target.value);
            if (state.isPlaying) {
                stopPlayback();
                startPlayback();
            }
        });

        els.orderingSelect.addEventListener('change', (e) => {
            state.ordering = e.target.value;
            solveAndRender(false);
        });

        els.symmetryToggle.addEventListener('change', (e) => {
            state.useSymmetryBreaking = e.target.checked;
            solveAndRender(false);
        });

        els.studentSearch.addEventListener('input', renderStudentSchedules);
        els.exportCsvBtn.addEventListener('click', exportCsv);
        els.exportJsonBtn.addEventListener('click', exportJson);
        els.printBtn.addEventListener('click', () => window.print());

        els.addStudentForm.addEventListener('submit', (e) => {
            e.preventDefault();
            const name = els.newStudentName.value.trim();
            if (!name) return;
            const nextNum = state.students.length + 1;
            const id = `ST${String(nextNum).padStart(2, '0')}_${Date.now().toString().slice(-3)}`;
            state.students.unshift({ id, name, subjects: [] });
            els.newStudentName.value = '';
            solveAndRender(false);
        });

        els.addSubjectForm.addEventListener('submit', (e) => {
            e.preventDefault();
            const code = els.newSubjectCode.value.trim().toUpperCase();
            const name = els.newSubjectName.value.trim();
            const dept = els.newSubjectDept.value.trim() || 'GEN';
            if (!code || !name) return;
            if (state.subjects.some((s) => s.id.toUpperCase() === code)) {
                alert(`Subject code "${code}" already exists.`);
                return;
            }
            state.subjects.push({ id: code, code, name, department: dept });
            els.newSubjectCode.value = '';
            els.newSubjectName.value = '';
            els.newSubjectDept.value = '';
            solveAndRender(true);
        });
    }

    // Initialize
    bindEvents();
    clonePresetData(state.presetKey);
    solveAndRender(true);
})();
