// Loads web/app.js into a fresh VM context, as the browser would, with just enough of the DOM stubbed for it
// to start. No game, no server: fetch never answers, so the page never renders.
// app.js is a classic script, so its top-level const/let/function live in the context's global scope, and later
// snippets run with page.run() see and assign them (catalog, state, idx, ...), like a second <script> tag would.
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const APP = path.join(__dirname, '..', '..', 'web', 'app.js');

function element() {
  return {
    addEventListener() { },
    classList: { toggle() { }, add() { }, remove() { } },
    dataset: {},
    style: {},
    innerHTML: '',
    className: '',
    placeholder: '',
    value: '',
  };
}

function loadApp() {
  // One element per id, so a test can read what a render function wrote.
  const elements = new Map();
  const byId = (id) => { if (!elements.has(id)) elements.set(id, element()); return elements.get(id); };
  const context = {
    console,
    document: { getElementById: byId, querySelectorAll: () => [], addEventListener() { } },
    localStorage: { getItem: () => null, setItem() { } },
    fetch: () => new Promise(() => { }),
    setTimeout: () => 0,
  };
  vm.createContext(context);
  vm.runInContext(fs.readFileSync(APP, 'utf8'), context, { filename: APP });
  return {
    // Runs code in the page's scope and returns its value. Values passed in vars become globals first.
    run(code, vars = {}) {
      Object.assign(context, vars);
      return vm.runInContext(code, context);
    },
    // Sets the page's catalog and rebuilds its lookup tables, like poll() does after fetching one.
    setCatalog(catalog) {
      this.run('catalog = __catalog; buildIndex();', { __catalog: { ...emptyCatalog(), ...catalog } });
    },
    setState(state) {
      this.run('state = __state;', { __state: { inv: {}, ach: [], stations: [], ...state } });
    },
  };
}

// The catalog fields buildIndex() reads, empty.
function emptyCatalog() {
  return {
    v: 1, achievements: [], modded: {}, recipes: {}, itemInfo: {}, cook: [], ferment: [], smelt: [], drops: {},
    pickables: {}, creatures: {}, fishBiomes: {}, fishBaits: {}, treeBiomes: {}, pieces: {}, names: {},
  };
}

// Values from the VM come from another realm, so deepStrictEqual sees different prototypes. Copy them over.
const plain = (v) => JSON.parse(JSON.stringify(v));

module.exports = { loadApp, plain };
