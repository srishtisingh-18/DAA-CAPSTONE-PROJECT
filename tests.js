const assert = require('assert');
const { buildConflictGraph, findMinimumExamSlots, verifyTimetable } = require('./graphColoring.js');
const { PRESETS } = require('./presets.js');

function testPresets() {
    for (const [key, preset] of Object.entries(PRESETS)) {
        const graph = buildConflictGraph(preset.subjects, preset.students, preset.manualEdges);
        const solA = findMinimumExamSlots(graph, {
            ordering: 'degree-desc',
            useSymmetryBreaking: true,
            students: preset.students
        });
        const solB = findMinimumExamSlots(graph, {
            ordering: 'input',
            useSymmetryBreaking: false,
            students: preset.students
        });

        assert.strictEqual(solA.verification.valid, true, `${key} (degree-desc) should have 0 clashes`);
        assert.strictEqual(solB.verification.valid, true, `${key} (input) should have 0 clashes`);
        assert.strictEqual(
            solA.minSlots,
            solB.minSlots,
            `${key}: both exact solvers must agree on chromatic number (${solA.minSlots} vs ${solB.minSlots})`
        );
        console.log(`PASS preset "${key}": |V|=${graph.subjects.length}, |E|=${graph.edges.length}, chi(G)=${solA.minSlots}`);
    }
}

function testKnownGraphs() {
    // 1. Empty graph
    const g0 = buildConflictGraph([], [], []);
    const s0 = findMinimumExamSlots(g0);
    assert.strictEqual(s0.minSlots, 0);

    // 2. Edgeless graph -> 1 slot
    const subs4 = ['A', 'B', 'C', 'D'].map((id) => ({ id, code: id, name: id }));
    const g1 = buildConflictGraph(subs4, [], []);
    const s1 = findMinimumExamSlots(g1);
    assert.strictEqual(s1.minSlots, 1);

    // 3. Odd cycle C5 -> chi = 3
    const subs5 = ['A', 'B', 'C', 'D', 'E'].map((id) => ({ id, code: id, name: id }));
    const c5Edges = [['A', 'B'], ['B', 'C'], ['C', 'D'], ['D', 'E'], ['E', 'A']];
    const gC5 = buildConflictGraph(subs5, [], c5Edges);
    const sC5 = findMinimumExamSlots(gC5);
    assert.strictEqual(sC5.minSlots, 3);
    assert.strictEqual(verifyTimetable(gC5, sC5.colors, []).valid, true);

    // 4. Complete graph K5 -> chi = 5
    const k5Edges = [];
    for (let i = 0; i < 5; i++) {
        for (let j = i + 1; j < 5; j++) {
            k5Edges.push([subs5[i].id, subs5[j].id]);
        }
    }
    const gK5 = buildConflictGraph(subs5, [], k5Edges);
    const sK5 = findMinimumExamSlots(gK5);
    assert.strictEqual(sK5.minSlots, 5);

    // 5. Petersen graph (10 vertices, 15 edges, chi = 3)
    const pSubs = Array.from({ length: 10 }, (_, i) => ({ id: `P${i}`, code: `P${i}`, name: `P${i}` }));
    const pEdges = [
        ['P0', 'P1'], ['P1', 'P2'], ['P2', 'P3'], ['P3', 'P4'], ['P4', 'P0'],
        ['P5', 'P7'], ['P7', 'P9'], ['P9', 'P6'], ['P6', 'P8'], ['P8', 'P5'],
        ['P0', 'P5'], ['P1', 'P6'], ['P2', 'P7'], ['P3', 'P8'], ['P4', 'P9']
    ];
    const gPet = buildConflictGraph(pSubs, [], pEdges);
    const sPet = findMinimumExamSlots(gPet);
    assert.strictEqual(sPet.minSlots, 3);
    assert.strictEqual(verifyTimetable(gPet, sPet.colors, []).valid, true);

    console.log('PASS known graph theory cases (Empty, Edgeless, C5, K5, Petersen)');
}

testPresets();
testKnownGraphs();
console.log('All tests passed!');
