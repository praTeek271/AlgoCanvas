'use strict';
const { TraceBuilder, DsError, parseJson } = require('../lib/ds');

module.exports = {
  name: 'rotate-array-k',
  inputKind: 'array-k',
  structures: ['ARRAY'],
  description: 'Rotate an array right by k positions using three in-place reversals.',
  sampleInput: '{"nums":[1,2,3,4,5,6,7],"k":3}',

  parse(raw) {
    const input = parseJson(raw, 'Input');
    if (!input || typeof input !== 'object' || Array.isArray(input) || !Array.isArray(input.nums) || input.nums.length < 1 || input.nums.length > 20 || input.nums.some((value) => !Number.isInteger(value))) throw new DsError('Use { "nums": [1-20 integers], "k": non-negative integer }.');
    if (!Number.isInteger(input.k) || input.k < 0) throw new DsError('"k" must be a non-negative integer.');
    return { nums: [...input.nums], k: input.k };
  },

  isFlawed(code) {
    const source = String(code || '');
    const fullReverse = source.indexOf('reverse(nums, 0, nums.length - 1)');
    const prefixReverse = source.indexOf('reverse(nums, 0, k - 1)');
    return fullReverse < 0 || prefixReverse < 0 || prefixReverse < fullReverse;
  },

  run({ nums, k }, { flawed = false } = {}) {
    const tb = new TraceBuilder({ space: 'O(1)', algorithm: 'three reversals', layout: 'row' });
    const values = [...nums]; const shift = k % values.length;
    const view = (left = null, right = null, marks = {}) => tb.update('nums', { values: [...values], pointers: { left, right }, marks });
    tb.panel('nums', 'ARRAY', { title: 'nums', values, pointers: {}, marks: {} });
    tb.step(3, 'NORMALIZE', `Rotate right by ${shift} position${shift === 1 ? '' : 's'} (k = ${k} modulo ${values.length}).`, { k, shift, length: values.length });

    const reverse = (start, end, label) => {
      let left = start; let right = end;
      while (left < right) {
        view(left, right, { [left]: 'current', [right]: 'active' });
        tb.step(10, 'COMPARE', `${label}: prepare to swap indices ${left} and ${right}.`, { left, right, shift });
        [values[left], values[right]] = [values[right], values[left]];
        view(left, right, { [left]: 'found', [right]: 'found' });
        tb.step(11, 'SWAP', `Swap the values at indices ${left} and ${right}.`, { left, right, shift }, { changed: ['nums'] });
        left += 1; right -= 1;
      }
      view();
      tb.step(12, 'REVERSE_DONE', `${label} is reversed.`, { start, end, shift });
    };

    if (shift > 0) {
      if (flawed) {
        reverse(0, shift - 1, 'Reverse the prefix');
        reverse(shift, values.length - 1, 'Reverse the suffix');
        reverse(0, values.length - 1, 'Reverse the whole array');
      } else {
        reverse(0, values.length - 1, 'Reverse the whole array');
        reverse(0, shift - 1, 'Reverse the first k values');
        reverse(shift, values.length - 1, 'Reverse the remaining values');
      }
    }
    view();
    tb.step(18, 'COMPLETE', `Rotated array: [${values.join(', ')}].`, { result: [...values], shift }, { stat: { label: 'SHIFT', value: shift } });
    return tb.trace({ result: [...values] });
  }
};