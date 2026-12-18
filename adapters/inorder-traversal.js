'use strict';
const { TraceBuilder, DsError, parseJson } = require('../lib/ds');

module.exports = {
  name: 'inorder-traversal',
  inputKind: 'level-order-tree',
  structures: ['TREE', 'STACK'],
  description: 'Recursively visit the left subtree, node, then right subtree.',
  sampleInput: '{"tree":[4,2,6,1,3,5,7]}',

  parse(raw) {
    const input = parseJson(raw, 'Tree input');
    if (!input || typeof input !== 'object' || Array.isArray(input) || !Array.isArray(input.tree) || input.tree.length < 1 || input.tree.length > 31 || input.tree.some((value) => value !== null && !Number.isInteger(value))) throw new DsError('Use { "tree": [integer or null, ...] } with at most 31 entries.');
    if (input.tree[0] === null) throw new DsError('The tree root cannot be null.');
    for (let index = 1; index < input.tree.length; index += 1) {
      if (input.tree[index] !== null && input.tree[Math.floor((index - 1) / 2)] === null) throw new DsError(`Tree entry ${index} has no parent.`);
    }
    return input.tree;
  },

  isFlawed(code) {
    const source = String(code || '');
    const leftAt = source.indexOf('traverse(node.left'); const addAt = source.indexOf('order.add(node.val');
    return leftAt < 0 || addAt < 0 || addAt < leftAt;
  },

  run(values, { flawed = false } = {}) {
    const tb = new TraceBuilder({ space: 'O(h)', algorithm: 'recursive inorder traversal' });
    const nodes = values.flatMap((value, index) => value === null ? [] : [{
      id: index, value,
      left: values[2 * index + 1] !== undefined && values[2 * index + 1] !== null ? 2 * index + 1 : null,
      right: values[2 * index + 2] !== undefined && values[2 * index + 2] !== null ? 2 * index + 2 : null
    }]);
    const byId = new Map(nodes.map((node) => [node.id, node]));
    const order = []; const calls = []; const visited = new Set();
    const view = (current = null) => {
      tb.update('tree', { nodes: nodes.map((node) => ({ ...node, mark: node.id === current ? 'current' : visited.has(node.id) ? 'done' : undefined })), root: 0, pointers: { current } });
      tb.update('calls', { items: calls.map((call, index) => ({ value: `inorder(${call.value})`, mark: index === calls.length - 1 ? 'current' : undefined })) });
    };
    tb.panel('tree', 'TREE', { title: 'tree', nodes, root: 0, pointers: {} });
    tb.panel('calls', 'STACK', { title: 'recursive calls', items: [] });
    tb.step(3, 'START', 'Begin a recursive inorder traversal at the root.', { order: [] });

    function visit(id) {
      if (id === null || !byId.has(id)) {
        view(calls.length ? calls[calls.length - 1].id : null);
        tb.step(12, 'BASE_CASE', 'A null child has no subtree to visit; return to its caller.', { order: [...order] });
        return;
      }
      const node = byId.get(id); calls.push({ id, value: node.value }); view(id);
      tb.step(5, 'CALL', `Enter inorder(${node.value}) and save this call on the stack.`, { node: node.value, order: [...order] });
      if (flawed) { order.push(node.value); visited.add(id); view(id); tb.step(8, 'VISIT', `Visit ${node.value} before its left subtree (preorder mistake).`, { node: node.value, order: [...order] }); }
      view(id); tb.step(6, 'LEFT', `Recurse into the left child of ${node.value}.`, { node: node.value, order: [...order] });
      visit(node.left);
      if (!flawed) { order.push(node.value); visited.add(id); view(id); tb.step(8, 'VISIT', `Add ${node.value} after finishing its left subtree.`, { node: node.value, order: [...order] }); }
      view(id); tb.step(9, 'RIGHT', `Recurse into the right child of ${node.value}.`, { node: node.value, order: [...order] });
      visit(node.right);
      calls.pop(); view(calls.length ? calls[calls.length - 1].id : null);
      tb.step(11, 'RETURN', `Return from inorder(${node.value}).`, { node: node.value, order: [...order] });
    }

    visit(0);
    tb.step(14, 'COMPLETE', `Inorder order: ${order.join(', ')}.`, { order }, { stat: { label: 'VISITED', value: order.length } });
    return tb.trace({ result: order });
  }
};