import test from 'node:test';
import assert from 'node:assert/strict';
import { makeStory,makeRoutePreview,validateRoute } from '../city-demo/studio-routes.js';
import { arrange,actorsAt } from '../city-demo/studio-geometry.js';
import { templates } from '../city-demo/studio-story.js';

const [payroll,harbor]=templates;
const outbound={id:'a',from:'followup',to:'booking',method:'bird',label:'Visit summary'};
const archive={id:'b',from:'booking',to:'gusto',method:'walk',label:'Approved report'};
const end=clock=>clock(clock(0).duration);

test('route validation allows editing, reversing and parallel deliveries while rejecting duplicates and invalid choices',()=>{
  const city={...payroll,routes:[outbound]};
  const other={...outbound,id:'c'};
  assert.equal(validateRoute(city,{...outbound}), '');
  assert.equal(validateRoute(city,{...other,from:'booking',to:'followup'}),'');
  assert.equal(validateRoute(city,{...other,method:'walk'}),'');
  assert.equal(validateRoute(city,{...other,label:'Other visits'}),'');
  assert.match(validateRoute(city,{...other,label:' VISIT   SuMmArY '}),/already/);
  for(const changes of [{to:other.from},{to:'missing'},{from:''},{method:'boat'},{label:'  '}]){
    assert.ok(validateRoute(city,{...other,...changes}));
  }
});

test('Gusto at either end always needs a courier, including named custom buildings',()=>{
  const city={...payroll,buildings:[...payroll.buildings,{id:'office',name:' GUSTO '}]};
  for(const [from,to] of [['gusto','booking'],['booking','gusto'],['office','booking'],['booking','office']]){
    const route={...outbound,from,to};
    assert.match(validateRoute(city,route),/courier/);
    assert.throws(()=>makeRoutePreview(city,route),/courier/);
    assert.equal(validateRoute(city,{...route,method:'walk'}),'');
    const full=makeStory({...city,routes:[route]});
    assert.equal(full(0).duration,makeStory(payroll)(0).duration);
  }
});

test('preview has only the selected handoff, with captions, delivery evidence and a fading room in both views',()=>{
  const city={...payroll,routes:[outbound,archive]};
  for(const route of city.routes){
    const clock=makeRoutePreview(city,route);
    const start=clock(0),finish=end(clock),arrive=finish.log[1].at;
    assert.deepEqual(start.chapterTimes,[0]);
    assert.equal(start.routeId,route.id);
    assert.equal(start.log.length,1);
    assert.equal(finish.log.length,2);
    assert.deepEqual(finish.log.map(event=>event.nodeId),[route.from,route.to]);
    assert.ok(finish.log.every(event=>event.detail.includes(route.label)));
    assert.ok(start.caption.includes(route.label)&&finish.caption.includes(route.label));
    assert.ok(clock(arrive+200).roomLighting[route.to].level>.9);
    assert.equal(finish.roomLighting[route.to].level,0);
    for(const wire of [false,true]){
      const places=arrange(city.buildings,wire);
      const [actor]=actorsAt(clock(arrive/2),places);
      assert.equal(actor.kind,route.method==='walk'?'person':'pigeon');
      const [arrival]=actorsAt(clock(arrive),places);
      if(route.method==='walk'){
        assert.ok(actor.carrying);
        assert.deepEqual([arrival.x,arrival.y],places[route.to].door);
      }else{
        assert.equal(arrival.pose,'land');
        assert.equal(arrival.y,places[route.to].ledge[1]);
      }
    }
    assert.deepEqual(clock(0),start);
    assert.deepEqual(end(clock),finish);
  }
});

test('ordered routes run after extra offices with finite return trips and correct shared destination status',()=>{
  const extra={id:'extra',name:'Copy shop',custom:true,style:'cafe',source:'booking',role:'Print documents.',method:'bird'};
  const second={...outbound,id:'c',from:'extra',label:'Print count'};
  const reverse={...outbound,id:'d',from:'booking',to:'followup',label:'Reply'};
  const city={...payroll,buildings:[...payroll.buildings,extra],routes:[outbound,second,reverse,archive]};
  const clock=makeStory(city),start=clock(0);
  assert.equal(start.siteTimes.extra,makeStory(payroll)(0).duration);
  const {a,c,d,b}=start.routeTimes;
  assert.ok(start.siteTimes.extra<a&&a<c&&c<d&&d<b);
  assert.equal(clock(a+300).nodeStates.booking.label,'On the way');
  assert.equal(clock(c-100).nodeStates.booking.label,'Received');
  assert.equal(clock(c+200).routeId,'c');
  assert.equal(clock(d+200).nodeStates.booking.label,'Sending');
  assert.deepEqual(end(clock).log.filter(e=>e.routeId).map(e=>e.routeId),['a','a','c','c','d','d','b','b']);
  const fewer=makeStory({...city,routes:[archive]});
  assert.equal(fewer(0).routeTimes.b,a);
  assert.equal(end(fewer).log.some(e=>e.routeId==='c'),false);
  assert.equal(end(clock).routeId,'b');
});

test('Harbor recovery gates protect added handoffs and preserve confirmed booking evidence',()=>{
  const city={...harbor,routes:[outbound]};
  for(const [scenario,decision] of [['review','approve'],['failure','recover']]){
    const paused=end(makeStory(city,scenario));
    assert.equal(paused.waiting,scenario);
    assert.ok(!paused.routeId);
    const resumed=end(makeStory(city,scenario,decision));
    const expected=end(makeStory(harbor,scenario,decision));
    assert.equal(resumed.routeId,'a');
    assert.deepEqual(resumed.metrics,expected.metrics);
    assert.deepEqual(resumed.connections,expected.connections);
    assert.deepEqual(resumed.log.slice(0,-2),expected.log);
  }
  assert.equal(end(makeStory(city,'review','decline')).log.at(-1).type,'approval.rejected');
});
