# Project 8: Exam Timetable Generation Using Graph Coloring

An interactive web application that generates conflict-free examination timetables with the **minimum possible number of time slots** using **Backtracking Graph Coloring**.

## Problem Formulation

- **Vertices ($V$):** Subjects / examinations.
- **Edges ($E$):** Undirected conflict edges between any two subjects that share at least one enrolled student (plus optional manual constraints).
- **Colors:** Examination time slots (`Slot 1`, `Slot 2`, ..., `Slot k`).
- **Goal:** Find the chromatic number $\chi(G)$ — the smallest integer $k$ for which a valid coloring exists with $\text{color}(u) \neq \text{color}(v)$ for every edge $(u, v) \in E$.

## How the Algorithm Works

1. Builds the undirected conflict graph $G = (V, E)$ from student enrollments and manual edges.
2. Iterates $k = 1, 2, \dots, |V|$ using recursive **Backtracking `m-Coloring`** (`solveMColoring`), returning on the first feasible $k$ so the solution is guaranteed optimal ($\chi(G)$).
3. Supports **Degree-Descending (Welsh-Powell)** vertex ordering and canonical color symmetry breaking to prune search branches while preserving exactness.
4. Independently verifies every edge and every student's personal exam schedule for zero clashes.

## Files

- `index.html` — Application markup and layout
- `styles.css` — Responsive light/dark UI and print timetable styling
- `graphColoring.js` — Graph builder, Backtracking `m-Coloring` solver, execution tracer, and clash verifier
- `presets.js` — Sample examination datasets and slot color palette
- `app.js` — Interactive SVG conflict graph, trace playback, timetable/matrix/student editors, and CSV/JSON export
- `tests.js` — Node.js unit test suite for presets and classic graph theory cases ($C_5$, $K_5$, Petersen graph)

## Running Locally

Open `index.html` directly in a browser, or start a local static server:

```powershell
python -m http.server 4173
```

Run the algorithm test suite:

```powershell
node tests.js
```
