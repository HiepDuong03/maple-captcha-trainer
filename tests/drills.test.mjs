import test from 'node:test';
import assert from 'node:assert/strict';
import {
    diagnoseMistakeDiff,
    buildTargetedDrillTarget,
    assessInGameReadiness
} from '../public/js/drills.js';
import { classifyMemberAndRecommend } from '../public/js/stats.js';

test('diagnoseMistakeDiff explains exact vowel and consonant stroke mistakes in Vietnamese', () => {
    const tip1 = diagnoseMistakeDiff('현', '헌');
    assert.match(tip1, /현 ≠ 헌/);
    assert.match(tip1, /ㅓ \(J\) vs 2 gạch ㅕ \(U\)/);

    const tip2 = diagnoseMistakeDiff('딩', '덩');
    assert.match(tip2, /딩 ≠ 덩/);
    assert.match(tip2, /ㅣ \(L\)/);

    const tip3 = diagnoseMistakeDiff('톤', '돈');
    assert.match(tip3, /톤 ≠ 돈/);
    assert.match(tip3, /ㄷ \(E\) vs ㅌ \(X/);

    const tipEmpty = diagnoseMistakeDiff('강', '');
    assert.match(tipEmpty, /RKD/);
});

test('buildTargetedDrillTarget prioritizes player confusion pairs and respects requested length', () => {
    const target = buildTargetedDrillTarget({
        length: 6,
        confusionPairs: [{ expected: '딩', actual: '덩', count: 10 }],
        fallbackPool: ['가', '나', '다'],
        recentTargets: [],
        rng: () => 0.1
    });
    assert.equal([...target].length, 6);
    assert.ok(target.includes('딩') || target.includes('덩'));
});

test('assessInGameReadiness flags false-pass players vs combat-ready players', () => {
    // 1 lucky test pass, but rolling Lv.4 is 46.7% at 13.3s with 1/15 recent tests -> false_pass
    const falsePass = assessInGameReadiness({
        completed: true,
        lv4Stats: { solved: 200, errors: 90, accuracyPct: 46.7, avgSec: 13.33 },
        recentTestPassCount: 1,
        recentTestTotal: 15
    });
    assert.equal(falsePass.status, 'false_pass');
    assert.equal(falsePass.tier, 'urgent');

    // Almost ready (like Bảo at 76.7% / 11.6s) -> almost_ready
    const almostReady = assessInGameReadiness({
        completed: true,
        lv4Stats: { solved: 137, errors: 30, accuracyPct: 76.7, avgSec: 11.64 },
        recentTestPassCount: 2,
        recentTestTotal: 4
    });
    assert.equal(almostReady.status, 'almost_ready');
    assert.equal(almostReady.tier, 'improve');

    // True combat ready (>=90%, <=10.5s, stable recent tests) -> combat_ready
    const ready = assessInGameReadiness({
        completed: true,
        lv4Stats: { solved: 80, errors: 5, accuracyPct: 93.3, avgSec: 8.9 },
        recentTestPassCount: 4,
        recentTestTotal: 5
    });
    assert.equal(ready.status, 'combat_ready');
    assert.equal(ready.tier, 'pass');

    // classifyMemberAndRecommend catches false-pass even when completed=true
    const flagged = classifyMemberAndRecommend({
        name: 'tphuc',
        solved: 1766,
        completed: true,
        lv4Stats: { solved: 200, errors: 90, accuracyPct: 46.7, avgSec: 13.33 },
        recentTestPassCount: 1,
        recentTestTotal: 15,
        topConfusionPairs: [{ expected: '딩', actual: '덩', count: 12 }],
        topWeakChars: [{ char: '도', mistakes: 10 }]
    });
    assert.equal(flagged.tier, 'urgent');
    assert.match(flagged.badge, /Pass ảo/);
    assert.match(flagged.advice, /딩→덩/);
});
