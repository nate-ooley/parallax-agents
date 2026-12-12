import test from 'node:test';
import assert from 'node:assert/strict';
import { waterPaths } from '../city-demo/studio-fountain.js';
import { pedestriansAt } from '../city-demo/studio-street.js';
import { deliveryCue } from '../city-demo/studio-scene.js';
import { payroll, templates } from '../city-demo/studio-story.js';
import { makeRoutePreview } from '../city-demo/studio-routes.js';

test('streams, spray and ripples change with playback and rewind exactly', () => {
  const paused = waterPaths(4700);
  const next = waterPaths(4800);
  assert.ok(paused.length);
  paused.forEach((line, i) => {
    assert.match(line, /^M/);
    assert.doesNotMatch(line, /NaN|Infinity/);
    assert.notEqual(line, next[i]);
  });
  assert.deepEqual(waterPaths(4700), paused);
});

test('passersby face each other to chat and cross the square without jumping', () => {
  const pair = pedestriansAt(5).filter(p => p.pose === 'chat').sort((a,b) => a.x-b.x);
  assert.deepEqual(pair.map(p => p.facing), [1,-1]);
  for (const p of pair) {
    const at = seconds => pedestriansAt(seconds).find(person => person.id === p.id);
    assert.ok(at(2).walking && !p.walking && at(11).walking);
    assert.equal(at(6).x, p.x);
    assert.deepEqual(at(5), p);
  }
  let previous = new Map();
  for (let ms=0; ms<=71_000; ms+=50) {
    const crowd = pedestriansAt(ms/1000);
    for (const p of crowd) {
      const last = previous.get(p.id);
      assert.ok(p.stroller && !p.carrying);
      if (last) assert.ok(Math.hypot(last.x-p.x, last.y-p.y) < 3);
      else if (ms) assert.ok(p.x <= 0 || p.x >= 1200);
    }
    previous = new Map(crowd.map(p => [p.id,p]));
  }
});

test('the sender and recipient follow each flight and the manual Gusto door crossing', () => {
  assert.equal(deliveryCue(payroll(20000)), null);
  for (const [start, arrival, from, to] of [
    [10600,12000,'response','booking'], [12700,14100,'booking','followup'],
    [14800,16200,'followup','booking'], [25000,34000,'booking','gusto'],
  ]) {
    const flight = payroll(start + (arrival-start)/4);
    const sent = deliveryCue(flight);
    assert.equal(sent.site, from);
    assert.ok(!sent.received && sent.pulse > 0);
    assert.deepEqual(deliveryCue(flight, true), {...sent, pulse:0});
    const landed = deliveryCue(payroll(arrival));
    assert.ok(landed.received && landed.progress === 1);
    assert.equal(landed.site, to);
    assert.equal(deliveryCue(payroll(arrival-1)).site, from);
  }
});

test('scrubbing an independent route preserves the approved delivery method and reception cue', () => {
  for (const [to, method] of [['followup','bird'],['gusto','walk']]) {
    const route = {from:'booking', to, method, label:'Sample visit report'};
    const preview = makeRoutePreview(templates[0], route);
    const end = preview(preview(0).duration);
    assert.equal(end.manual, method === 'walk');
    assert.equal(deliveryCue(end, true).site, to);
    assert.equal(deliveryCue(preview(0)).site, route.from);
    assert.deepEqual(preview(end.duration), end);
  }
});
