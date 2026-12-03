'use strict';

// ---------- 役の定義 ----------
const count = (dice, n) => dice.filter(d => d === n).length;
const sum = dice => dice.reduce((a, b) => a + b, 0);
const counts = dice => [1, 2, 3, 4, 5, 6].map(n => count(dice, n));
const sortedKey = dice => [...dice].sort().join('');

const CATEGORIES = [
  { id: 'ones',   label: 'エース (1の目)',  upper: true, calc: d => count(d, 1) * 1 },
  { id: 'twos',   label: 'デュース (2の目)', upper: true, calc: d => count(d, 2) * 2 },
  { id: 'threes', label: 'トレイ (3の目)',   upper: true, calc: d => count(d, 3) * 3 },
  { id: 'fours',  label: 'フォア (4の目)',   upper: true, calc: d => count(d, 4) * 4 },
  { id: 'fives',  label: 'ファイブ (5の目)', upper: true, calc: d => count(d, 5) * 5 },
  { id: 'sixes',  label: 'シックス (6の目)', upper: true, calc: d => count(d, 6) * 6 },
  { id: 'choice', label: 'チョイス(全部の合計)', calc: d => sum(d) },
  { id: 'four',   label: 'フォーカード(同じ目4つ以上)', calc: d => counts(d).some(c => c >= 4) ? sum(d) : 0 },
  { id: 'full',   label: 'フルハウス(3つ+2つ)', calc: d => {
      const c = counts(d).filter(x => x > 0).sort();
      return c.length === 2 && c[0] === 2 && c[1] === 3 ? sum(d) : 0;
  } },
  { id: 'small',  label: 'スモールストレート(1-2-3-4-5)', calc: d => sortedKey(d) === '12345' ? 15 : 0 },
  { id: 'big',    label: 'ビッグストレート(2-3-4-5-6)',   calc: d => sortedKey(d) === '23456' ? 30 : 0 },
  { id: 'yacht',  label: 'ヨット(5つ全部同じ)', calc: d => counts(d).some(c => c === 5) ? 50 : 0 },
];

const BONUS_LINE = 63;   // 上段の合計がこれ以上でボーナス
const BONUS_POINT = 35;
const MAX_ROLLS = 3;

// ---------- 状態 ----------
const state = {};

function newGame() {
  state.dice = [null, null, null, null, null];
  state.held = [false, false, false, false, false];
  state.rollsLeft = MAX_ROLLS;
  state.scores = {};
  CATEGORIES.forEach(c => { state.scores[c.id] = null; });
  render(false);
}

const hasRolled = () => state.dice[0] !== null;
const filledCount = () => CATEGORIES.filter(c => state.scores[c.id] !== null).length;
const isGameOver = () => filledCount() === CATEGORIES.length;

function upperTotal() {
  return CATEGORIES.filter(c => c.upper)
    .reduce((a, c) => a + (state.scores[c.id] ?? 0), 0);
}
function bonus() { return upperTotal() >= BONUS_LINE ? BONUS_POINT : 0; }
function grandTotal() {
  const all = CATEGORIES.reduce((a, c) => a + (state.scores[c.id] ?? 0), 0);
  return all + bonus();
}

// ---------- 操作 ----------
function rollDice() {
  if (state.rollsLeft <= 0 || isGameOver()) return;
  state.dice = state.dice.map((d, i) =>
    (state.held[i] && d !== null) ? d : Math.floor(Math.random() * 6) + 1);
  state.rollsLeft--;
  render(true);
}

function toggleHold(i) {
  if (!hasRolled() || state.rollsLeft === 0 || isGameOver()) return;
  state.held[i] = !state.held[i];
  render(false);
}

function chooseCategory(id) {
  if (!hasRolled() || state.scores[id] !== null || isGameOver()) return;
  const cat = CATEGORIES.find(c => c.id === id);
  state.scores[id] = cat.calc(state.dice);
  // 次のターンの準備
  state.dice = [null, null, null, null, null];
  state.held = [false, false, false, false, false];
  state.rollsLeft = MAX_ROLLS;
  render(false);
}

