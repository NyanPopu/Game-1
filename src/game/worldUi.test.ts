import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {WorldPage} from '../components/WorldPage';
import {RelationshipsPage} from '../components/RelationshipsPage';
import {advance,createGame} from './engine';
import {setCityPolicy} from './governance';

test('world and relationships pages render civic policy, crop conditions and person locations',()=>{
 let game=advance(createGame(),20*360,{events:false});game={...game,character:{...game.character,wealth:300,stats:{...game.character.stats,energy:100}}};game=setCityPolicy(game,'nekhen','harvest').game;
 const world=renderToStaticMarkup(createElement(WorldPage,{game,onAction:()=>{}}));assert.match(world,/РЕШЕНИЯ ОБЩИНЫ/);assert.match(world,/Поддержать зерно/);assert.match(world,/Условия урожая/);assert.match(world,/других товаров/);
 const relations=renderToStaticMarkup(createElement(RelationshipsPage,{game,onAction:()=>{}}));assert.match(relations,/местонахождение/);assert.match(relations,/Нехен/);
});
