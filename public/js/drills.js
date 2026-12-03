/**
 * Module phân tích lỗi Jamo theo cặp nhầm lẫn, tạo bài luyện Trị Điểm Yếu
 * và đánh giá Độ Sẵn Sàng In-Game thật (tránh "pass ảo" sau 1 lần may mắn).
 * Thuần ESM — dùng chung giữa trình duyệt và Node tests.
 */
import { HangulEngine } from './hangul-engine.js';

export const DEFAULT_TEAM_CONFUSION_PAIRS = [
    { expected: '딩', actual: '덩' },
    { expected: '현', actual: '헌' },
    { expected: '위', actual: '익' },
    { expected: '톤', actual: '돈' },
    { expected: '드', actual: '도' },
    { expected: '르', actual: '프' },
    { expected: '효', actual: '호' },
    { expected: '광', actual: '팡' },
    { expected: '산', actual: '잔' },
    { expected: '형', actual: '헝' },
    { expected: '최', actual: '친' },
    { expected: '페', actual: '메' },
    { expected: '섀', actual: '새' },
    { expected: '몬', actual: '온' },
    { expected: '환', actual: '한' },
    { expected: '플', actual: '틀' },
    { expected: '드', actual: '트' },
    { expected: '성', actual: '정' },
    { expected: '별', actual: '벌' },
    { expected: '레', actual: '헤' }
];

const JAMO_PAIR_TIPS = {
    'ㅣ|ㅓ': 'nhầm ㅣ (L) thành ㅓ (J) — nhìn kỹ nét dọc có gạch ngang ở giữa hay không',
    'ㅓ|ㅕ': '1 gạch ㅓ (J) vs 2 gạch ㅕ (U)',
    'ㅗ|ㅛ': '1 gạch ㅗ (H) vs 2 gạch ㅛ (Y)',
    'ㅏ|ㅑ': '1 gạch ㅏ (K) vs 2 gạch ㅑ (I)',
    'ㅜ|ㅠ': '1 nét xuống ㅜ (N) vs 2 nét xuống ㅠ (B)',
    'ㅏ|ㅘ': 'nguyên âm đơn ㅏ (K) vs nguyên âm ghép ㅘ (H+K)',
    'ㅐ|ㅒ': 'ㅐ (O) vs ㅒ (Shift+O) — nhìn kỹ 2 gạch ngang',
    'ㅔ|ㅖ': 'ㅔ (P) vs ㅖ (Shift+P) — nhìn kỹ 2 gạch ngang',
    'ㄷ|ㅌ': 'ㄷ (E) vs ㅌ (X, có thêm gạch giữa)',
    'ㄱ|ㅍ': 'ㄱ (R) vs ㅍ (V)',
    'ㄹ|ㅍ': 'ㄹ (F) vs ㅍ (V)',
    'ㅁ|ㅍ': 'ㅁ (A) vs ㅍ (V)',
    'ㅌ|ㅍ': 'ㅌ (X) vs ㅍ (V)',
    'ㅅ|ㅈ': 'ㅅ (T) vs ㅈ (W, có gạch ngang trên đầu)',
    'ㅈ|ㅊ': 'ㅈ (W) vs ㅊ (C, có dấu chấm/nét trên đỉnh)',
    'ㅁ|ㅇ': 'ô vuông ㅁ (A) vs vòng tròn ㅇ (D)',
    'ㄹ|ㅎ': 'ㄹ (F) vs ㅎ (G)',
    'ㅡ|ㅗ': 'nét ngang ㅡ (M) vs ㅗ (H)',
    'ㅡ|ㅜ': 'nét ngang ㅡ (M) vs ㅜ (N)'
};

function getPairTip(jExpected, jActual) {
    if (!jExpected || !jActual || jExpected === jActual) return '';
    return (
        JAMO_PAIR_TIPS[`${jExpected}|${jActual}`] ||
        JAMO_PAIR_TIPS[`${jActual}|${jExpected}`] ||
        ''
    );
}

/**
 * So sánh đáp án đúng và chuỗi người chơi gõ để chỉ ra đúng 1-2 lỗi Jamo cốt lõi + phím 2-Set.
 */
export function diagnoseMistakeDiff(target, typed) {
    const expChars = [...String(target || '')];
    const actChars = [...String(typed || '')];
    if (expChars.length === 0) return '';
    if (actChars.length === 0) {
        const firstJamos = HangulEngine.decomposeChar(expChars[0]);
        const keys = firstJamos.map((j) => HangulEngine.getKeyForJamo(j) || j).join('');
        return `Gợi ý chữ đầu "${expChars[0]}": [${firstJamos.join('+')}] (phím ${keys.toUpperCase()})`;
    }

    const hints = [];
    const maxCheck = Math.min(expChars.length, actChars.length);
    for (let i = 0; i < maxCheck; i++) {
        const ec = expChars[i];
        const ac = actChars[i];
        if (ec === ac) continue;
        const ej = HangulEngine.decomposeChar(ec);
        const aj = HangulEngine.decomposeChar(ac);
        let diffTip = '';
        const jLen = Math.min(ej.length, aj.length);
        for (let k = 0; k < jLen; k++) {
            if (ej[k] !== aj[k]) {
                const kExp = (HangulEngine.getKeyForJamo(ej[k]) || ej[k]).toUpperCase();
                const kAct = (HangulEngine.getKeyForJamo(aj[k]) || aj[k]).toUpperCase();
                const special = getPairTip(ej[k], aj[k]);
                diffTip = special
                    ? `${special}`
                    : `nhầm ${ej[k]} (${kExp}) → ${aj[k]} (${kAct})`;
                break;
            }
        }
        if (!diffTip) {
            const kExp = ej.map((j) => (HangulEngine.getKeyForJamo(j) || j).toUpperCase()).join('');
            diffTip = `[${ej.join('+')}] phím ${kExp}`;
        }
        hints.push(`${ec} ≠ ${ac}: ${diffTip}`);
        if (hints.length >= 2) break;
    }

    if (hints.length === 0 && actChars.length !== expChars.length) {
        return `Độ dài chưa khớp (cần ${expChars.length} chữ, bạn gõ ${actChars.length} chữ).`;
    }
    return hints.join(' • ');
}

