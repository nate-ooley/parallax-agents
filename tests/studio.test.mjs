import test from 'node:test';
import assert from 'node:assert/strict';
import { templates, payroll, bookingStory } from '../city-demo/studio-story.js';
import { arrange, actorsAt, routePoints } from '../city-demo/studio-geometry.js';

const places = arrange(templates.find(city => city.id === 'maidluxe').buildings);
const cast = time => actorsAt(payroll(time), places);
const courier = time => cast(time).find(actor => actor.carrying);
const finish = story => story(story(0).duration);

test('the full sample day has continuous walks, valid locations and synchronized captions', () => {
  const arrivals = new Set(), departures = new Set();
  let previous = new Map();
  for (let t = 0; t <= payroll(0).duration; t += 50) {
    const frame = payroll(t);
    assert.ok(frame.title && frame.caption && frame.from && frame.to, 'Missing story text at ' + t);
    assert.ok(frame.log.every(event => event.at <= t && places[event.nodeId] && event.id.startsWith('DEMO-')));
    const actors = actorsAt(frame, places);
    assert.equal(actors.length, frame.people.length + Number(Boolean(frame.flight || frame.arrival)));
    assert.equal(new Set(actors.map(actor => actor.id)).size, actors.length);
    for (const actor of actors) {
      assert.ok(actor.x >= 0 && actor.x <= 1200 && actor.y >= 0 && actor.y <= 890, actor.id + ' outside city at ' + t);
      assert.ok(actor.opacity >= 0 && actor.opacity <= 1 && actor.scale > 0);
      if (actor.kind === 'pigeon') {
        assert.ok(!frame.route.includes('gusto'));
        continue;
      }
      const last = previous.get(actor.id);
      if (last) assert.ok(Math.hypot(actor.x - last.x, actor.y - last.y) < 10, actor.id + ' jumped at ' + t);
    }
    for (const person of frame.people) {
      if (person.route === 'jobber-in') arrivals.add(person.id);
      if (!person.carrying && person.route === 'gusto-enter') {
        assert.ok(t >= 38_000, 'Staff must wait for the manual review');
        departures.add(person.id);
      }
    }
    previous = new Map(actors.map(actor => [actor.id, actor]));
  }
  assert.equal(arrivals.size, 10);
  assert.deepEqual(departures, arrivals);
  assert.deepEqual(cast(70_000), []);
  assert.ok(Object.values(payroll(70_000).roomLighting).every(light => light.level === 0));
});

test('three direct pigeon flights end at the indicated window and light its rooms', () => {
  for (const [start, from, to] of [
    [10_600, 'n8n', 'MaidLuxe'], [12_700, 'MaidLuxe', 'Jobber'], [14_800, 'Jobber', 'MaidLuxe'],
  ]) {
    const midway = payroll(start + 700);
    assert.deepEqual(midway.route.map(id => places[id].name), [from, to]);
    assert.deepEqual([midway.from, midway.to], [from, to]);
    const [source, target] = routePoints(midway, places);
    const bird = cast(start + 700).find(actor => actor.kind === 'pigeon');
    assert.equal(bird.pose, 'fly');
    assert.ok(Math.abs(bird.x - (source[0] + target[0]) / 2) < 0.01);
    assert.ok(Math.abs(bird.y - (source[1] + target[1]) / 2) < 0.01);
    const landed = cast(start + 1_600).find(actor => actor.kind === 'pigeon');
    assert.equal(landed.pose, 'land');
    assert.ok(Math.hypot(landed.x - target[0], landed.y - target[1]) < 0.01);
    assert.ok(payroll(start + 1_600).roomLighting[midway.route[1]].burst > 0.9);
  }
});

test('the operator walks from MaidLuxe through the Gusto door before the team enters', () => {
  const delivery = payroll(28_000);
  assert.equal(delivery.manual, true);
  assert.deepEqual(delivery.route.map(id => places[id].name), ['MaidLuxe', 'Gusto']);
  assert.match(delivery.caption, /Julien.*Gusto/);
  assert.deepEqual([courier(25_000).x, courier(25_000).y], places.booking.door);
  assert.deepEqual([courier(34_000).x, courier(34_000).y], places.gusto.door);
  assert.equal(courier(34_500).pose, 'enter');
  assert.equal(courier(35_000), undefined);
  assert.equal(payroll(35_000).nodeStates.gusto.state, 'manual');
  assert.match(payroll(38_000).caption, /No money moves/);
});

test('reduced motion omits moving actors without losing captions, light states or history', () => {
  for (const t of [1_000, 11_000, 12_200, 28_000, 34_500, 46_000]) {
    const frame = payroll(t);
    assert.ok(actorsAt(frame, places).length);
    assert.deepEqual(actorsAt(frame, places, true), []);
    assert.deepEqual(frame, payroll(t));
  }
});

test('seeking Harbor transfers preserves the history and counts only confirmed outcomes', () => {
  const story = bookingStory();
  const steps = story(0).chapterTimes.map(story);
  assert.deepEqual(steps.filter(step => step.route).map(step => step.route), [
    ['response', 'booking'], ['booking', 'followup'],
  ]);
  const end = finish(story);
  assert.ok(end.log.every(entry => entry.sourceMode === 'demo'));
  assert.equal(end.metrics.bookings, 1);
  assert.equal(end.metrics.messages, 1);
  assert.equal(story(0).metrics.bookings, 0);
  assert.deepEqual(finish(story), end);
});

test('failure and review preserve previous events across retry, approval and rejection', () => {
  for (const [scenario, decision] of [['failure', 'recover'], ['review', 'approve']]) {
    const paused = finish(bookingStory(scenario));
    assert.equal(paused.waiting, scenario);
    assert.equal(paused.metrics.bookings, 0);
    const resumed = finish(bookingStory(scenario, decision));
    assert.ok(!resumed.waiting);
    assert.deepEqual(resumed.log.slice(0, paused.log.length), paused.log);
    assert.equal(resumed.metrics.openFindings, 0);
    assert.equal(resumed.metrics.bookings, 1);
    assert.equal(resumed.metrics.messages, 1);
    assert.deepEqual(finish(bookingStory(scenario)), paused);
  }
  const declined = finish(bookingStory('review', 'decline'));
  assert.ok(!declined.waiting);
  assert.equal(declined.log.at(-1).type, 'approval.rejected');
  assert.equal(declined.metrics.bookings, 0);
  assert.equal(declined.metrics.messages, 0);
});
