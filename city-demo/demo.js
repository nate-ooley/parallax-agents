import { DEMO_STAFF_IDS } from './demo-team.js';

/** A local, deterministic story. It never reads or changes a connected service. */
export const DEMO_DURATION = 70_000;

const story = Object.freeze([
  { at: 0, id: 'DEMO-JOBBER-001', nodeId: 'followup', label: 'Sample staff arrive', state: 'running', detail: 'Ten illustrated team members walk into Jobber. They represent fictional staff, not real employee activity.' },
  { at: 8_600, id: 'DEMO-JOBBER-002', nodeId: 'followup', label: 'Sample visits recorded', state: 'success', detail: '24 fictional visits for 10 sample team members are represented in Jobber. No real entries are created.' },
  { at: 9_200, id: 'DEMO-JOBBER-003', nodeId: 'followup', label: 'Sample team walks to Gusto', state: 'success', detail: 'After recording their work, the illustrated team wanders around the fountain, chats, and gathers near Gusto. This scene does not track real people.' },
  { at: 9_800, id: 'DEMO-N8N-001', nodeId: 'response', label: 'Sample schedule starts', state: 'running', detail: 'The n8n clock starts a fictional scheduled run. No real workflow is triggered.' },
  { at: 10_600, id: 'DEMO-N8N-002', nodeId: 'response', label: 'Sample dashboard request', state: 'running', detail: 'n8n asks the dashboard to prepare the week. The dashboard, not n8n, is responsible for requesting Jobber data.' },
  { at: 12_000, id: 'DEMO-N8N-003', nodeId: 'response', label: 'Sample request delivered', state: 'success', detail: 'The illustrated n8n request has reached the dashboard. This is a sample event, not a recorded provider execution.' },
  { at: 12_000, id: 'DEMO-DASH-001', nodeId: 'booking', label: 'Sample scheduled request arrived', state: 'running', detail: 'The dashboard begins the sample week preparation. No dashboard endpoint is called by this demo.' },
  { at: 12_700, id: 'DEMO-DASH-002', nodeId: 'booking', label: 'Sample Jobber read requested', state: 'running', detail: 'A pigeon carries the dashboard’s illustrated read request to Jobber. The direct Jobber connection remains deferred in the real activity view.' },
  { at: 14_100, id: 'DEMO-JOBBER-004', nodeId: 'followup', label: 'Sample read request arrived', state: 'running', detail: 'Jobber receives the visual request from the dashboard. This is a local simulation; no Jobber API is contacted.' },
  { at: 14_800, id: 'DEMO-JOBBER-005', nodeId: 'followup', label: 'Sample visit data returned', state: 'success', detail: 'The sample response represents 24 fictional visits for 10 sample team members. A pigeon returns it to the dashboard.' },
  { at: 16_200, id: 'DEMO-DASH-003', nodeId: 'booking', label: 'Sample Jobber data arrived', state: 'running', detail: 'DEMO-WEEK-001 reaches the dashboard. The arrival light is a sample event, not a real import or database write.' },
  { at: 16_900, id: 'DEMO-DASH-004', nodeId: 'booking', label: 'Sample payroll calculations', state: 'running', detail: 'The dashboard illustrates visit checks and pay calculations using fictional inputs. No real pay, rates, or employee records are shown or changed.' },
  { at: 22_000, id: 'DEMO-DASH-005', nodeId: 'booking', label: 'Sample week ready for review', state: 'waiting', detail: 'The sample calculation is ready for office review. This scene cannot approve or lock a real payroll week.' },
  { at: 23_600, id: 'DEMO-DASH-006', nodeId: 'booking', label: 'Sample human approval', state: 'success', detail: 'An office review and approval are illustrated. No real approval, payroll change, or file export occurs.' },
  { at: 25_000, id: 'DEMO-DASH-007', nodeId: 'booking', label: 'Sample file handed to a person', state: 'success', detail: 'An illustrated payroll operator carries the sample file to the manual Gusto handoff. No file is created, downloaded, uploaded, or sent.' },
  { at: 34_000, id: 'DEMO-GUSTO-001', nodeId: 'gusto', label: 'Sample operator enters Gusto', state: 'waiting', detail: 'The illustrated operator follows the path into Gusto’s doorway. The team waits outside until after this arrival. No real file is uploaded.' },
  { at: 35_000, id: 'DEMO-GUSTO-002', nodeId: 'gusto', label: 'Sample manual payroll review', state: 'waiting', detail: 'A person’s upload, review, and submission are represented by a brief indoor pause. No real Gusto action occurs.' },
  { at: 38_000, id: 'DEMO-GUSTO-003', nodeId: 'gusto', label: 'Sample payday — illustrated only', state: 'success', detail: 'A fictional payday lets the sample team approach Gusto after the operator has entered. No money moves; this is not evidence of a real payment.' },
  { at: 42_000, id: 'DEMO-GUSTO-004', nodeId: 'gusto', label: 'Sample team strolls home', state: 'success', detail: 'The illustrated team leaves Gusto after the fictional payday and walks through the square. Real payroll has not run; Gusto remains a manual process.' },
]);

