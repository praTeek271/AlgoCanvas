'use strict';
const { TraceBuilder, DsError, parseJson } = require('../lib/ds');

const FOUR_WAY = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const EIGHT_WAY = [...FOUR_WAY, [1, 1], [1, -1], [-1, 1], [-1, -1]];

module.exports = {
  name: 'number-of-islands',
  inputKind: 'binary-grid',
  structures: ['GRID', 'QUEUE'],
  description: 'Count four-directionally connected land regions with breadth-first flood fill.',
  sampleInput: '{"grid":[["1","1","0","0"],["1","0","0","1"],["0","0","1","0"]]}',

  parse(raw) {
    const input = parseJson(raw, 'Grid input');
    if (!input || typeof input !== 'object' || Array.isArray(input) || !Array.isArray(input.grid) || input.grid.length < 1 || input.grid.length > 10 || !Array.isArray(input.grid[0]) || input.grid[0].length < 1 || input.grid[0].length > 10) throw new DsError('Use a non-empty grid with at most 10 rows and 10 columns.');
    const columns = input.grid[0].length;
    if (input.grid.some((row) => !Array.isArray(row) || row.length !== columns || row.some((cell) => cell !== '0' && cell !== '1'))) throw new DsError('Every grid row must have the same length and contain only "0" or "1".');
    return input.grid.map((row) => [...row]);
  },

  isFlawed(code) {
    return /eightDirections|eightNeighbors|diagonal/i.test(String(code || ''));
  },

  run(grid, { flawed = false } = {}) {
    const tb = new TraceBuilder({ space: 'O(rows x columns)', algorithm: 'four-directional flood fill' });
    const rows = grid.length; const columns = grid[0].length;
    const visited = new Set(); const queue = []; let islands = 0;
    const key = (row, column) => `${row},${column}`;
    const view = (current = null, next = null) => {
      const marks = {};
      grid.forEach((line, row) => line.forEach((cell, column) => {
        const id = key(row, column);
        if (cell === '0') marks[id] = 'muted';
        else if (visited.has(id)) marks[id] = 'done';
        if (queue.some((point) => point[0] === row && point[1] === column)) marks[id] = 'active';
      }));
      if (current) marks[key(...current)] = 'current';
      if (next && grid[next[0]]?.[next[1]] === '1' && !visited.has(key(...next))) marks[key(...next)] = 'found';
      const validPosition = (point) => point && point[0] >= 0 && point[0] < rows && point[1] >= 0 && point[1] < columns;
      tb.update('grid', { marks, pointers: { current, next: validPosition(next) ? next : null } });
      tb.update('frontier', { items: queue.map(([row, column]) => ({ value: `(${row},${column})`, mark: 'active' })) });
    };
    const stat = () => ({ label: 'ISLANDS', value: islands });
    tb.panel('grid', 'GRID', { title: 'land and water', cells: grid, marks: {}, pointers: {} });
    tb.panel('frontier', 'QUEUE', { title: 'flood-fill frontier', items: [] });
    tb.step(4, 'START', 'Scan the grid; each unseen land cell begins one island flood fill.', { islands }, { stat: stat() });

    for (let row = 0; row < rows; row += 1) {
      for (let column = 0; column < columns; column += 1) {
        const startKey = key(row, column);
        view([row, column]);
        tb.step(6, 'SCAN_CELL', `Inspect cell (${row},${column}).`, { row, column, islands }, { stat: stat() });
        if (grid[row][column] === '0' || visited.has(startKey)) continue;

        islands += 1; visited.add(startKey); queue.push([row, column]); view();
        tb.step(9, 'NEW_ISLAND', `Unvisited land at (${row},${column}) starts island ${islands}.`, { row, column, islands }, { stat: stat() });
        while (queue.length) {
          const current = queue.shift(); view(current);
          tb.step(12, 'DEQUEUE', `Explore land cell (${current.join(',')}).`, { row: current[0], column: current[1], islands }, { stat: stat() });
          for (const [rowDelta, columnDelta] of (flawed ? EIGHT_WAY : FOUR_WAY)) {
            const next = [current[0] + rowDelta, current[1] + columnDelta]; view(current, next);
            if (next[0] < 0 || next[0] >= rows || next[1] < 0 || next[1] >= columns) {
              tb.step(15, 'OUT_OF_BOUNDS', `Neighbor (${next.join(',')}) is outside the grid.`, { current, next, islands }, { stat: stat() });
              continue;
            }
            const nextKey = key(...next);
            if (grid[next[0]][next[1]] === '0' || visited.has(nextKey)) {
              tb.step(16, 'SKIP_CELL', `Neighbor (${next.join(',')}) is water or already discovered.`, { current, next, islands }, { stat: stat() });
              continue;
            }
            visited.add(nextKey); queue.push(next); view(current, next);
            tb.step(17, 'ADD_TO_FRONTIER', `Add connected land cell (${next.join(',')}) to the queue.`, { current, next, islands }, { stat: stat() });
          }
          view();
          tb.step(19, 'FINISH_CELL', `All neighbors of (${current.join(',')}) have been checked.`, { current, islands }, { stat: stat() });
        }
      }
    }
    view();
    tb.step(23, 'COMPLETE', `The grid contains ${islands} island${islands === 1 ? '' : 's'}.`, { islands }, { stat: stat() });
    return tb.trace({ result: islands });
  }
};