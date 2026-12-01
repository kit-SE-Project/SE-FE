const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const React = require('react');
const babel = require('@babel/core');

const { code } = babel.transformSync(fs.readFileSync(path.join(__dirname, '../src/screens/LoginScreen.jsx'), 'utf8'), {
  configFile: false, babelrc: false,
  plugins: ['@babel/plugin-transform-react-jsx', '@babel/plugin-transform-modules-commonjs'],
});
const moduleUnderTest = { exports: {} };
new Function('require', 'module', 'exports', code)(name => {
  if (name === 'react') return { __esModule: true, default: React, useState: value => [value, () => {}], useRef: value => ({ current: value }) };
  if (name === 'react-native') return { View: 'View', Text: 'Text', Pressable: 'Pressable', ScrollView: 'ScrollView', useWindowDimensions: () => ({ height: 900 }) };
  if (name === '../components/ui') return { Button: 'Button', Notice: 'Notice' };
  if (name === '../api') return { validateLogin: () => null };
  return { __esModule: true, default: name };
}, moduleUnderTest, moduleUnderTest.exports);
const LoginScreen = moduleUnderTest.exports.default;
function nodes(node) {
  if (Array.isArray(node)) return node.flatMap(nodes);
  return React.isValidElement(node) ? [node, ...nodes(node.props.children)] : [];
}

test('login logo is an accessible home button and does not invoke the SSO login action', () => {
  let home = 0; let sso = 0;
  const tree = nodes(LoginScreen({ apiUrl: 'https://board.example', onBoardHome: () => home++, onSso: () => sso++ }));
  const logo = tree.find(node => node.props.accessibilityLabel === 'SE 게시판 홈');
  assert.equal(logo.type, 'Pressable');
  assert.equal(logo.props.accessibilityRole, 'button');
  assert.equal(logo.props.children.type, '../components/BrandLogo');
  logo.props.onPress();
  assert.equal(home, 1);
  assert.equal(sso, 0);
  tree.find(node => node.type === 'Button').props.onPress();
  assert.equal(sso, 1);
});

test('platforms without a board navigation callback retain the non-interactive logo', () => {
  const tree = nodes(LoginScreen({ apiUrl: 'https://board.example' }));
  assert.equal(tree.some(node => node.type === 'Pressable'), false);
  assert.equal(tree.filter(node => node.type === '../components/BrandLogo').length, 1);
});
