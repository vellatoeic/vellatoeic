// 단어 게임 (2026-12-09 Vella: 단어일기 단어를 휴대폰 게임하듯 외우기). 화면 app/class/voca · 테스트 tests/voca-game.test.ts
// 단어일기 DAY n(30단어)을 10단어씩 3스테이지로 나눠 4지선다로 풀어요. 틀린 문제는 스테이지 끝에 다시 나와요. DB 없이 계산해요.

export type VocaItem = [word: string, meaning: string];
export type VocaQuestion = {
  word: string;
  meaning: string;
  dir: "meaning" | "word"; // meaning = 영어를 보고 뜻 고르기 · word = 뜻을 보고 영어 고르기
  prompt: string;
  answer: string;
  options: string[];
};

export const STAGE_SIZE = 10;
export const VOCA_DAYS = 18; // 단어일기 DAY 1~18 (voca_answers Test 1~18)

// 같은 씨앗이면 같은 순서 (테스트용). 게임에서는 시작할 때마다 새 씨앗을 줘요.
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function shuffled<T>(list: T[], rand: () => number): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

// 빈 칸을 뺀 단어를 10개씩 스테이지로
export function stagesOf(items: VocaItem[]): VocaItem[][] {
  const clean = items.filter(([w, m]) => w?.trim() && m?.trim());
  const out: VocaItem[][] = [];
  for (let i = 0; i < clean.length; i += STAGE_SIZE) out.push(clean.slice(i, i + STAGE_SIZE));
  return out;
}

const bare = (s: string) => s.replace(/[\s~]/g, "");
export function sameSense(a: string, b: string): boolean {
  const x = bare(a), y = bare(b);
  if (!x || !y) return false;
  return x === y || (x.length >= 3 && y.includes(x)) || (y.length >= 3 && x.includes(y));
}

// 문제 하나: 정답 + 같은 DAY의 다른 단어 3개 (정답과 글자가 같은 보기는 빼요)
export function questionFor(item: VocaItem, pool: VocaItem[], dir: VocaQuestion["dir"], rand: () => number): VocaQuestion {
  const [word, meaning] = item;
  const pick = (x: VocaItem) => (dir === "meaning" ? x[1] : x[0]);
  const answer = pick(item);
  // 정답이 둘이 되지 않게: 같은 뜻(또는 같은 단어)인 다른 줄, 뜻이 서로 겹치는 줄(예: '불구하고' · '그럼에도 불구하고')은 보기에서 빼요 (2026-12-22)
  const twin = (x: VocaItem) => x !== item && (sameSense(x[1], meaning) || x[0].trim() === word.trim());
  const others = [...new Set(shuffled(pool.filter((x) => !twin(x)), rand).map(pick).filter((v) => v && v !== answer))].slice(0, 3);
  return { word, meaning, dir, prompt: dir === "meaning" ? word : meaning, answer, options: shuffled([answer, ...others], rand) };
}

// 한 스테이지 문제: 단어마다 한 문제, 순서를 섞고 방향(뜻 고르기 / 영어 고르기)을 번갈아요
export function stageQuestions(stage: VocaItem[], pool: VocaItem[], seed: number): VocaQuestion[] {
  const rand = rng(seed);
  return shuffled(stage, rand).map((item, i) => questionFor(item, pool, i % 2 === 0 ? "meaning" : "word", rand));
}

// 별: 한 번도 안 틀리면 3개, 2번까지 2개, 그 밖은 1개 (끝까지 하면 1개는 받아요)
export const starsFor = (mistakes: number) => (mistakes === 0 ? 3 : mistakes <= 2 ? 2 : 1);

// 열린 DAY: 오늘까지 한 수업 횟수만큼 (단어일기 DAY n = n번째 수업 날 숙제), 최대 18
export const openDays = (classDaysDone: number) => Math.max(0, Math.min(VOCA_DAYS, classDaysDone));

// 단어 게임 대상: 시작반 · 문풀반 · 속성반 모두 (2026-12-09 Vella: 문풀반도 보이게). 단어는 모두 같은 단어일기 자료(Test 1~18)예요.
export const vocaEligible = (a: { course: string }) => a.course === "start" || a.course === "solve" || a.course === "intensive";

// 기록 열쇠: 단어일기는 DAY 번호, 특별 게임(답안 표)은 'set-이름'
export const vocaStoreKey = (cohort: string, day: number | string, stage: number) => `vella-voca:${cohort}:${day}:${stage}`;
export const SET_NO = 1000; // 특별 게임 번호는 1001부터 (화면 안에서만 쓰는 번호 · 기록은 이름으로)