const phases = Object.freeze([
  { start: 0, end: 8_600, phase: 'employee-arrivals', activeNode: 'followup', headline: 'The team arrives at Jobber', detail: 'Illustrated staff enter the Jobber building to record their sample work.' },
  { start: 8_600, end: 9_800, phase: 'employee-records', activeNode: 'followup', headline: 'Sample work is recorded', detail: '24 fictional visits · 10 sample team members · Staff begin a leisurely stroll through the square.' },
  { start: 9_800, end: 10_600, phase: 'workflow', activeNode: 'response', headline: 'The n8n clock starts the week', detail: 'n8n schedules the dashboard’s work. It does not talk directly to Jobber.' },
  { start: 10_600, end: 12_000, phase: 'to-dashboard', activeNode: null, flightId: 'n8n-dashboard', headline: 'A scheduled request takes flight', detail: 'n8n → dashboard · A pigeon carries a sample request to prepare the week.' },
  { start: 12_000, end: 12_700, phase: 'dashboard-arrival', activeNode: 'booking', arrivalNode: 'booking', arrivalRoute: 'n8n-dashboard', headline: 'The dashboard receives its request', detail: 'The pigeon lands and the dashboard rooms brighten for the sample run.' },
  { start: 12_700, end: 14_100, phase: 'to-jobber', activeNode: 'booking', flightId: 'dashboard-jobber', headline: 'The dashboard asks Jobber for the week', detail: 'Dashboard → Jobber · A visual read request, with no real API call.' },
  { start: 14_100, end: 14_800, phase: 'jobber-arrival', activeNode: 'followup', arrivalNode: 'followup', arrivalRoute: 'dashboard-jobber', headline: 'A read request reaches Jobber', detail: 'Jobber’s sample rooms wake up to prepare the fictional visit data.' },
  { start: 14_800, end: 16_200, phase: 'jobber-to-dashboard', activeNode: 'booking', flightId: 'jobber-dashboard', headline: 'Jobber sends its sample data back', detail: 'Jobber → dashboard · 24 fictional visits carried by a white pigeon.' },
  { start: 16_200, end: 16_900, phase: 'dashboard-data-arrival', activeNode: 'booking', arrivalNode: 'booking', arrivalRoute: 'jobber-dashboard', headline: 'The sample week lands at MaidLuxe', detail: 'A second landing lights the dashboard for sample checks and calculations.' },
  { start: 16_900, end: 22_000, phase: 'dashboard-review', activeNode: 'booking', headline: 'The dashboard reviews the sample week', detail: 'Sample visit checks and pay calculations · No real payroll records are changed.' },
  { start: 22_000, end: 23_600, phase: 'sample-approval', activeNode: 'booking', headline: 'A person reviews the sample result', detail: 'Office review is illustrated here. No real week is approved or locked.' },
  { start: 23_600, end: 25_000, phase: 'file-preparation', activeNode: 'booking', headline: 'A sample file is prepared for handoff', detail: 'The approved-file step is illustrated. This demo creates no payroll file.' },
  { start: 25_000, end: 34_000, phase: 'manual-walk', activeNode: null, headline: 'The payroll operator follows the path to Gusto', detail: 'MaidLuxe → Gusto · The team lingers around the fountain and Gusto while a person carries the sample file along the cobblestones.' },
  { start: 34_000, end: 35_000, phase: 'manual-arrival', activeNode: 'gusto', headline: 'The operator walks through Gusto’s door', detail: 'The sample file arrives by hand. The employees wait outside for the fictional payday.' },
  { start: 35_000, end: 38_000, phase: 'manual-review', activeNode: 'gusto', headline: 'A person handles the sample payroll', detail: 'A fictional upload, review, and submission are illustrated. No real payroll is processed.' },
  { start: 38_000, end: 57_000, phase: 'sample-payday', activeNode: 'gusto', headline: 'Sample payday — a fictional celebration', detail: 'Ten sample employees take turns at Gusto’s door, then stroll home. Sample story only · No money moves.' },
  { start: 57_000, end: 68_000, phase: 'staff-stroll', activeNode: null, headline: 'The team takes a leisurely walk home', detail: 'The fictional payday is complete. Employees leave Gusto and stroll through the square.' },
  { start: 68_000, end: DEMO_DURATION, phase: 'sample-complete', activeNode: null, headline: 'The sample day is complete', detail: 'No real workflows, file uploads, or payments occurred. Gusto remains a manual process.' },
]);