// ---------- 描画 ----------
const PIPS = {
  1: [5], 2: [1, 9], 3: [1, 5, 9],
  4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9],
};

function dieHTML(value, i, animate) {
  const held = state.held[i];
  const cls = ['die'];
  if (value === null) cls.push('blank');
  if (held) cls.push('held');
  if (animate && !held) cls.push('rolling');
  const pips = value === null ? '' :
    [1, 2, 3, 4, 5, 6, 7, 8, 9]
      .map(p => `<span class="pip${PIPS[value].includes(p) ? ' on' : ''}"></span>`).join('');
  const label = value === null ? 'まだ振っていないサイコロ'
    : `${value}の目${held ? '(キープ中)' : ''}`;
  return `<button type="button" class="${cls.join(' ')}" data-index="${i}" aria-label="${label}" aria-pressed="${held}">${pips}</button>`;
}

function scoreRowHTML(cat) {
  const fixed = state.scores[cat.id];
  let cell;
  if (fixed !== null) {
    cell = `<td class="num fixed">${fixed}</td>`;
  } else if (hasRolled()) {
    cell = `<td class="num"><button type="button" class="pick" data-cat="${cat.id}">${cat.calc(state.dice)}</button></td>`;
  } else {
    cell = `<td class="num empty">-</td>`;
  }
  return `<tr><th scope="row">${cat.label}</th>${cell}</tr>`;
}

function render(animate) {
  document.getElementById('dice').innerHTML =
    state.dice.map((d, i) => dieHTML(d, i, animate)).join('');

  // メッセージ
  const msg = document.getElementById('message');
  if (isGameOver()) {
    msg.textContent = `ゲーム終了! 合計 ${grandTotal()} 点`;
  } else if (!hasRolled()) {
    msg.textContent = 'サイコロを振ってターンを始めましょう';
  } else if (state.rollsLeft > 0) {
    msg.textContent = '残したいサイコロをタップ。振り直すか、右の点数をタップして役を決めます';
  } else {
    msg.textContent = '振り直しは終わり。点数をタップして役を決めてください';
  }

  // ボタン
  const roll = document.getElementById('roll');
  roll.textContent = state.rollsLeft === MAX_ROLLS
    ? 'サイコロを振る' : `振り直す(あと${state.rollsLeft}回)`;
  roll.disabled = state.rollsLeft === 0 || isGameOver();

  // ターン表示
  document.getElementById('turn').textContent = isGameOver()
    ? '終了' : `ターン ${filledCount() + 1} / ${CATEGORIES.length}`;

  // スコアカード
  const upper = CATEGORIES.filter(c => c.upper);
  const lower = CATEGORIES.filter(c => !c.upper);
  const up = upperTotal();
  document.getElementById('card').innerHTML =
    upper.map(scoreRowHTML).join('') +
    `<tr class="sub"><th scope="row">上段の合計(${BONUS_LINE}点以上でボーナス${BONUS_POINT}点)</th>
       <td class="num">${up} / ${BONUS_LINE}</td></tr>` +
    `<tr class="sub"><th scope="row">ボーナス</th><td class="num">${bonus()}</td></tr>` +
    lower.map(scoreRowHTML).join('') +
    `<tr class="total"><th scope="row">合計</th><td class="num">${grandTotal()}</td></tr>`;
}

// ---------- イベント ----------
document.getElementById('roll').addEventListener('click', rollDice);
document.getElementById('restart').addEventListener('click', () => {
  if (filledCount() === 0 || isGameOver() || confirm('今のゲームを破棄して最初からやり直しますか?')) newGame();
});
document.getElementById('dice').addEventListener('click', e => {
  const btn = e.target.closest('.die');
  if (btn) toggleHold(Number(btn.dataset.index));
});
document.getElementById('card').addEventListener('click', e => {
  const btn = e.target.closest('.pick');
  if (btn) chooseCategory(btn.dataset.cat);
});

newGame();
