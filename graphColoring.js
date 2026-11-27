/**
 * Core Graph Coloring (Backtracking) Engine for Exam Timetable Generation.
 *
 * Models subjects as vertices V, common-student (or manual) conflicts as edges E,
 * and examination time slots as colors. Uses iterative deepening over k = 1..|V|
 * with backtracking m-coloring to guarantee the minimum possible number of slots (chi(G)).
 */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory();
    } else {
        root.ExamGraphColoring = factory();
    }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    /**
     * Build an undirected conflict graph from subjects, student enrollments, and manual edges.
     * Two subjects share an edge if at least one student is enrolled in both, or if a manual edge exists.
     */
    function buildConflictGraph(subjects, students, manualEdges) {
        const n = subjects.length;
        const idToIndex = new Map();
        subjects.forEach((subj, idx) => idToIndex.set(subj.id, idx));

        const adjSets = Array.from({ length: n }, () => new Set());
        const edgeMap = new Map();

        function edgeKey(u, v) {
            return u < v ? `${u}:${v}` : `${v}:${u}`;
        }

        function ensureEdge(u, v) {
            if (u === v || u < 0 || v < 0 || u >= n || v >= n) return null;
            const a = Math.min(u, v);
            const b = Math.max(u, v);
            const key = edgeKey(a, b);
            if (!edgeMap.has(key)) {
                adjSets[a].add(b);
                adjSets[b].add(a);
                edgeMap.set(key, {
                    u: a,
                    v: b,
                    uId: subjects[a].id,
                    vId: subjects[b].id,
                    sharedStudents: [],
                    isManual: false
                });
            }
            return edgeMap.get(key);
        }

        // Derive conflict edges from shared student enrollments
        for (const student of (students || [])) {
            const enrolledIndices = [];
            const seen = new Set();
            for (const subjId of (student.subjects || [])) {
                const idx = idToIndex.get(subjId);
                if (idx !== undefined && !seen.has(idx)) {
                    seen.add(idx);
                    enrolledIndices.push(idx);
                }
            }
            for (let i = 0; i < enrolledIndices.length; i++) {
                for (let j = i + 1; j < enrolledIndices.length; j++) {
                    const edge = ensureEdge(enrolledIndices[i], enrolledIndices[j]);
                    if (edge) {
                        edge.sharedStudents.push({ id: student.id, name: student.name });
                    }
                }
            }
        }

        // Merge manual conflict edges
        for (const pair of (manualEdges || [])) {
            if (!Array.isArray(pair) || pair.length < 2) continue;
            const u = idToIndex.get(pair[0]);
            const v = idToIndex.get(pair[1]);
            if (u !== undefined && v !== undefined && u !== v) {
                const edge = ensureEdge(u, v);
                if (edge) edge.isManual = true;
            }
        }

        const adj = adjSets.map((set) => Array.from(set).sort((a, b) => a - b));
        const edges = Array.from(edgeMap.values());
        const matrix = Array.from({ length: n }, () => Array(n).fill(0));
        for (const e of edges) {
            const weight = Math.max(1, e.sharedStudents.length);
            matrix[e.u][e.v] = weight;
            matrix[e.v][e.u] = weight;
        }

        const degrees = adj.map((neighbors) => neighbors.length);
        const maxDegree = degrees.reduce((m, d) => Math.max(m, d), 0);
        const density = n > 1 ? (2 * edges.length) / (n * (n - 1)) : 0;

        return {
            subjects,
            idToIndex,
            adj,
            adjSets,
            edges,
            edgeMap,
            matrix,
            degrees,
            maxDegree,
            density
        };
    }

    /**
     * Order vertices for backtracking search.
     * 'degree-desc' visits highest-conflict subjects first (Welsh-Powell heuristic),
     * pruning invalid branches earlier without changing exact optimality.
     */
    function getVertexOrder(graph, ordering) {
        const n = graph.subjects.length;
        const indices = Array.from({ length: n }, (_, i) => i);
        if (ordering === 'degree-desc') {
            indices.sort((a, b) => {
                const diff = graph.degrees[b] - graph.degrees[a];
                return diff !== 0 ? diff : a - b;
            });
        }
        return indices;
    }

    /**
     * Check whether assigning `color` to `vertexIdx` conflicts with any already-colored neighbor.
     * Returns the index of the first conflicting neighbor, or -1 if safe.
     */
    function findConflictingNeighbor(graph, colors, vertexIdx, color) {
        const neighbors = graph.adj[vertexIdx];
        for (let i = 0; i < neighbors.length; i++) {
            const nb = neighbors[i];
            if (colors[nb] === color) {
                return nb;
            }
        }
        return -1;
    }

    /**
     * Solve the decision problem: Can `graph` be validly colored with at most `k` colors?
     * Uses recursive backtracking and records an optional execution trace.
     */
    function solveMColoring(graph, k, order, options) {
        const n = graph.subjects.length;
        const colors = Array(n).fill(-1);
        const useSymmetryBreaking = options.useSymmetryBreaking !== false;
        const maxTraceSteps = options.maxTraceSteps ?? 2000;
        const trace = options.trace;
        const stats = options.stats;

        function record(step) {
            if (trace && trace.length < maxTraceSteps) {
                trace.push(step);
            } else if (trace) {
                stats.traceTruncated = true;
            }
        }

        function backtrack(pos, maxColorUsed) {
            if (pos === n) {
                return true;
            }

            const v = order[pos];
            // Canonical color bound avoids exploring symmetric permutations of unused slot labels.
            const upperColor = useSymmetryBreaking ? Math.min(k - 1, maxColorUsed + 1) : k - 1;

            for (let c = 0; c <= upperColor; c++) {
                stats.attempts++;
                const conflictNeighbor = findConflictingNeighbor(graph, colors, v, c);

                if (conflictNeighbor !== -1) {
                    stats.conflictsRejected++;
                    record({
                        type: 'conflict',
                        k,
                        vertexIdx: v,
                        color: c,
                        conflictWith: conflictNeighbor,
                        colors: colors.slice(),
                        message: `k=${k}: ${graph.subjects[v].code} cannot use Slot ${c + 1} (conflicts with ${graph.subjects[conflictNeighbor].code})`
                    });
                    continue;
                }

                colors[v] = c;
                stats.assignments++;
                record({
                    type: 'assign',
                    k,
                    vertexIdx: v,
                    color: c,
                    conflictWith: -1,
                    colors: colors.slice(),
                    message: `k=${k}: Assigned ${graph.subjects[v].code} → Slot ${c + 1}`
                });

                if (backtrack(pos + 1, Math.max(maxColorUsed, c))) {
                    return true;
                }

                colors[v] = -1;
                stats.backtracks++;
                record({
                    type: 'backtrack',
                    k,
                    vertexIdx: v,
                    color: c,
                    conflictWith: -1,
                    colors: colors.slice(),
                    message: `k=${k}: Backtracking from ${graph.subjects[v].code} (Slot ${c + 1} led to dead end)`
                });
            }

            return false;
        }

        const feasible = backtrack(0, -1);
        return { feasible, colors };
    }

    /**
     * Find the minimum number of examination slots (chromatic number chi(G))
     * by testing k = 1, 2, ..., |V| with exact Backtracking.
     */
    function findMinimumExamSlots(graph, userOptions) {
        const options = userOptions || {};
        const n = graph.subjects.length;
        const ordering = options.ordering || 'degree-desc';
        const useSymmetryBreaking = options.useSymmetryBreaking !== false;
        const maxTraceSteps = options.maxTraceSteps ?? 2000;

        if (n === 0) {
            return {
                minSlots: 0,
                colors: [],
                slots: [],
                order: [],
                trace: [],
                stats: {
                    kTested: [],
                    attempts: 0,
                    assignments: 0,
                    backtracks: 0,
                    conflictsRejected: 0,
                    traceTruncated: false,
                    durationMs: 0
                },
                verification: {
                    valid: true,
                    edgeViolations: [],
                    studentClashes: []
                }
            };
        }

        const startTime = typeof performance !== 'undefined' ? performance.now() : Date.now();
        const order = getVertexOrder(graph, ordering);
        const trace = [];
        const stats = {
            kTested: [],
            attempts: 0,
            assignments: 0,
            backtracks: 0,
            conflictsRejected: 0,
            traceTruncated: false,
            durationMs: 0
        };

        // If there are no edges, 1 slot suffices; if there is at least 1 edge, k=1 is guaranteed infeasible,
        // yet starting at k=1 (or recording k=1 failure cleanly) clearly demonstrates why 1 slot fails.
        let bestK = n;
        let bestColors = Array.from({ length: n }, (_, i) => i);

        for (let k = 1; k <= n; k++) {
            stats.kTested.push(k);
            if (trace.length < maxTraceSteps) {
                trace.push({
                    type: 'start-k',
                    k,
                    vertexIdx: -1,
                    color: -1,
                    conflictWith: -1,
                    colors: Array(n).fill(-1),
                    message: `Testing k = ${k} examination slot${k > 1 ? 's' : ''}...`
                });
            }

            const result = solveMColoring(graph, k, order, {
                useSymmetryBreaking,
                maxTraceSteps,
                trace,
                stats
            });

            if (result.feasible) {
                bestK = k;
                bestColors = result.colors;
                if (trace.length < maxTraceSteps) {
                    trace.push({
                        type: 'solved',
                        k,
                        vertexIdx: -1,
                        color: -1,
                        conflictWith: -1,
                        colors: bestColors.slice(),
                        message: `Minimum schedule found! χ(G) = ${k} slot${k > 1 ? 's' : ''}.`
                    });
                }
                break;
            } else if (trace.length < maxTraceSteps) {
                trace.push({
                    type: 'fail-k',
                    k,
                    vertexIdx: -1,
                    color: -1,
                    conflictWith: -1,
                    colors: Array(n).fill(-1),
                    message: `No valid coloring exists with k = ${k} slot${k > 1 ? 's' : ''}. Increasing k.`
                });
            }
        }

        const endTime = typeof performance !== 'undefined' ? performance.now() : Date.now();
        stats.durationMs = Math.max(0, Number((endTime - startTime).toFixed(2)));

        const slots = Array.from({ length: bestK }, (_, slotIdx) => ({
            slotIndex: slotIdx,
            subjects: []
        }));
        bestColors.forEach((slotIdx, subjIdx) => {
            if (slotIdx >= 0 && slotIdx < bestK) {
                slots[slotIdx].subjects.push(graph.subjects[subjIdx]);
            }
        });

        const verification = verifyTimetable(graph, bestColors, options.students || []);

        return {
            minSlots: bestK,
            colors: bestColors,
            slots,
            order,
            trace,
            stats,
            verification
        };
    }

    /**
     * Independently verify that no two adjacent subjects share a slot
     * and no student has two exams scheduled in the same slot.
     */
    function verifyTimetable(graph, colors, students) {
        const edgeViolations = [];
        for (const edge of graph.edges) {
            if (colors[edge.u] === undefined || colors[edge.u] < 0 || colors[edge.u] === colors[edge.v]) {
                edgeViolations.push({
                    u: graph.subjects[edge.u],
                    v: graph.subjects[edge.v],
                    slot: colors[edge.u]
                });
            }
        }

        const studentClashes = [];
        for (const student of (students || [])) {
            const bySlot = new Map();
            for (const subjId of (student.subjects || [])) {
                const idx = graph.idToIndex.get(subjId);
                if (idx === undefined) continue;
                const slot = colors[idx];
                if (!bySlot.has(slot)) bySlot.set(slot, []);
                bySlot.get(slot).push(graph.subjects[idx]);
            }
            for (const [slot, list] of bySlot.entries()) {
                if (list.length > 1) {
                    studentClashes.push({
                        student,
                        slot,
                        subjects: list
                    });
                }
            }
        }

        return {
            valid: edgeViolations.length === 0 && studentClashes.length === 0,
            edgeViolations,
            studentClashes
        };
    }

    return {
        buildConflictGraph,
        findMinimumExamSlots,
        verifyTimetable
    };
}));