// One schedule per fictional employee keeps the cast count and timing aligned.
// Varied, repeatable pauses and strolls feel casual without generating fake
// provider activity. The sample clock owns every pose, including while seeking.
// Arrivals and doorway visits are staggered; everyone waits for the operator.
const walks = Object.freeze([
  ...DEMO_STAFF_IDS.flatMap((id, index) => {
    const arrival = index * 600;
    const toGusto = 9_200 + index * 600;
    const entry = 40_000 + index * 1_600;
    const queue = entry - (2_000 + index * 300);
    const routeNumber = index + 1;
    const square = toGusto + 9_000;
    const roam = square + 1_000 + index % 3 * 250;
    const rest = roam + 3_700 + index % 4 * 300;
    const toDoor = rest + 800 + index % 3 * 250;
    const door = toDoor + 8_000;
    const linger = door + 1_000 + index % 4 * 300;
    const settled = linger + 4_000;
    const activities = ['look', 'chat', 'stretch', 'chat', 'wait'];
    return [
      { id, route: 'jobber-in', start: arrival, end: arrival + 3_200, fadeIn: 350, fadeOut: 350 },
      { id, route: `jobber-gusto-${routeNumber}`, start: toGusto, end: square, fadeIn: 350 },
      { id, route: `jobber-gusto-${routeNumber}`, start: square, end: roam, stationary: true, activity: activities[index % 5] },
      { id, route: `square-roam-${routeNumber}`, start: roam, end: rest },
      { id, route: `square-roam-${routeNumber}`, start: rest, end: toDoor, stationary: true, activity: activities[(index + 1) % 5] },
      { id, route: `square-gusto-${routeNumber}`, start: toDoor, end: door },
      { id, route: `square-gusto-${routeNumber}`, start: door, end: linger, stationary: true, activity: activities[(index + 2) % 5] },
      { id, route: `gusto-linger-${routeNumber}`, start: linger, end: settled },
      { id, route: `gusto-linger-${routeNumber}`, start: settled, end: queue, stationary: true, activity: activities[(index + 3) % 5] },
      { id, route: `gusto-queue-${routeNumber}`, start: queue, end: entry },
      { id, route: 'gusto-enter', start: entry, end: entry + 1_000, fadeOut: 450 },
      { id, route: `gusto-leave-${routeNumber}`, start: entry + 2_000, end: entry + 13_000, fadeIn: 450, fadeOut: 1_200 },
    ];
  }),
  { id: 'payroll-operator', route: 'manual-gusto', start: 25_000, end: 34_000, carrying: true, fadeIn: 450 },
  { id: 'payroll-operator', route: 'gusto-enter', start: 34_000, end: 35_000, carrying: true, fadeOut: 450 },
]);
const clamp = value => Math.min(1, Math.max(0, value));

const smoothRamp = (elapsed, start, end) => {
  const t = Math.min(1, Math.max(0, (elapsed - start) / (end - start)));
  return t * t * (3 - 2 * t);
};

// Brightness follows sample work, separately from the persistent event history.
// Each arrival has one smooth surge, then a warm working level and a finite fade.
function roomLight(elapsed, start, finished, darkAt, landing = true) {
  const attack = smoothRamp(elapsed, start, start + (landing ? 200 : 250));
  const settle = landing ? 1 - smoothRamp(elapsed, start + 200, start + 800) : 0;
  const fade = 1 - smoothRamp(elapsed, finished, darkAt);
  return { level: attack * (.72 + .28 * settle) * fade, burst: landing ? attack * settle : 0 };
}
const combineLights = (...lights) => ({
  level: Math.max(...lights.map(light => light.level)),
  burst: Math.max(...lights.map(light => light.burst)),
});

