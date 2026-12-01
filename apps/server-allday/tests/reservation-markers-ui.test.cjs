const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const React = require('react');
const babel = require('@babel/core');
const domain = require('../src/domain.cjs');
const { code } = babel.transformSync(fs.readFileSync(path.join(__dirname, '../src/components/ReservationDialog.jsx'), 'utf8'), {
  configFile: false, babelrc: false, plugins: ['@babel/plugin-transform-react-jsx', '@babel/plugin-transform-modules-commonjs'],
});
function render(width, blocked) {
  const module = { exports: {} };
  new Function('require', 'module', 'exports', code)(name => {
    if (name === 'react') return { __esModule: true, default: React, useState: initial => [Array.isArray(initial) ? blocked : initial === true ? false : typeof initial === 'function' ? initial() : initial, () => {}], useRef: value => ({ current: value }), useEffect: () => {} };
    if (name === 'react-native') return { Platform: { OS: 'web' }, useWindowDimensions: () => ({ width }), ...Object.fromEntries(['View', 'Text', 'Pressable', 'TextInput', 'ActivityIndicator'].map(type => [type, type])) };
    if (name === './ui') return Object.fromEntries(['Button', 'Dialog', 'Icon', 'Notice', 'Panel'].map(type => [type, type]));
    if (name === '../domain.cjs') return domain;
    return { requestKey: () => 'test-key' };
  }, module, module.exports);
  return module.exports.default({ server: { id: 3, name: 'pve07', status: 'AVAILABLE', reservationAllowed: true }, api: {} });
}
function nodes(node) {
  if (Array.isArray(node)) return node.flatMap(nodes);
  return React.isValidElement(node) ? [node, ...nodes(node.props.children)] : [];
}
const colored = (node, color) => nodes(node).filter(item => item.props.className?.split(' ').includes(color));
for (const width of [1440, 390]) test(`long bookings use a small purple dot without a filled date circle at ${width}px`, () => {
  const start = domain.addDays(domain.seoulDay(), 3);
  const end = domain.addDays(start, 2);
  const morning = domain.addDays(start, 3);
  const afternoon = domain.addDays(start, 4);
  const tree = nodes(render(width, [...domain.makeSlots(start, end, 'LONG_TERM'), ...domain.makeSlots(morning, morning, 'MORNING'), ...domain.makeSlots(afternoon, afternoon, 'AFTERNOON')]));
  for (let day = start; day <= end; day = domain.addDays(day, 1)) {
    const cell = tree.find(node => node.props.accessibilityLabel === `${day} 장기 대여 예약 선택 불가`);
    assert.ok(cell);
    assert.equal(cell.props.disabled, true);
    const dots = colored(cell, 'bg-purple-600');
    assert.equal(dots.length, 1);
    assert.match(dots[0].props.className, /h-1 w-1 rounded-full/);
    assert.equal(colored(cell, 'text-white').length, 0);
    assert.equal(colored(cell, 'bg-blue-500').length, 0);
    assert.equal(colored(cell, 'bg-red-500').length, 0);
  }
  for (const [day, color] of [[morning, 'bg-blue-500'], [afternoon, 'bg-red-500']]) {
    const cell = tree.find(node => node.type === 'Pressable' && node.props.accessibilityLabel?.startsWith(day));
    assert.equal(colored(cell, color).length, 1);
    assert.equal(colored(cell, 'bg-purple-600').length, 0);
  }
});
