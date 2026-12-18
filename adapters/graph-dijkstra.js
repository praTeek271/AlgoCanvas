'use strict';
const { TraceBuilder, DsError, parseJson } = require('../lib/ds');

module.exports = {
  name: 'graph-dijkstra',
  inputKind: 'graph-object',
  structures: ['GRAPH', 'HASHMAP'],
  description: 'Find shortest weighted paths from a start node using Dijkstra’s algorithm.',
  sampleInput: '{"nodes":["A","B","C","D","E","F"],"edges":[{"from":"A","to":"B","weight":4},{"from":"A","to":"C","weight":1},{"from":"C","to":"B","weight":2},{"from":"B","to":"D","weight":1},{"from":"C","to":"D","weight":5},{"from":"D","to":"E","weight":2},{"from":"E","to":"F","weight":1},{"from":"B","to":"F","weight":12}],"directed":true,"start":"A","target":"F"}',

  parse(raw) {
    const input = parseJson(raw, 'Graph input');
    if (!Array.isArray(input.nodes) || input.nodes.length < 2 || input.nodes.length > 12) throw new DsError('Use 2–12 node IDs in "nodes".');
    if (input.nodes.some((id) => typeof id !== 'string' || !/^[A-Za-z0-9_-]{1,8}$/.test(id)) || new Set(input.nodes).size !== input.nodes.length) throw new DsError('Node IDs must be unique short strings.');
    if (!Array.isArray(input.edges) || input.edges.length > 30) throw new DsError('Use an "edges" array with at most 30 edges.');
    const ids = new Set(input.nodes);
    const edges = input.edges.map((edge, index) => {
      if (!edge || !ids.has(edge.from) || !ids.has(edge.to)) throw new DsError(`Edge ${index + 1} must connect known node IDs.`);
      if (!Number.isFinite(edge.weight) || edge.weight < 0) throw new DsError(`Edge ${index + 1} needs a non-negative numeric weight.`);
      return { from: edge.from, to: edge.to, weight: edge.weight };
    });
    if (typeof input.directed !== 'undefined' && typeof input.directed !== 'boolean') throw new DsError('"directed" must be true or false.');
    if (!ids.has(input.start) || !ids.has(input.target)) throw new DsError('"start" and "target" must be node IDs.');
    return { nodes: input.nodes, edges, directed: input.directed !== false, start: input.start, target: input.target };
  },

  isFlawed(code) {
    const source = String(code || '');
    return !/\bdistance\b/i.test(source) || !/\bsettled\b/i.test(source) || !/\bMAX_VALUE\b/.test(source);
  },

  run(input, { flawed = false } = {}) {
    const tb = new TraceBuilder({ space: 'O(V)', algorithm: 'Dijkstra shortest paths with a linear minimum scan' });
    const adjacency = new Map(input.nodes.map((id) => [id, []]));
    input.edges.forEach((edge, index) => {
      adjacency.get(edge.from).push({ node: edge.to, weight: edge.weight, index });
      if (!input.directed) adjacency.get(edge.to).push({ node: edge.from, weight: edge.weight, index });
    });
    const distance = new Map(input.nodes.map((id) => [id, Infinity]));
    const parent = new Map(); const settled = new Set(); const edgeMarks = [];
    distance.set(input.start, 0);

    const display = (id) => Number.isFinite(distance.get(id)) ? distance.get(id) : '∞';
    const view = (current = null, next = null) => {
      tb.update('graph', {
        nodes: input.nodes.map((id) => ({ id, label: `${id}:${display(id)}`, mark: id === current ? 'current' : id === next ? 'active' : settled.has(id) ? 'done' : undefined })),
        edges: input.edges.map((edge, index) => ({ ...edge, mark: edgeMarks[index] })),
        pointers: { current, next }
      });
      tb.update('distances', { entries: input.nodes.map((id) => ({ key: id, value: display(id), mark: id === current ? 'current' : settled.has(id) ? 'done' : undefined })) });
    };
    const vars = (current = null, next = null) => ({ current, next, distances: Object.fromEntries(input.nodes.map((id) => [id, display(id)])), settled: [...settled] });

    tb.panel('graph', 'GRAPH', { title: 'weighted graph', directed: input.directed, nodes: [], edges: [], pointers: {} });
    tb.panel('distances', 'HASHMAP', { title: 'best distances', entries: [] });
    view();
    tb.step(8, 'INITIALIZE', `Set the distance to ${input.start} to 0; all other distances start at infinity.`, vars(), { stat: { label: 'SETTLED', value: 0 } });

    while (true) {
      let current = null; let best = Infinity;
      for (const node of input.nodes) {
        if (!settled.has(node) && distance.get(node) < best) { current = node; best = distance.get(node); }
      }
      if (current === null) break;
      settled.add(current); view(current);
      tb.step(12, 'SELECT_MIN', `Choose the unsettled node ${current} with the smallest known distance, ${best}.`, vars(current), { stat: { label: 'SETTLED', value: settled.size } });

      for (const edge of adjacency.get(current)) {
        const next = edge.node;
        edgeMarks[edge.index] = 'current'; view(current, next);
        tb.step(17, 'CHECK_EDGE', `Check ${current} -> ${next} with weight ${edge.weight}.`, vars(current, next), { stat: { label: 'SETTLED', value: settled.size } });
        if (settled.has(next)) {
          edgeMarks[edge.index] = 'done'; view(current);
          tb.step(18, 'SKIP_SETTLED', `${next} is already settled, so its shortest distance cannot improve.`, vars(current, next), { stat: { label: 'SETTLED', value: settled.size } });
          continue;
        }
        const candidate = best + (flawed ? 1 : edge.weight);
        if (candidate < distance.get(next)) {
          distance.set(next, candidate); parent.set(next, current); edgeMarks[edge.index] = 'found'; view(current, next);
          tb.step(19, 'RELAX', `Update ${next}: ${candidate} is shorter than its previous distance.`, { ...vars(current, next), candidate }, { stat: { label: 'UPDATED', value: [...distance.values()].filter(Number.isFinite).length } });
        } else {
          edgeMarks[edge.index] = 'done'; view(current, next);
          tb.step(20, 'KEEP_DISTANCE', `Keep ${display(next)} for ${next}; this route is not shorter.`, { ...vars(current, next), candidate }, { stat: { label: 'UPDATED', value: [...distance.values()].filter(Number.isFinite).length } });
        }
      }
    }

    const path = [];
    if (Number.isFinite(distance.get(input.target))) {
      let node = input.target;
      while (node !== undefined) { path.unshift(node); if (node === input.start) break; node = parent.get(node); }
      if (path[0] !== input.start) path.length = 0;
    }
    view();
    const result = { distance: display(input.target), path };
    tb.step(24, 'COMPLETE', path.length ? `Shortest path: ${path.join(' -> ')} (total weight ${display(input.target)}).` : `${input.target} is unreachable from ${input.start}.`, { ...vars(), target: input.target, result }, { stat: { label: 'PATH COST', value: display(input.target) } });
    return tb.trace({ result });
  }
};