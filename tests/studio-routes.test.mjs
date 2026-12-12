import test from 'node:test';
import assert from 'node:assert/strict';
import { makeStory,maxSites } from '../city-demo/studio-routes.js';
import { arrange, actorsAt, routePoints } from '../city-demo/studio-geometry.js';
import { templates } from '../city-demo/studio-story.js';

const next=(id,source='',method='bird')=>({id,name:id,style:'cafe',role:'Review '+id,custom:true,source,method});
const blank={story:'custom',buildings:[]};

test('an empty city gains a visitor, a direct pigeon flight and a manual delivery',()=>{
  assert.equal(makeStory(blank)(0).log.length,0);
  const city={...blank,buildings:[next('Intake'),next('Office','Intake'),next('Archive','Office','walk')]};
  const places=arrange(city.buildings);
  const story=makeStory(city);
  const {chapterTimes:[,second,third],duration}=story(0);
  assert.equal(actorsAt(story(1200),places)[0].kind,'person');
  assert.equal(actorsAt(story(second+1000),places)[0].kind,'pigeon');
  assert.equal(story(second+2400).caption,'Review Office');
  const handoff=story(third+700);
  assert.equal(actorsAt(handoff,places)[0].carrying,true);
  assert.equal(handoff.flight,null);
  assert.deepEqual(routePoints(handoff,places).at(-1),places.Archive.door);
  assert.equal(story(duration).roomLighting.Archive.level,0);
  assert.equal(story(duration).log.at(-1).nodeId,'Archive');
  assert.equal(story(0).log.length,0);
  assert.equal(blank.buildings.length,0);
});

test('template extensions keep review gates, the original history and manual payroll intact',()=>{
  for(const original of templates){
    const city=structuredClone(original);
    while(city.buildings.length<maxSites)city.buildings.push(next('site-'+city.buildings.length,city.buildings.at(-1).id,'walk'));
    const duration=makeStory(original)(0).duration;
    const story=makeStory(city);
    assert.deepEqual(story(duration-1).log,makeStory(original)(duration-1).log);
    assert.equal(story(story(0).duration).log.at(-1).nodeId,'site-7');
    if(city.story==='booking'){
      assert.equal(makeStory(city,'review')(6800).waiting,'review');
      assert.equal(makeStory(city,'failure','approve')(12000).waiting,'failure');
      assert.equal(makeStory(city,'review','decline')(99999).log.at(-1).type,'approval.rejected');
      assert.equal(makeStory(city,'review','approve')(99999).log.at(-1).nodeId,'site-7');
    }else{
      for(const wire of [false,true]){
        const places=arrange(city.buildings,wire);
        for(let t=0;t<story(0).duration;t+=150){
          const frame=story(t);
          for(const actor of actorsAt(frame,places)){
            assert.ok(actor.x>=0&&actor.x<=1200&&actor.y>0&&actor.y<890);
            if(actor.kind==='pigeon')assert.ok(!frame.route.includes('gusto'));
          }
        }
      }
    }
  }
  assert.deepEqual(templates.map(c=>c.buildings.length),[4,3]);
});
