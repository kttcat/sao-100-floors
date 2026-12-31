import assert from 'node:assert/strict';
import { geometryTier, scaledSegments, zoneSwitch, shadowCaster, SOUTHWEST_VIEW, BLACK_CLOAK_TRAVELER } from '../outdoor-perf.js';

// geometry tier：mobile 低於 desktop、eco 最低
assert.ok(geometryTier('mobile').segmentScale < geometryTier('desktop').segmentScale);
assert.ok(geometryTier('eco').segmentScale < geometryTier('mobile').segmentScale);
assert.equal(scaledSegments(100, 'mobile'), 70);
assert.equal(scaledSegments(4, 'eco', 3), 3);
// zone switch 遲滯：邊界不切、深入新區才切且只刷新一次陰影
assert.equal(zoneSwitch('tribula', -90, -115).changed, false);
const sw = zoneSwitch('tribula', -72, -132);
assert.equal(sw.zone, 'tree-palace-band');
assert.equal(sw.shadowRefresh, true);
assert.equal(zoneSwitch('tree-palace-band', -72, -132).shadowRefresh, false);
// shadow list：主體保留、裝飾 mobile 不投、透明永不投
assert.equal(shadowCaster({ kind: 'structure' }, 'mobile'), true);
assert.equal(shadowCaster({ kind: 'decoration' }, 'mobile'), false);
assert.equal(shadowCaster({ kind: 'decoration' }, 'desktop'), true);
assert.equal(shadowCaster({ kind: 'structure', transparent: true }, 'desktop'), false);
// 西南機位在目標西南、預算不放寬；旅人裝飾 only
assert.ok(SOUTHWEST_VIEW.camera.position[0] < SOUTHWEST_VIEW.camera.target[0]);
assert.ok(SOUTHWEST_VIEW.camera.position[2] > SOUTHWEST_VIEW.camera.target[2]);
assert.equal(SOUTHWEST_VIEW.budgets.phone.draw_calls, 800);
assert.equal(BLACK_CLOAK_TRAVELER.decorationOnly, true);
console.log('outdoor-perf tests pass');