/** Every frame can be replayed or sought without duplicating sample activity. */
export function getDemoFrame(value = 0) {
  const elapsed = typeof value === 'number' && Number.isFinite(value)
    ? Math.max(0, Math.min(DEMO_DURATION, value)) : 0;
  const current = phases.find(phase => elapsed < phase.end) || phases.at(-1);
  const progressWithinPhase = (elapsed - current.start) / (current.end - current.start);
  const people = walks.filter(walk => elapsed >= walk.start && elapsed < walk.end).map(walk => ({
    id: walk.id, route: walk.route,
    progress: walk.stationary ? 1 : (elapsed - walk.start) / (walk.end - walk.start),
    carrying: Boolean(walk.carrying), stationary: Boolean(walk.stationary),
    activity: walk.activity || 'walk',
    activityProgress: (elapsed - walk.start) / (walk.end - walk.start),
    opacity: Math.min(walk.fadeIn ? clamp((elapsed - walk.start) / walk.fadeIn) : 1,
      walk.fadeOut ? clamp((walk.end - elapsed) / walk.fadeOut) : 1),
  }));
  return {
    phase: current.phase,
    elapsed,
    progress: elapsed / DEMO_DURATION,
    activeNode: current.activeNode,
    litNodes: [...(elapsed >= 8_600 ? ['followup'] : []), ...(elapsed >= 9_800 ? ['response'] : []), ...(elapsed >= 12_000 ? ['booking'] : []), ...(elapsed >= 34_000 ? ['gusto'] : [])],
    roomLighting: {
      response: roomLight(elapsed, 9_800, 12_000, 13_200, false),
      booking: combineLights(roomLight(elapsed, 12_000, 16_200, 17_000), roomLight(elapsed, 16_200, 25_000, 26_200)),
      followup: combineLights(roomLight(elapsed, 8_600, 9_800, 11_000), roomLight(elapsed, 14_100, 14_800, 16_000)),
      gusto: roomLight(elapsed, 34_000, 57_000, 59_000),
    },
    flight: current.flightId ? { id: current.flightId, progress: progressWithinPhase } : null,
    arrival: current.arrivalNode ? { nodeId: current.arrivalNode, routeId: current.arrivalRoute, progress: progressWithinPhase } : null,
    people,
    headline: current.headline,
    detail: current.detail,
    nodeStates: {
      response: elapsed < 9_800 ? { label: 'Sample clock · waiting', state: 'waiting' }
        : elapsed < 12_000 ? { label: 'Sample schedule running', state: 'running' } : { label: 'Sample request delivered', state: 'success' },
      booking: elapsed < 12_000 ? { label: 'Awaiting sample request', state: 'waiting' }
        : elapsed < 12_700 ? { label: 'Sample request received', state: 'running' }
          : elapsed < 16_200 ? { label: 'Reading sample Jobber data', state: 'running' }
            : elapsed < 22_000 ? { label: 'Reviewing sample payroll', state: 'running' }
              : elapsed < 23_600 ? { label: 'Sample office review', state: 'waiting' }
                : elapsed < 25_000 ? { label: 'Preparing sample file', state: 'running' } : { label: 'Sample handoff prepared', state: 'success' },
      followup: elapsed < 8_600 ? { label: 'Sample team arriving', state: 'running' }
        : elapsed < 14_100 ? { label: 'Sample visits recorded', state: 'success' }
          : elapsed < 14_800 ? { label: 'Sample read requested', state: 'running' }
            : elapsed < 16_200 ? { label: 'Sample data returning', state: 'success' } : { label: 'Sample data supplied', state: 'success' },
      gusto: { label: elapsed < 25_000 ? 'Manual handoff · waiting' : elapsed < 34_000 ? 'Sample operator on the way'
        : elapsed < 35_000 ? 'Sample operator entering' : elapsed < 38_000 ? 'Sample manual review'
          : elapsed < 57_000 ? 'Sample payday · illustrated' : elapsed < 68_000 ? 'Sample team heading home' : 'Sample complete · manual in real use', state: 'manual' },
    },
    events: story.filter(event => event.at <= elapsed).map(event => ({ ...event })),
    complete: elapsed === DEMO_DURATION,
  };
}
