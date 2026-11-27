/**
 * Realistic Examination Datasets for Testing & Demonstrating Graph Coloring.
 */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory();
    } else {
        root.ExamPresets = factory();
    }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    const SLOT_PALETTE = [
        { name: 'Slot 1', color: '#4f46e5', soft: 'rgba(79, 70, 229, 0.14)', border: '#4338ca', text: '#ffffff' },
        { name: 'Slot 2', color: '#0ea5e9', soft: 'rgba(14, 165, 233, 0.15)', border: '#0284c7', text: '#ffffff' },
        { name: 'Slot 3', color: '#10b981', soft: 'rgba(16, 185, 129, 0.15)', border: '#059669', text: '#ffffff' },
        { name: 'Slot 4', color: '#f59e0b', soft: 'rgba(245, 158, 11, 0.16)', border: '#d97706', text: '#111827' },
        { name: 'Slot 5', color: '#ec4899', soft: 'rgba(236, 72, 153, 0.15)', border: '#db2777', text: '#ffffff' },
        { name: 'Slot 6', color: '#8b5cf6', soft: 'rgba(139, 92, 246, 0.15)', border: '#7c3aed', text: '#ffffff' },
        { name: 'Slot 7', color: '#ef4444', soft: 'rgba(239, 68, 68, 0.15)', border: '#dc2626', text: '#ffffff' },
        { name: 'Slot 8', color: '#14b8a6', soft: 'rgba(20, 184, 166, 0.15)', border: '#0d9488', text: '#ffffff' },
        { name: 'Slot 9', color: '#f97316', soft: 'rgba(249, 115, 22, 0.15)', border: '#ea580c', text: '#ffffff' },
        { name: 'Slot 10', color: '#6366f1', soft: 'rgba(99, 102, 241, 0.15)', border: '#4f46e5', text: '#ffffff' }
    ];

    const DEFAULT_SLOT_LABELS = [
        'Day 1 · Morning (09:00–12:00)',
        'Day 1 · Afternoon (14:00–17:00)',
        'Day 2 · Morning (09:00–12:00)',
        'Day 2 · Afternoon (14:00–17:00)',
        'Day 3 · Morning (09:00–12:00)',
        'Day 3 · Afternoon (14:00–17:00)',
        'Day 4 · Morning (09:00–12:00)',
        'Day 4 · Afternoon (14:00–17:00)',
        'Day 5 · Morning (09:00–12:00)',
        'Day 5 · Afternoon (14:00–17:00)'
    ];

    const PRESETS = {
        'cs-finals': {
            title: 'CS Department Finals',
            description: '8 Computer Science core and elective subjects with realistic student overlap.',
            subjects: [
                { id: 'CS301', code: 'CS301', name: 'Data Structures & Algorithms', department: 'CSE' },
                { id: 'CS302', code: 'CS302', name: 'Operating Systems', department: 'CSE' },
                { id: 'CS303', code: 'CS303', name: 'Database Management Systems', department: 'CSE' },
                { id: 'CS304', code: 'CS304', name: 'Computer Networks', department: 'CSE' },
                { id: 'CS305', code: 'CS305', name: 'Machine Learning', department: 'AI/DS' },
                { id: 'CS306', code: 'CS306', name: 'Compiler Design', department: 'CSE' },
                { id: 'MA201', code: 'MA201', name: 'Discrete Mathematics', department: 'Math' },
                { id: 'HS102', code: 'HS102', name: 'Engineering Economics', department: 'HSS' }
            ],
            students: [
                { id: 'S01', name: 'Aarav Sharma', subjects: ['CS301', 'CS302', 'MA201'] },
                { id: 'S02', name: 'Diya Patel', subjects: ['CS301', 'CS303', 'CS305'] },
                { id: 'S03', name: 'Rohan Verma', subjects: ['CS302', 'CS304', 'CS306'] },
                { id: 'S04', name: 'Meera Nair', subjects: ['CS303', 'CS304', 'HS102'] },
                { id: 'S05', name: 'Kabir Gupta', subjects: ['CS301', 'CS306'] },
                { id: 'S06', name: 'Ananya Iyer', subjects: ['CS302', 'CS305', 'MA201'] },
                { id: 'S07', name: 'Vikram Rao', subjects: ['CS305', 'CS306', 'HS102'] },
                { id: 'S08', name: 'Priya Singh', subjects: ['MA201', 'HS102'] },
                { id: 'S09', name: 'Siddharth Joshi', subjects: ['CS301', 'CS303', 'MA201'] },
                { id: 'S10', name: 'Neha Kulkarni', subjects: ['CS304', 'CS305'] }
            ],
            manualEdges: []
        },
        'university-multi': {
            title: 'University Multi-Branch',
            description: '10 subjects across CSE, ECE, Math, and Physics sharing interdisciplinary electives.',
            subjects: [
                { id: 'CS401', code: 'CS401', name: 'Artificial Intelligence', department: 'CSE' },
                { id: 'CS402', code: 'CS402', name: 'Distributed Systems', department: 'CSE' },
                { id: 'EC301', code: 'EC301', name: 'Digital Signal Processing', department: 'ECE' },
                { id: 'EC302', code: 'EC302', name: 'VLSI Design', department: 'ECE' },
                { id: 'MA301', code: 'MA301', name: 'Linear Algebra & Optimization', department: 'Math' },
                { id: 'PH201', code: 'PH201', name: 'Quantum Computing Intro', department: 'Physics' },
                { id: 'CS403', code: 'CS403', name: 'Cryptography & Security', department: 'CSE' },
                { id: 'EC303', code: 'EC303', name: 'Embedded Systems', department: 'ECE' },
                { id: 'DS202', code: 'DS202', name: 'Statistical Modeling', department: 'Data Sci' },
                { id: 'MG101', code: 'MG101', name: 'Tech Entrepreneurship', department: 'Mgmt' }
            ],
            students: [
                { id: 'U01', name: 'Arjun Mehta', subjects: ['CS401', 'CS402', 'MA301', 'DS202'] },
                { id: 'U02', name: 'Sneha Reddy', subjects: ['EC301', 'EC302', 'EC303', 'MA301'] },
                { id: 'U03', name: 'Devansh Kapoor', subjects: ['CS401', 'PH201', 'CS403'] },
                { id: 'U04', name: 'Ishita Das', subjects: ['EC301', 'CS401', 'DS202', 'MG101'] },
                { id: 'U05', name: 'Karan Malhotra', subjects: ['CS402', 'CS403', 'EC303'] },
                { id: 'U06', name: 'Tanvi Deshmukh', subjects: ['PH201', 'MA301', 'EC302'] },
                { id: 'U07', name: 'Nikhil Bansal', subjects: ['DS202', 'CS403', 'MG101'] },
                { id: 'U08', name: 'Riya Chatterjee', subjects: ['EC302', 'EC303', 'MG101'] },
                { id: 'U09', name: 'Aditya Menon', subjects: ['CS402', 'PH201', 'DS202'] }
            ],
            manualEdges: []
        },
        'clique-5': {
            title: 'Honors 5-Clique Challenge',
            description: 'Five subjects share an honors cohort, forcing χ(G) = 5 minimum examination slots.',
            subjects: [
                { id: 'HN501', code: 'HN501', name: 'Advanced Algorithms', department: 'Honors' },
                { id: 'HN502', code: 'HN502', name: 'Formal Verification', department: 'Honors' },
                { id: 'HN503', code: 'HN503', name: 'Deep Learning Theory', department: 'Honors' },
                { id: 'HN504', code: 'HN504', name: 'Parallel Computing', department: 'Honors' },
                { id: 'HN505', code: 'HN505', name: 'Information Theory', department: 'Honors' },
                { id: 'GE101', code: 'GE101', name: 'Technical Writing', department: 'General' }
            ],
            students: [
                { id: 'H01', name: 'Zoya Khan (Honors)', subjects: ['HN501', 'HN502', 'HN503', 'HN504', 'HN505'] },
                { id: 'H02', name: 'Pranav Sethi', subjects: ['HN501', 'GE101'] },
                { id: 'H03', name: 'Lavanya Krishnan', subjects: ['HN503', 'GE101'] }
            ],
            manualEdges: []
        },
        'bipartite-split': {
            title: '2-Slot Bipartite Schedule',
            description: 'Odd-cycle-free conflict graph showing how 6 subjects collapse into just 2 slots.',
            subjects: [
                { id: 'S101', code: 'S101', name: 'Calculus I', department: 'Math' },
                { id: 'S102', code: 'S102', name: 'Physics I', department: 'Physics' },
                { id: 'S103', code: 'S103', name: 'Chemistry I', department: 'Chem' },
                { id: 'S201', code: 'S201', name: 'Programming Lab', department: 'CSE' },
                { id: 'S202', code: 'S202', name: 'Digital Logic', department: 'ECE' },
                { id: 'S203', code: 'S203', name: 'Engineering Graphics', department: 'Mech' }
            ],
            students: [
                { id: 'B01', name: 'Student Group A', subjects: ['S101', 'S201'] },
                { id: 'B02', name: 'Student Group B', subjects: ['S101', 'S202'] },
                { id: 'B03', name: 'Student Group C', subjects: ['S102', 'S202'] },
                { id: 'B04', name: 'Student Group D', subjects: ['S102', 'S203'] },
                { id: 'B05', name: 'Student Group E', subjects: ['S103', 'S203'] },
                { id: 'B06', name: 'Student Group F', subjects: ['S103', 'S201'] }
            ],
            manualEdges: []
        }
    };

    return {
        SLOT_PALETTE,
        DEFAULT_SLOT_LABELS,
        PRESETS
    };
}));
