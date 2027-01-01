import assert from 'node:assert/strict';
import { test } from 'node:test';
import { facts, handbook, savedAnswers, suggestions } from '../src/data.js';
import { createFinder, words } from '../src/lib/ask.js';

const find = createFinder(Object.entries(facts).map(([id, fact]) => ({ id, ...fact })));
const best = (question) => find(question)[0]?.fact.id ?? null;

test('every listed question finds its own sentence', () => {
  const wrong = [];
  for (const [id, fact] of Object.entries(facts)) for (const ask of fact.asks) if (best(ask) !== id) wrong.push(`${ask} → ${best(ask)} instead of ${id}`);
  assert.deepEqual(wrong, []);
});

test('questions in other words still arrive', () => {
  const cases = {
    'are you open to a new position': 'role',
    'when did you get your bachelor degree': 'bca',
    'master degree?': 'mca',
    'Which university?': 'mca',
    'whats your mail': 'contact',
    'Have you ever written automated tests?': 'tests',
    'redis?': 'hold',
    'did you use websockets': 'sockets',
    'how do i get in touch with you': 'contact',
    'github': 'code',
    'Show me your CV': 'resume',
    'Where is your résumé?': 'resume',
    'is the new shop finished yet': 'rebuild',
    'do you know c++': 'strengths',
    'How was this site made?': 'made',
    'where in India are you?': 'who',
    'what does ams do': 'shop',
  };
  for (const [question, id] of Object.entries(cases)) assert.equal(best(question), id, question);
});

test('questions the page cannot answer get no answer', () => {
  for (const question of ['What is your favourite football club?', 'What is the capital of France?', 'How tall are you?', 'asdf qwer', '', '???', 'constructor', '__proto__']) assert.equal(best(question), null, question);
});

test('the suggested questions work', () => {
  for (const question of suggestions) assert.ok(best(question), question);
});

test('names with symbols survive', () => {
  assert.deepEqual(words('C++ and Node.js'), ['cpp', 'mern']);
});

test('every tag in a saved answer points at a sentence of the page', () => {
  const tags = new Set(handbook.flatMap((part) => [...part.sentences, ...(part.table?.rows ?? [])]).map((item) => item.tag).filter(Boolean));
  for (const { answer } of savedAnswers) for (const [, list] of answer.matchAll(/\[([^\]]+)\]/g)) for (const tag of list.split(', ')) assert.ok(tags.has(tag), tag);
});
