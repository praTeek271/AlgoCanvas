'use strict';
const { TraceBuilder, DsError, parseJson } = require('../lib/ds');

module.exports = {
  name: 'graph-bfs',
  inputKind: 'graph-object',
  structures: ['GRAPH', 'QUEUE'],
  description: 'Traverse a directed or undirected graph breadth-first with a queue.',
  sampleInput: '{"nodes":["A","B","C","D","E","F"],"edges":[{"from":"A","to":"B"},{"from":"A","to":"C"},{"from":"B","to":"D"},{"from":"B","to":"E"},{"from":"C","to":"E"},{"from":"E","to":"F"},{"from":"D","to":"A"}],"directed":true,"start":"A"}',

  parse(raw) {
    const input = parseJson(raw, 'Graph input');
    if (!Array.isArray(input.nodes) || input.nodes.length < 2 || input.nodes.length > 12) throw new DsError('Use 2–12 node IDs in "nodes".');
    if (input.nodes.some((id) => typeof id !== 'string' || !/^[A-Za-z0-9_-]{1,8}$/.test(id)) || new Set(input.nodes).size !== input.nodes.length) throw new DsError('Node IDs must be unique short strings.');
    if (!Array.isArray(input.edges) || input.edges.length > 30) throw new DsError('Use an "edges" array with at most 30 edges.');
    const ids = new Set(input.nodes);
    const edges = input.edges.map((edge, index) => {
      if (!edge || !ids.has(edge.from) || !ids.has(edge.to)) throw new DsError(`Edge ${index + 1} must connect known node IDs.`);
      return { from: edge.from, to: edge.to };
    });
    if (typeof input.directed !== 'undefined' && typeof input.directed !== 'boolean') throw new DsError('"directed" must be true or false.');
    if (!ids.has(input.start)) throw new DsError('"start" must be one of the node IDs.');
    return { nodes: input.nodes, edges, directed: input.directed !== false, start: input.start };
  },

  isFlawed(code) {
    return !/\bQueue\b/.test(String(code || '')) || !/\bvisited\b/i.test(String(code || ''));
  },

  run(input, { flawed = false } = {}) {
    const tb = new TraceBuilder({ space: 'O(V)', algorithm: 'breadth-first search' });
    const adjacency = new Map(input.nodes.map((id) => [id, []]));
    input.edges.forEach((edge, index) => {
      adjacency.get(edge.from).push({ node: edge.to, index });
      if (!input.directed) adjacency.get(edge.to).push({ node: edge.from, index });
    });
    const frontier = [input.start]; const discovered = new Set([input.start]); const visited = new Set();
    const edgeMarks = []; const order = [];

    const view = (current = null, next = null) => {
      tb.update('graph', {
        nodes: input.nodes.map((id) => ({ id, label: id, mark: id === current ? 'current' : id === next ? 'active' : visited.has(id) ? 'done' : undefined })),
        edges: input.edges.map((edge, index) => ({ ...edge, mark: edgeMarks[index] })),
        pointers: { current, next }
      });
      tb.update('frontier', { items: frontier.map((id) => ({ value: id, mark: id === current ? 'current' : 'active' })) });
    };
    const vars = (current = null, next = null) => ({ current, next, frontier: [...frontier], order: [...order] });

    tb.panel('graph', 'GRAPH', { title: 'graph', directed: input.directed, nodes: [], edges: [], pointers: {} });
    tb.panel('frontier', 'QUEUE', { title: 'frontier', items: [] });
    view();
    tb.step(6, 'START', `Begin at ${input.start}; mark it discovered and enqueue it.`, vars(), { stat: { label: 'DISCOVERED', value: discovered.size } });

    while (frontier.length) {
      const current = frontier.shift();
      if (visited.has(current)) {
        view();
        tb.step(11, 'SKIP_DUPLICATE', `${current} was already processed; skip this duplicate queue entry.`, vars(current), { stat: { label: 'VISITED', value: visited.size } });
        continue;
      }
      visited.add(current); order.push(current); view(current);
      tb.step(10, 'DEQUEUE', `Remove ${current} from the front of the queue and visit it.`, vars(current), { stat: { label: 'VISITED', value: visited.size } });

      for (const edge of adjacency.get(current)) {
        const next = edge.node;
        edgeMarks[edge.index] = 'current'; view(current, next);
        tb.step(14, 'SCAN_EDGE', `Follow the outgoing edge from ${current} to ${next}.`, vars(current, next), { stat: { label: 'QUEUE SIZE', value: frontier.length } });
        const alreadySeen = flawed ? visited.has(next) : discovered.has(next);
        if (alreadySeen) {
          edgeMarks[edge.index] = 'done'; view(current);
          tb.step(15, 'SKIP_SEEN', `${next} is already discovered, so do not enqueue it again.`, vars(current, next), { stat: { label: 'QUEUE SIZE', value: frontier.length } });
          continue;
        }
        discovered.add(next); frontier.push(next); edgeMarks[edge.index] = 'found'; view(current, next);
        tb.step(16, 'ENQUEUE', `Mark ${next} discovered and add it to the back of the queue.`, vars(current, next), { stat: { label: 'QUEUE SIZE', value: frontier.length } });
      }
      view();
      tb.step(19, 'FINISH_NODE', `All outgoing edges from ${current} have been checked.`, vars(current), { stat: { label: 'VISITED', value: visited.size } });
    }

    view();
    tb.step(22, 'COMPLETE', `Traversal complete. Visit order: ${order.join(' -> ')}.`, { order, reachable: order.length }, { stat: { label: 'REACHED', value: order.length } });
    return tb.trace({ result: order });
  }
};