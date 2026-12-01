const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const React = require('react');
const babel = require('@babel/core');
const { code } = babel.transformSync(fs.readFileSync(path.join(__dirname, '../src/screens/AdminScreen.jsx'), 'utf8'), {
  configFile: false, babelrc: false, plugins: ['@babel/plugin-transform-react-jsx', '@babel/plugin-transform-modules-commonjs'],
});
function render(width, rentals, status = 'AVAILABLE') {
  const module = { exports: {} };
  new Function('require', 'module', 'exports', code)(name => {
    if (name === 'react') return { __esModule: true, default: React, useState: value => [value, () => {}], useRef: value => ({ current: value }), useReducer: (_fn, value) => [value, () => {}], useEffect: () => {} };
    if (name === 'react-native') return { Platform: { OS: 'web' }, useWindowDimensions: () => ({ width }), ...Object.fromEntries(['View', 'Text', 'TextInput', 'ScrollView', 'Pressable'].map(type => [type, type])) };
    if (name === '../components/ui') return Object.fromEntries(['Heading', 'Panel', 'Badge', 'Button', 'Icon', 'Dialog', 'Notice'].map(type => [type, type]));
    if (name === '../api') return { requestKey: () => 'local-test-key' };
    if (name.endsWith('.cjs')) return require(path.resolve(__dirname, '../src/screens', name));
    return { __esModule: true, default: name };
  }, module, module.exports);
  return module.exports.default({ servers: [{ id: 3, name: 'pve07', categoryId: 2, cpu: 'CPU', ram: '4GB', gpu: 'GPU', status, reservationAllowed: true }], categories: [{ id: 2, name: 'GPU' }], rentals, api: {} });
}
function nodes(node) {
  if (Array.isArray(node)) return node.flatMap(nodes);
  return React.isValidElement(node) ? [node, ...nodes(node.props.children)] : [];
}
function text(node) {
  if (Array.isArray(node)) return node.map(text).join('');
  return React.isValidElement(node) ? text(node.props.children) : typeof node === 'string' ? node : '';
}
test('server row exposes only maintenance and eligible force-return actions on desktop and mobile', () => {
  for (const width of [1440, 390]) for (const status of ['RESERVED', 'ACTIVE', 'RETURNING', 'RETURNED']) {
    const tree = nodes(render(width, [{ id: 25, serverId: 3, memberId: 178, status, contractStart: '2026-12-23T08:00:00+09:00', contractEnd: '2026-12-30T15:00:00+09:00' }]));
    const actions = tree.find(node => node.props.testID === 'server-actions-3');
    const labels = nodes(actions).filter(node => node.type === 'Button').map(text);
    assert.deepEqual(labels, ['RESERVED', 'ACTIVE'].includes(status) ? ['강제 회수', '점검'] : ['점검']);
    assert.equal(tree.some(node => node.type === '../components/AdminImmediateRental'), false);
    assert.equal(tree.some(node => node.type === '../components/RentalProgress'), false);
  }
});
test('maintenance action still becomes maintenance release without any rental', () => {
  const tree = nodes(render(1440, [], 'MAINTENANCE'));
  const actions = tree.find(node => node.props.testID === 'server-actions-3');
  assert.deepEqual(nodes(actions).filter(node => node.type === 'Button').map(text), ['점검 해제']);
});
