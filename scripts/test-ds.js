'use strict';
/*
 * Checks the data-structure framework. Run:  node scripts/test-ds.js
 *  - every adapter in adapters/ runs (canonical + flawed) and yields valid frames
 *  - every structure example validates and renders
 *  - the example adapters (files starting with "_") also pass
 */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const ds = require('../lib/ds');
const viz = require('../public/ds-components.js');

const dir = path.join(__dirname, '..', 'adapters');
const { adapters, diagnostics } = ds.loadDsAdapters(dir);
assert.strictEqual(diagnostics.length, 0, `adapter problems: ${JSON.stringify(diagnostics)}`);

const all = [...adapters.values()];
for (const file of fs.readdirSync(dir).filter((n) => n.startsWith('_') && n.endsWith('.js'))) all.push(require(path.join(dir, file)));
for (const adapter of all) {
  assert.ok(adapter.sampleInput, `${adapter.name}: add a "sampleInput" so it can be tested`);
  const input = adapter.parse(adapter.sampleInput);
  for (const flawed of [false, true]) {
    const trace = ds.runAdapter(adapter, input, { flawed });
    ds.validateTrace(trace).forEach((p) => assert.fail(`${adapter.name}: ${p.message}`));
    trace.frames.forEach((frame) => assert.ok(viz.render(frame.structureState).includes('ds-composite')));
  }
  console.log(`✓ adapter ${adapter.name}`);
}
const graphBfs = adapters.get('graph-bfs');
const graphBfsTrace = ds.runAdapter(graphBfs, graphBfs.parse(graphBfs.sampleInput));
assert.deepStrictEqual(graphBfsTrace.metrics.result, ['A', 'B', 'C', 'D', 'E', 'F'], 'graph BFS should visit each reachable node once in queue order');
const graphDijkstra = adapters.get('graph-dijkstra');
const graphDijkstraTrace = ds.runAdapter(graphDijkstra, graphDijkstra.parse(graphDijkstra.sampleInput));
assert.deepStrictEqual(graphDijkstraTrace.metrics.result, { distance: 7, path: ['A', 'C', 'B', 'D', 'E', 'F'] }, 'Dijkstra should return the minimum weighted path');
const expectedResults = {
  'two-sum': [0, 1],
  'inorder-traversal': [1, 2, 3, 4, 5, 6, 7],
  'number-of-islands': 3,
  'climbing-stairs': 8,
  'rotate-array-k': [5, 6, 7, 1, 2, 3, 4]
};
for (const [name, expected] of Object.entries(expectedResults)) {
  const adapter = adapters.get(name);
  const trace = ds.runAdapter(adapter, adapter.parse(adapter.sampleInput));
  assert.deepStrictEqual(trace.metrics.result, expected, `${name} should return its expected sample result`);
}
for (const name of ['two-sum', 'inorder-traversal', 'number-of-islands', 'rotate-array-k']) {
  assert.throws(() => adapters.get(name).parse('null'), (error) => error.userError === true, `${name} should reject a non-object JSON input as a user error`);
}
for (const [type, spec] of Object.entries(ds.STRUCTURES)) {
  const panel = { id: type.toLowerCase(), type, ...spec.example };
  assert.deepStrictEqual(ds.validatePanel(panel, type), [], `${type} example invalid`);
  const html = viz.render({ type: 'COMPOSITE', panels: [panel] });
  assert.ok(html.includes(`ds-panel-${type.toLowerCase()}`), `${type} did not render`);
  console.log(`✓ structure ${type}`);
}
assert.ok(ds.validatePanel({ id: 'x', type: 'STACK', items: [{ value: 1, mark: 'nope' }] }, 'p').length, 'bad highlight should be rejected');
assert.ok(ds.validatePanel({ id: 'x', type: 'GRAPH', nodes: [{ id: 'A' }], edges: [{ from: 'A', to: 'Z' }] }, 'p').length, 'dangling edge should be rejected');
const pointerGraph = { id: 'g', type: 'GRAPH', nodes: [{ id: 'A' }, { id: 'B' }], edges: [{ from: 'A', to: 'B' }], pointers: { current: 'A', next: 'B' } };
assert.deepStrictEqual(ds.validatePanel(pointerGraph, 'p'), [], 'graph pointers should reference existing nodes');
const pointerMarkup = viz.panelMarkup(pointerGraph);
assert.ok(pointerMarkup.includes('>current</text>') && pointerMarkup.includes('>next</text>') && (pointerMarkup.match(/ds-gptr-arrow/g) || []).length === 2, 'graph pointers should render separate labeled arrows');
assert.ok(ds.validatePanel({ ...pointerGraph, pointers: { current: 'missing' } }, 'p').length, 'unknown graph pointer targets should be rejected');
console.log('All data-structure checks passed.');