/**
 * Tạo chuỗi mục tiêu cho chế độ 🎯 Trị Điểm Yếu:
 * ưu tiên trộn các cặp hay nhìn nhầm của chính người chơi + cặp lỗi top của team.
 */
export function buildTargetedDrillTarget({
    length = 6,
    confusionPairs = [],
    weakChars = {},
    fallbackPool = [],
    recentTargets = [],
    rng = Math.random
} = {}) {
    const pick = (arr) => arr[Math.floor(rng() * arr.length)];
    const pairPool = [];

    for (const p of confusionPairs || []) {
        if (p?.expected && p?.actual) {
            pairPool.push(p.expected, p.actual);
        }
    }
    for (const wKey of Object.keys(weakChars || {})) {
        if ((weakChars[wKey]?.wrong || 0) > 0) {
            pairPool.push(wKey);
        }
    }
    for (const dp of DEFAULT_TEAM_CONFUSION_PAIRS) {
        pairPool.push(dp.expected, dp.actual);
    }

    const safeFallback = fallbackPool.length > 0
        ? fallbackPool
        : DEFAULT_TEAM_CONFUSION_PAIRS.flatMap((p) => [p.expected, p.actual]);

    for (let attempt = 0; attempt < 25; attempt++) {
        const out = [];
        // Tạo ít nhất 1 cặp đối chiếu gần nhau để mắt tập phân biệt nét (ưu tiên 85% cặp lỗi của chính người chơi)
        const basePairs = (confusionPairs && confusionPairs.length > 0 && rng() < 0.85)
            ? confusionPairs
            : DEFAULT_TEAM_CONFUSION_PAIRS;
        const chosenPair = pick(basePairs);
        if (chosenPair?.expected && chosenPair?.actual && length >= 3) {
            out.push(chosenPair.expected);
            if (rng() < 0.75) out.push(chosenPair.actual);
        }

        while (out.length < length) {
            const source = rng() < 0.75 && pairPool.length > 0 ? pairPool : safeFallback;
            out.push(pick(source));
        }

        // Xáo trộn nhẹ vị trí để không bị đoán quy luật đứng cạnh nhau cố định
        for (let i = out.length - 1; i > 0; i--) {
            const j = Math.floor(rng() * (i + 1));
            [out[i], out[j]] = [out[j], out[i]];
        }

        const candidate = out.slice(0, length).join('');
        if (!recentTargets.includes(candidate)) return candidate;
    }

    return Array.from({ length }, () => pick(safeFallback)).join('');
}

/**
 * Đánh giá Độ Sẵn Sàng In-Game thật dựa trên phong độ gần đây (không tin mù 1 bài Test pass may mắn).
 */
export function assessInGameReadiness({
    completed = false,
    lv4Stats = null,
    recentTestPassCount = 0,
    recentTestTotal = 0
} = {}) {
    const lv4Total = lv4Stats ? Number(lv4Stats.solved || 0) + Number(lv4Stats.errors || 0) : 0;
    const lv4Acc = lv4Stats ? Number(lv4Stats.accuracyPct ?? 100) : 100;
    const lv4AvgSec = lv4Stats ? Number(lv4Stats.avgSec || 0) : 0;

    if (!completed) {
        return {
            status: 'not_ready',
            tier: 'improve',
            label: 'Chưa xong lộ trình Lv.1→4',
            lv4Acc,
            lv4AvgSec
        };
    }

    // Nếu đã từng pass Test nhưng chưa có dữ liệu rolling Lv.4 -> fallback về Pass
    if (lv4Total < 5) {
        return {
            status: 'combat_ready',
            tier: 'pass',
            label: '🟢 Đạt chuẩn Lv.4',
            lv4Acc,
            lv4AvgSec
        };
    }

    const fastEnough = lv4AvgSec === 0 || lv4AvgSec <= 10.5;
    const acceptableSpeed = lv4AvgSec === 0 || lv4AvgSec <= 13.0;
    const stableTests = recentTestTotal === 0 || recentTestPassCount / recentTestTotal >= 0.5;

    if (lv4Acc >= 90 && fastEnough && stableTests) {
        return {
            status: 'combat_ready',
            tier: 'pass',
            label: '🟢 Sẵn sàng In-Game',
            lv4Acc,
            lv4AvgSec
        };
    }

    if (lv4Acc >= 70 && acceptableSpeed) {
        return {
            status: 'almost_ready',
            tier: 'improve',
            label: `🟡 Phong độ chưa ổn (${lv4Acc}% • ${lv4AvgSec.toFixed(1)}s)`,
            lv4Acc,
            lv4AvgSec
        };
    }

    return {
        status: 'false_pass',
        tier: 'urgent',
        label: `🔴 Pass ảo — Dễ tạch (${lv4Acc}% • ${lv4AvgSec.toFixed(1)}s)`,
        lv4Acc,
        lv4AvgSec
    };
}
