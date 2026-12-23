/* Node tests for the JARVIS brain. Run: node tests/brain.test.js */
'use strict';
const assert = require('assert');
const brain = require('../js/brain.js');

let passed = 0;
function check(name, fn) {
  try { fn(); passed++; console.log('ok -', name); }
  catch (e) { console.error('FAIL -', name, '\n ', e.message); process.exitCode = 1; }
}

const now = new Date(2026, 11, 23, 17, 4, 0); // Wed 23 Dec 2026, 5:04 PM
const state = {
  tasks: [{ text: 'reel edit', done: false }, { text: 'purana', done: true }],
  reminders: [{ text: 'client call', at: now.getTime() + 3600000, fired: false }],
  notes: [{ text: 'client ka number' }]
};
const parse = (s) => brain.parseCommand(s, { now, state, seed: 0 });

check('greeting', () => assert.strictEqual(parse('hello jarvis').type, 'greeting'));
check('help lists commands', () => {
  const r = parse('help');
  assert.strictEqual(r.type, 'help');
  assert.ok(r.reply.includes('Morning report'));
});
check('time', () => {
  const r = parse('time kya hai');
  assert.strictEqual(r.type, 'time');
  assert.ok(r.reply.includes('5:04 PM'));
});
check('date', () => assert.ok(parse('aaj ki date').reply.includes('23 December 2026')));
check('weather default city null', () => {
  const r = parse('mausam kaisa hai');
  assert.strictEqual(r.type, 'weather');
  assert.strictEqual(r.city, null);
});
check('weather with city', () => assert.strictEqual(parse('weather in Mumbai').city, 'mumbai'));
check('calculator basic', () => assert.strictEqual(parse('25 * 4 kitna hua').value, 100));
check('calculator parens', () => assert.strictEqual(brain.evaluateExpression('(10+5)*2'), 30));
check('calculator precedence', () => assert.strictEqual(brain.evaluateExpression('2+3*4'), 14));
check('calculator power', () => assert.strictEqual(brain.evaluateExpression('2^10'), 1024));
check('calculator div by zero is null', () => assert.strictEqual(brain.evaluateExpression('5/0'), null));
check('calculator rejects code', () => assert.strictEqual(brain.evaluateExpression('process.exit()'), null));
check('reminder minutes', () => {
  const r = parse('5 minute me paani peene ka reminder');
  assert.strictEqual(r.type, 'reminder_add');
  assert.strictEqual(r.at, now.getTime() + 5 * 60000);
  assert.ok(r.text.toLowerCase().includes('paani'));
});
check('reminder kal subah 9 baje', () => {
  const r = parse('kal subah 9 baje client ko call yaad dilana');
  assert.strictEqual(r.type, 'reminder_add');
  const d = new Date(r.at);
  assert.strictEqual(d.getDate(), 24);
  assert.strictEqual(d.getHours(), 9);
});
check('reminder shaam 7 baje rolls to tomorrow when past', () => {
  const r = parse('shaam 7 baje reminder gym');
  const d = new Date(r.at);
  assert.strictEqual(d.getHours(), 19);
  assert.strictEqual(d.getDate(), 23); // 7 PM today is still ahead of 5:04 PM
});
check('reminder without time asks', () =>
  assert.strictEqual(parse('reminder laga do').type, 'reminder_needs_time'));
check('task add', () => {
  const r = parse('task add karo reel edit karna');
  assert.strictEqual(r.type, 'task_add');
  assert.ok(r.text.includes('reel'));
});
check('task list counts open only', () => {
  const r = parse('mere task batao');
  assert.strictEqual(r.type, 'task_list');
  assert.ok(r.reply.includes('reel edit'));
  assert.ok(!r.reply.includes('purana'));
});
check('task complete index', () => {
  const r = parse('task 1 complete');
  assert.strictEqual(r.type, 'task_complete');
  assert.strictEqual(r.index, 0);
});
check('note add', () => assert.strictEqual(parse('note karo client ka number 123').type, 'note_add'));
check('note list', () => assert.ok(parse('mere notes batao').reply.includes('client ka number')));
check('morning report', () => {
  const r = parse('morning report do');
  assert.strictEqual(r.type, 'morning_report');
  assert.ok(r.reply.includes('reel edit'));
  assert.ok(r.speech.includes('1 pending task'));
});
check('open instagram', () => {
  const r = parse('instagram kholo');
  assert.strictEqual(r.type, 'open_site');
  assert.ok(r.url.includes('instagram.com'));
});
check('search', () => {
  const r = parse('search karo trending hairstyle');
  assert.strictEqual(r.type, 'search');
  assert.ok(r.url.includes('trending%20hairstyle'));
});
check('post needs approval', () => {
  const r = parse('reel post karo');
  assert.strictEqual(r.type, 'approval');
  assert.strictEqual(r.action, 'post');
});
check('message needs approval', () =>
  assert.strictEqual(parse('whatsapp par message bhejo').action, 'message'));
check('clear needs approval', () =>
  assert.strictEqual(parse('sab data clear karo').action, 'clear'));
check('joke', () => assert.strictEqual(parse('joke sunao').type, 'joke'));
check('shayari', () => assert.strictEqual(parse('shayari sunao').type, 'shayari'));
check('identity', () => assert.strictEqual(parse('tum kaun ho').type, 'identity'));
check('export', () => assert.strictEqual(parse('data export karo').type, 'export'));
check('unknown is honest', () => {
  const r = parse('quantum physics samjhao detail me');
  assert.strictEqual(r.type, 'unknown');
  assert.ok(r.reply.includes('Help'));
});
check('empty input', () => assert.strictEqual(parse('   ').type, 'empty'));
check('every reply has speech', () => {
  ['hello', 'time kya hai', 'help', 'joke sunao', 'mausam'].forEach((s) => {
    const r = parse(s);
    assert.ok(r.reply && r.speech, s);
  });
});

console.log('\n' + passed + ' tests passed' + (process.exitCode ? ' (with failures above)' : ''));
