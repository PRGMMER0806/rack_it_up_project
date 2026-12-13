const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const form = $('#setup-form');
const area = $('#game-area');
const panel = $('#play-panel');
const scoreEl = $('#score');
const streakEl = $('#streak');
const sparksEl = $('#sparks');
const activityParams = new URLSearchParams(window.location.search);
const guidedGameMode = activityParams.get('guided_game') === '1';
const guidedActivityMode = activityParams.get('guided') === '1';
const guidedRecallMode = guidedActivityMode && activityParams.get('activity_type') === 'memorization';
let guidedGameFinished = false;
let guidedRecallStarted = false;
if (activityParams.get('integration') === '1' && activityParams.get('topic')) {
  $('#topic').value = activityParams.get('topic').slice(0, 100);
}
const saved = JSON.parse(localStorage.getItem('recall-arcade-profile') || '{}');
const modes = ['crossword','jumble','hangman','error','rebus','ascii','word-search','diagram','match'];
const modeNames = {crossword:'Crossword',jumble:'Word Jumble',hangman:'Hangman',error:'Error Detective',rebus:'Picture Rebus',ascii:'ASCII Riddle','word-search':'Word Search',diagram:'Diagram Label Blitz',match:'Memory Match'};
const modeIcons = {crossword:'▦',jumble:'⤨',hangman:'♙',error:'⌕',rebus:'▣',ascii:'⌘','word-search':'▤',diagram:'◇',match:'▧'};
const state = { data: null, mode: 'crossword', score: saved.xp || 0, sparks: saved.sparks || 0, streak: 0, solved: new Set(), rewarded: new Set(saved.rewarded || []), currentHangman: 0, mistakes: 0, rebusIndex: 0, asciiIndex: 0, diagramSolved: false, matchCards: [], matchOpen: [], matchFound: new Set(), foundWords: new Set(), foundTargets: new Set(), revealedTargets: new Set(), wordStart: null, errorTarget: 0, errorSolved: false };
let toastTimer;
scoreEl.textContent = String(state.score).padStart(3, '0'); sparksEl.textContent = state.sparks;

function toast(message) {
  const node = $('#toast'); node.textContent = message; node.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => node.classList.remove('show'), 2100);
}
function reward(id, xp = 10, sparks = 3) {
  if (state.rewarded.has(id)) { toast('Already claimed for this recall set. Keep your streak going!'); return false; }
  state.rewarded.add(id); state.score += xp; state.sparks += sparks; state.streak += 1;
  scoreEl.textContent = String(state.score).padStart(3, '0'); sparksEl.textContent = state.sparks; streakEl.textContent = state.streak;
  localStorage.setItem('recall-arcade-profile', JSON.stringify({xp:state.score,sparks:state.sparks,rewarded:[...state.rewarded].slice(-400)}));
  toast(`+${xp} XP · +${sparks} Sparks`); return true;
}
function finishGuidedGame({ revealedAll = false } = {}) {
  if ((!guidedGameMode && !guidedRecallMode) || guidedGameFinished) return;
  guidedGameFinished = true;
  $('#feedback')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  if (guidedRecallMode) {
    setTimeout(() => recordGuidedRecall(revealedAll), 500);
    return;
  }
  setTimeout(() => window.parent.postMessage({ type: 'vidya-guided-game-complete' }, location.origin), 1100);
}

async function recordGuidedRecall(revealedAll) {
  const concepts = (activityParams.get('concept_ids') || activityParams.get('concept_id') || '').split(',').filter(Boolean);
  const total = Math.max(1, state.data?.terms?.length || 1);
  const recalled = state.mode === 'word-search'
    ? Math.max(0, state.foundTargets.size - state.revealedTargets.size)
    : (revealedAll ? 0 : total);
  const score = Math.max(0, Math.min(1, recalled / total));
  let tracked = false;
  try {
    const response = await fetch('/api/integration/activity', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        session_id: activityParams.get('session_id'), learner_id: activityParams.get('learner_id'),
        topic_id: activityParams.get('topic_id'), concept_ids: concepts,
        activity_type: 'memorization', activity_id: crypto.randomUUID(),
        evaluation: { score, is_correct: score >= 0.7, summary: revealedAll
          ? 'The learner revealed all remaining answers to finish the recall puzzle.'
          : `The learner completed the ${modeNames[state.mode]} without revealing the remaining answers.`,
          results: [{ correct: score >= 0.7 }] },
        submission: { mode: state.mode, topic: state.data?.topic, total_terms: total,
          recalled_without_reveal: recalled, revealed_terms: state.mode === 'word-search' ? [...state.revealedTargets] : [],
          completed: true },
      }),
    });
    tracked = response.ok;
    if (!response.ok) console.warn('Knowledge Tracker did not record the guided recall result.', await response.text());
  } catch (error) {
    console.warn('Knowledge Tracker could not record the guided recall result.', error);
  }
  if (!tracked) toast('Recall complete. The learning record could not be saved, but you can continue.');
  window.parent.postMessage({ type: 'vidya-guided-activity-complete', tracked }, location.origin);
}

function startGuidedRecall() {
  if (!guidedRecallMode || guidedRecallStarted) return;
  guidedRecallStarted = true;
  document.documentElement.classList.add('guided-recall');
  const chosenMode = modes[Math.floor(Math.random() * modes.length)];
  $('#game').value = chosenMode;
  $('#difficulty').value = 'medium';
  form.requestSubmit();
}
function miss() { state.streak = 0; streakEl.textContent = '0'; }
function esc(value) { return String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function rewardKey(mode, item = '') { return `${state.data.topic.toLowerCase()}:${mode}:${item || [...state.data.terms].map(t=>t.word).sort().join(',')}`; }
function cleanAnswer(value) { return value.toUpperCase().replace(/[^A-Z0-9]/g,''); }
function acceptsTerm(term,value) { return [term.word,...(term.aliases||[])].some(answer=>cleanAnswer(answer)===cleanAnswer(value)); }
function shuffle(list) { const out=[...list]; for(let i=out.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[out[i],out[j]]=[out[j],out[i]];} return out; }

form.addEventListener('submit', async event => {
  event.preventDefault();
  const button = $('.start-button');
  button.disabled = true; button.querySelector('span').textContent = 'Building your set…';
  try {
    const response = await fetch('/activities/api/generate', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ topic: $('#topic').value.trim(), difficulty: $('#difficulty').value, game: $('#game').value }) });
    const payload = await response.json();
    if (!response.ok) throw new Error(payload.detail || 'Could not build this set.');
    state.data = payload; state.solved.clear(); state.foundWords.clear(); state.foundTargets.clear(); state.revealedTargets.clear(); state.foundPaths = {}; state.wordStart = null; state.matchFound.clear(); state.matchOpen = []; state.matchCards = []; state.diagramSolved = false; state.errorSolved = false; state.rebusIndex = 0; state.asciiIndex = 0; state.currentHangman = 0;
    const requested = $('#game').value;
    state.mode = requested === 'mix' ? modes[Math.floor(Math.random()*modes.length)] : requested;
    $('#game-topic').textContent = `· ${payload.topic}`;
    area.hidden = false; render(); area.scrollIntoView({behavior:'smooth',block:'start'});
    toast(payload.source === 'ai' ? 'Fresh AI-made clues ready ✳' : 'Recall set ready ✳');
  } catch (error) { toast(error.message); }
  finally { button.disabled = false; button.querySelector('span').textContent = 'Build my game'; }
});

$('#new-set').addEventListener('click', () => form.requestSubmit());
$('.clear-topic').addEventListener('click', () => { $('#topic').value = ''; $('#topic').focus(); });
$$('.suggestions button').forEach(button => button.addEventListener('click', () => { $('#topic').value = button.textContent; form.requestSubmit(); }));
$('#game-tabs').addEventListener('click', event => { const button = event.target.closest('button[data-mode]'); if(button){state.mode=button.dataset.mode;render();} });

function render() {
  if (!state.data) return;
  $('#game-tabs').innerHTML = modes.map(mode=>`<button data-mode="${mode}" class="${mode===state.mode?'active':''}">${modeIcons[mode]} ${modeNames[mode]}</button>`).join('');
  $('#game-title').innerHTML = `${modeNames[state.mode]} <small id="game-topic">· ${esc(state.data.topic)}</small>`;
  if (state.mode === 'crossword') renderCrossword();
  if (state.mode === 'jumble') renderJumble();
  if (state.mode === 'hangman') renderHangman();
  if (state.mode === 'error') renderErrorDetective();
  if (state.mode === 'rebus') renderRebus();
  if (state.mode === 'ascii') renderAsciiRiddle();
  if (state.mode === 'word-search') renderWordSearch();
  if (state.mode === 'diagram') renderDiagram();
  if (state.mode === 'match') renderMemoryMatch();
}

function renderCrossword() {
  const {grid, clues} = state.data.crossword;
  const width = grid[0].length;
  panel.innerHTML = `<div class="game-columns"><div><p class="game-instructions">FILL THE GRID · CLICK A CELL AND TYPE</p><div class="grid-scroll"><div class="crossword-grid" style="grid-template-columns:repeat(${width},35px)">${grid.map((row,y)=>row.map((cell,x)=>cell ? `<label class="cross-cell" data-x="${x}" data-y="${y}">${cell.number?`<span class="cell-number">${cell.number}</span>`:''}<input aria-label="Row ${y+1} column ${x+1}" maxlength="1" data-answer="${cell.answer}" autocomplete="off"></label>` : '<span class="cross-cell block"></span>').join('')).join('')}</div></div><div class="actions"><button class="action-button primary" id="check-crossword">Check grid ↗</button><button class="action-button" id="reveal-crossword">Reveal a letter</button></div><p class="feedback" id="feedback"></p></div><div class="clue-list"><h3>ACROSS</h3><ol>${clues.across.map(item=>`<li value="${item.number}">${esc(item.clue)}</li>`).join('')}</ol><h3>DOWN</h3><ol>${clues.down.map(item=>`<li value="${item.number}">${esc(item.clue)}</li>`).join('')}</ol></div></div>`;
  const gridInputs = $$('.cross-cell input', panel);
  gridInputs.forEach(input => input.addEventListener('input', () => { input.value = input.value.toUpperCase().replace(/[^A-Z]/g,'').slice(-1); if(input.value) gridInputs[gridInputs.indexOf(input)+1]?.focus(); }));
  $('#check-crossword').addEventListener('click', () => {
    const inputs = $$('.cross-cell input', panel); let correct = 0;
    inputs.forEach(input => { const ok = input.value === input.dataset.answer; input.parentElement.classList.toggle('correct', ok); input.parentElement.classList.toggle('wrong', !!input.value && !ok); if(ok) correct++; });
    if(correct === inputs.length) { if(!state.solved.has('crossword')) {state.solved.add('crossword'); reward(rewardKey('crossword'),30,8);} $('#feedback').textContent = 'Perfect recall. Grid complete!'; finishGuidedGame(); }
    else {miss(); $('#feedback').textContent = `${correct} of ${inputs.length} letters are in place. Keep going.`; $('#feedback').classList.add('error');}
  });
  $('#reveal-crossword').addEventListener('click', () => { const blank = $$('.cross-cell input', panel).find(input => !input.value); if(blank){blank.value=blank.dataset.answer;blank.parentElement.classList.add('correct');toast('One letter revealed. Now retrieve the rest.');} });
}

function scramble(word) {
  let chars = word.split('');
  for(let i=chars.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[chars[i],chars[j]]=[chars[j],chars[i]];}
  if(chars.join('')===word) chars.push(chars.shift());
  return chars.join('');
}
function renderJumble() {
  const terms = state.data.terms;
  panel.innerHTML = `<p class="game-instructions">UNSCRAMBLE EACH TERM FROM ITS CLUE</p><div class="jumble-list">${terms.map((term,i)=>`<div class="jumble-item" data-index="${i}"><span class="jumble-word">${scramble(term.word)}</span><span class="jumble-clue">${esc(term.clue)}</span><input aria-label="Answer for clue ${i+1}" autocomplete="off" placeholder="TYPE THE TERM"><span class="feedback"></span></div>`).join('')}</div><div class="actions"><button class="action-button primary" id="check-jumble">Check answers ↗</button><button class="action-button" id="hint-jumble">Hint</button></div><p class="feedback" id="feedback"></p>`;
  $('#check-jumble').addEventListener('click', () => {
    let total = 0;
    $$('.jumble-item',panel).forEach(item=>{const term=terms[+item.dataset.index];const input=$('input',item);const ok=acceptsTerm(term,input.value);item.classList.toggle('correct',ok);item.classList.toggle('wrong',!!input.value&&!ok);if(ok)total++;});
    if(total===terms.length){if(!state.solved.has('jumble')){state.solved.add('jumble');reward(rewardKey('jumble'),25,7);}$('#feedback').textContent='Every term retrieved. Nice work!';finishGuidedGame();}else{miss();$('#feedback').textContent=`${total} of ${terms.length} correct. Read each clue again.`;$('#feedback').classList.add('error');}
  });
  $('#hint-jumble').addEventListener('click',()=>{const item=$$('.jumble-item',panel).find(row=>!row.classList.contains('correct'));if(item){const term=terms[+item.dataset.index];const input=$('input',item);input.placeholder=`Starts with ${term.word[0]} · ${term.word.length} letters`;toast('A small nudge, then recall the full word.');}});
}

function renderHangman() {
  state.currentHangman = Math.min(state.currentHangman, state.data.terms.length-1);
  state.mistakes = 0;
  const term = state.data.terms[state.currentHangman];
  const drawing = ['  +---+\n      |\n      |\n      |\n=========','  +---+\n  O   |\n      |\n      |\n=========','  +---+\n  O   |\n  |   |\n      |\n=========','  +---+\n  O   |\n /|   |\n      |\n=========','  +---+\n  O   |\n /|\\  |\n      |\n=========','  +---+\n  O   |\n /|\\  |\n /    |\n=========','  +---+\n  O   |\n /|\\  |\n / \\  |\n========='];
  panel.innerHTML = `<div class="hangman-layout"><pre class="hangman-drawing" id="drawing">${drawing[0]}</pre><div><p class="game-instructions">GUESS THE TERM · ${state.currentHangman+1} / ${state.data.terms.length}</p><p class="hangman-clue">${esc(term.clue)}</p><div class="hangman-answer" id="answer">${term.word.split('').map(()=>'<span class="hangman-slot"></span>').join('')}</div><div class="keyboard">${'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map(letter=>`<button class="key" data-letter="${letter}">${letter}</button>`).join('')}</div><p class="feedback" id="feedback"></p><button class="action-button primary" id="next-word" hidden>Next word ↗</button></div></div>`;
  const guessed = new Set();
  $$('.key',panel).forEach(key=>key.addEventListener('click',()=>{
    const letter=key.dataset.letter;key.disabled=true;guessed.add(letter);
    if(term.word.includes(letter)){[...term.word].forEach((ch,index)=>{if(ch===letter)$('#answer').children[index].textContent=ch;});}
    else state.mistakes++;
    $('#drawing').textContent=drawing[Math.min(state.mistakes,drawing.length-1)];
    const won=[...term.word].every(ch=>guessed.has(ch));
    if(won){if(!state.solved.has(`hangman-${state.currentHangman}`)){state.solved.add(`hangman-${state.currentHangman}`);reward(rewardKey('hangman',term.word),10,3);}$('#feedback').textContent='Term recalled.';$('#next-word').hidden=false;finishGuidedGame();}
    else if(state.mistakes>=6){miss();[...term.word].forEach((ch,index)=>$('#answer').children[index].textContent=ch);$('#feedback').textContent=`The word was ${term.word}. Give it another try next round.`;$('#feedback').classList.add('error');$('#next-word').hidden=false;}
  }));
  $('#next-word').addEventListener('click',()=>{state.currentHangman=(state.currentHangman+1)%state.data.terms.length;renderHangman();});
}

function renderErrorDetective() {
  const terms=state.data.terms.slice(0,6); state.errorTarget=Math.floor(Math.random()*terms.length); state.errorSolved=false;
  panel.innerHTML=`<p class="game-instructions">ONE PAIR IS WRONG · FIND THE TERM WITH THE MISMATCHED DEFINITION</p><div class="detective-list">${terms.map((term,i)=>`<button class="detective-card" data-index="${i}"><b>${esc(term.word)}</b><span>${esc(i===state.errorTarget?terms[(i+1)%terms.length].clue:term.clue)}</span><i>?</i></button>`).join('')}</div><p id="feedback" class="feedback" aria-live="polite"></p>`;
  $$('.detective-card',panel).forEach(card=>card.addEventListener('click',()=>{
    if(state.errorSolved)return;
    if(+card.dataset.index===state.errorTarget){state.errorSolved=true;card.classList.add('correct');$$('.detective-card',panel).forEach(node=>node.disabled=true);$('#feedback').textContent='Mismatch found. Good fact-checking.';reward(rewardKey('error-detective',terms[state.errorTarget].word),12,4);finishGuidedGame();}
    else {card.classList.add('wrong');miss();$('#feedback').textContent='That pairing is accurate. Check another one.';$('#feedback').classList.add('error');setTimeout(()=>card.classList.remove('wrong'),800);}
  }));
}

function renderRebus() {
  const term=state.data.terms[state.rebusIndex%state.data.terms.length];
  const pieces=term.picture.split('+').map(piece=>piece.trim()).filter(Boolean);
  panel.innerHTML=`<div class="puzzle-stage"><p class="game-instructions">PICTURE REBUS · WHAT TERM DO THESE CLUES BUILD?</p><div class="rebus-pictures">${pieces.map((piece,i)=>`${i?'<b class="plus-sign">+</b>':''}<span class="picture-tile" role="img" aria-label="Picture clue">${esc(piece)}</span>`).join('')}</div><div class="answer-row"><input id="rebus-answer" aria-label="Your answer" autocomplete="off" placeholder="TYPE THE TERM"><button id="check-rebus" class="action-button primary">Check ↗</button></div><div class="actions"><button id="hint-rebus" class="action-button">Small hint</button><button id="next-rebus" class="action-button" hidden>Next rebus ↗</button></div><p id="rebus-hint" class="soft-hint" hidden></p><p id="feedback" class="feedback" aria-live="polite"></p></div>`;
  const check=()=>{const input=$('#rebus-answer');if(acceptsTerm(term,input.value)){input.disabled=true;$('#check-rebus').disabled=true;$('#feedback').textContent='Picture clue solved.';reward(rewardKey('picture-rebus',term.word),10,3);$('#next-rebus').hidden=false;finishGuidedGame();}else{miss();$('#feedback').textContent='Not quite. Look at how the pictures combine.';$('#feedback').classList.add('error');input.focus();}};
  $('#check-rebus').addEventListener('click',check);$('#rebus-answer').addEventListener('keydown',event=>{if(event.key==='Enter')check();});
  $('#hint-rebus').addEventListener('click',()=>{$('#rebus-hint').hidden=false;$('#rebus-hint').textContent=term.hint;$('#rebus-answer').focus();toast('Hint shown — try the answer again.');});
  $('#next-rebus').addEventListener('click',()=>{state.rebusIndex++;renderRebus();});
}

function renderAsciiRiddle() {
  const term=state.data.terms[state.asciiIndex%state.data.terms.length];
  panel.innerHTML=`<div class="puzzle-stage"><p class="game-instructions">ASCII RIDDLE · READ THE SKETCH, NAME THE CONCEPT</p><pre class="ascii-art" aria-label="ASCII diagram clue">${esc(term.diagram)}</pre><div class="answer-row"><input id="ascii-answer" aria-label="Your answer" autocomplete="off" placeholder="WHAT DOES THE DIAGRAM SHOW?"><button id="check-ascii" class="action-button primary">Check ↗</button></div><div class="actions"><button id="hint-ascii" class="action-button">Small hint</button><button id="next-ascii" class="action-button" hidden>Next riddle ↗</button></div><p id="ascii-hint" class="soft-hint" hidden></p><p id="feedback" class="feedback" aria-live="polite"></p></div>`;
  const check=()=>{const input=$('#ascii-answer');if(acceptsTerm(term,input.value)){input.disabled=true;$('#check-ascii').disabled=true;$('#feedback').textContent='Diagram decoded.';reward(rewardKey('ascii-riddle',term.word),12,4);$('#next-ascii').hidden=false;finishGuidedGame();}else{miss();$('#feedback').textContent='Try reading the diagram another way.';$('#feedback').classList.add('error');input.focus();}};
  $('#check-ascii').addEventListener('click',check);$('#ascii-answer').addEventListener('keydown',event=>{if(event.key==='Enter')check();});
  $('#hint-ascii').addEventListener('click',()=>{$('#ascii-hint').hidden=false;$('#ascii-hint').textContent=term.hint;$('#ascii-answer').focus();toast('Hint shown — take another guess.');});
  $('#next-ascii').addEventListener('click',()=>{state.asciiIndex++;renderAsciiRiddle();});
}

function renderWordSearch() {
  state.wordStart=null;
  const {grid,targets,solutions}=state.data.word_search;const size=grid.length;
  panel.innerHTML=`<div class="word-search-layout"><div><p class="game-instructions">READ A DEFINITION · FIND ONE ACCEPTED TERM · 8 DIRECTIONS · REVERSED WORDS COUNT</p><div class="word-grid-wrap"><div class="word-grid" style="grid-template-columns:repeat(${size},minmax(24px,1fr))">${grid.map((row,y)=>row.map((letter,x)=>`<button class="word-cell" data-x="${x}" data-y="${y}">${letter}</button>`).join('')).join('')}</div></div><div class="actions"><button id="reveal-word" class="action-button">Reveal an answer</button></div></div><aside class="word-bank"><h3>DEFINITION CLUES</h3><ol class="definition-list">${targets.map((target,i)=>`<li data-target="${target.id}"><b>CLUE ${String(i+1).padStart(2,'0')}</b><span>${esc(target.clue)}</span><small></small></li>`).join('')}</ol><p id="feedback" class="feedback" aria-live="polite"></p></aside></div>`;
  const gridEl=$('.word-grid',panel);
  for(const solution of solutions){if(state.foundTargets.has(solution.target)){for(const [x,y] of solution.coordinates)gridEl.querySelector(`[data-x="${x}"][data-y="${y}"]`)?.classList.add(state.revealedTargets.has(solution.target)?'revealed':'found');}}
  for(const targetId of state.foundTargets){const target=targets.find(item=>item.id===targetId);const row=$(`[data-target="${targetId}"]`,panel);if(target&&row){row.classList.add('found-clue');$('small',row).textContent=`Answer: ${target.answers.join(' / ')}`;}}
  gridEl.addEventListener('click',event=>{
    const cell=event.target.closest('.word-cell');if(!cell)return;const point=[+cell.dataset.x,+cell.dataset.y];
    if(!state.wordStart){state.wordStart=point;cell.classList.add('selected');$('#feedback').textContent='Now select the last letter.';$('#feedback').classList.remove('error');return;}
    const [sx,sy]=state.wordStart,[ex,ey]=point,dx=ex-sx,dy=ey-sy;
    if(dx===0&&dy===0){state.wordStart=null;cell.classList.remove('selected');return;}
    const validLine=dx===0||dy===0||Math.abs(dx)===Math.abs(dy);
    if(!validLine){$$('.word-cell.selected',panel).forEach(node=>node.classList.remove('selected'));state.wordStart=point;cell.classList.add('selected');$('#feedback').textContent='Choose a straight horizontal, vertical, or diagonal line.';return;}
    const steps=Math.max(Math.abs(dx),Math.abs(dy)),stepX=Math.sign(dx),stepY=Math.sign(dy),coords=[];let value='';
    for(let i=0;i<=steps;i++){const x=sx+stepX*i,y=sy+stepY*i;coords.push([x,y]);value+=grid[y][x];}
    const reverse=value.split('').reverse().join('');
    const solution=solutions.find(candidate=>!state.foundTargets.has(candidate.target)&&(candidate.answer===value||candidate.answer===reverse));
    $$('.word-cell.selected',panel).forEach(node=>node.classList.remove('selected'));state.wordStart=null;
    if(solution){const target=targets.find(item=>item.id===solution.target);state.foundTargets.add(solution.target);for(const sibling of solutions.filter(item=>item.target===solution.target)){for(const [x,y] of sibling.coordinates)gridEl.querySelector(`[data-x="${x}"][data-y="${y}"]`)?.classList.add('found');}$(`[data-target="${solution.target}"]`,panel).classList.add('found-clue');$(`[data-target="${solution.target}"] small`,panel).textContent=`Answer: ${target.answers.join(' / ')}`;$('#feedback').textContent='Definition found.';reward(rewardKey('word-search',target.term),6,2);if(state.foundTargets.size===targets.length){$('#feedback').textContent='Every definition solved!';reward(rewardKey('word-search-complete'),12,4);finishGuidedGame();}}
    else {miss();$('#feedback').textContent='No hidden term on that line. Try another direction.';$('#feedback').classList.add('error');}
  });
  $('#reveal-word').addEventListener('click',()=>{const target=targets.find(item=>!state.foundTargets.has(item.id));if(!target){$('#feedback').textContent='All definition clues are solved.';return;}state.foundTargets.add(target.id);state.revealedTargets.add(target.id);for(const solution of solutions.filter(item=>item.target===target.id)){for(const [x,y] of solution.coordinates)gridEl.querySelector(`[data-x="${x}"][data-y="${y}"]`)?.classList.add('revealed');}$(`[data-target="${target.id}"]`,panel).classList.add('found-clue','revealed-clue');$(`[data-target="${target.id}"] small`,panel).textContent=`Revealed: ${target.answers.join(' / ')}`;if(state.foundTargets.size===targets.length){$('#feedback').textContent='All answers revealed. The recall activity is complete; revealed answers do not count as unaided recall.';finishGuidedGame({revealedAll:true});}else{$('#feedback').textContent='One answer revealed. Keep searching.';}});
}

function renderDiagram() {
  const terms=state.data.terms.slice(0,3);state.diagramSolved=false;
  panel.innerHTML=`<p class="game-instructions">DIAGRAM LABEL BLITZ · NAME EACH VISUAL CONCEPT</p><div class="diagram-map">${terms.map((term,i)=>`<div class="diagram-node"><span class="node-number">0${i+1}</span><div class="node-picture" role="img" aria-label="Concept illustration">${esc(term.picture.split('+')[0].trim())}</div><input data-index="${i}" aria-label="Label ${i+1}" autocomplete="off" placeholder="LABEL THIS NODE"><p>${esc(term.clue)}</p></div>${i<terms.length-1?'<b class="diagram-arrow">➜</b>':''}`).join('')}</div><div class="actions"><button id="check-diagram" class="action-button primary">Check labels ↗</button><button id="hint-diagram" class="action-button">Hints</button></div><p id="diagram-hints" class="soft-hint" hidden></p><p id="feedback" class="feedback" aria-live="polite"></p>`;
  $('#check-diagram').addEventListener('click',()=>{let score=0;$$('.diagram-node input',panel).forEach(input=>{const ok=acceptsTerm(terms[+input.dataset.index],input.value);input.classList.toggle('correct',ok);input.classList.toggle('wrong',!!input.value&&!ok);if(ok)score++;});if(score===terms.length){if(!state.diagramSolved){state.diagramSolved=true;reward(rewardKey('diagram-label'),18,6);}$('#feedback').textContent='Every diagram label is correct.';finishGuidedGame();}else{miss();$('#feedback').textContent=`${score} of ${terms.length} labels are correct.`;$('#feedback').classList.add('error');}});
  $('#hint-diagram').addEventListener('click',()=>{$('#diagram-hints').hidden=false;$('#diagram-hints').innerHTML=terms.map((term,i)=>`<span>${i+1}: ${esc(term.hint)}</span>`).join('');});
}

function renderMemoryMatch() {
  if(!state.matchCards.length){const pairs=state.data.terms.map((term,i)=>[{pair:i,kind:'term',face:term.word},{pair:i,kind:'clue',face:term.clue}]).flat();state.matchCards=shuffle(pairs);}
  panel.innerHTML=`<p class="game-instructions">FLIP TWO CARDS · MATCH EACH TERM TO ITS MEANING</p><div class="match-board">${state.matchCards.map((card,i)=>{const open=state.matchOpen.includes(i)||state.matchFound.has(card.pair);return `<button class="match-card ${open?'flipped':''} ${state.matchFound.has(card.pair)?'matched':''}" data-card="${i}">${open?esc(card.face):'<span>✳</span>'}</button>`;}).join('')}</div><p id="feedback" class="feedback" aria-live="polite">${state.matchFound.size===state.data.terms.length?'All pairs matched!':''}</p>`;
  $$('.match-card',panel).forEach(card=>card.addEventListener('click',()=>{
    const index=+card.dataset.card,item=state.matchCards[index];if(state.matchFound.has(item.pair)||state.matchOpen.includes(index)||state.matchOpen.length===2)return;
    state.matchOpen.push(index);
    if(state.matchOpen.length===2){const [a,b]=state.matchOpen,first=state.matchCards[a],second=state.matchCards[b];if(first.pair===second.pair&&first.kind!==second.kind){state.matchFound.add(first.pair);state.matchOpen=[];reward(rewardKey('memory-match',state.data.terms[first.pair].word),5,2);if(state.matchFound.size===state.data.terms.length){$('#feedback').textContent='All pairs matched. Strong recall!';finishGuidedGame();}renderMemoryMatch();}else{renderMemoryMatch();miss();setTimeout(()=>{state.matchOpen=[];renderMemoryMatch();},750);}}
    else renderMemoryMatch();
  }));
}

const setupSection=$('.setup');
const understandingArea=$('#understanding-area');
const feynmanPanel=$('#listener-area');
const researchArea=$('#research-area');
const analysisArea=$('#analysis-area');
const designArea=$('#design-area');
$('#layer-tabs').addEventListener('click',event=>{
  const button=event.target.closest('button[data-layer]');if(!button)return;
  if(button.disabled)return;
  const layer=button.dataset.layer,understanding=layer==='understanding',research=layer==='research',analysis=layer==='analysis',design=layer==='design';
  $$('#layer-tabs button').forEach(item=>{const active=item===button;item.classList.toggle('active',active);item.setAttribute('aria-pressed',String(active));});
  $('#intro-copy').textContent=understanding?'Explain, connect, test, and clarify concepts.':analysis?'Predict changes, test arguments, and infer how systems work.':design?'Build, improve, and explain symbolic system designs.':research?'Compare evidence and design ways to investigate questions.':'Turn any topic into a quick recall challenge. A little retrieval practice goes a long way.';
  const activityLayer=understanding||research||analysis||design;setupSection.hidden=activityLayer;area.hidden=activityLayer||!state.data;understandingArea.hidden=!understanding;researchArea.hidden=!research;analysisArea.hidden=!analysis;designArea.hidden=!design;
  if(activityLayer)(understanding?understandingArea:research?researchArea:analysis?analysisArea:designArea).scrollIntoView({behavior:'smooth',block:'start'});
});

$$('.activity-tabs button[data-understanding]').forEach(button=>button.addEventListener('click',()=>{
  $$('.activity-tabs button[data-understanding]').forEach(item=>item.classList.toggle('active',item===button));
  const panels={feynman:'listener-area','concept-map':'concept-map-panel','predict-observe':'poe-panel',analogy:'analogy-panel',examples:'examples-panel'};
  const selected=button.dataset.understanding;
  $$('.understanding-panel,.activity-panel').forEach(panel=>{if(panels[selected])panel.hidden=panel.id!==panels[selected];});
  if(selected!=='analogy')stopAnalogySpeech();
}));
$$('.research-tabs button').forEach(button=>button.addEventListener('click',()=>{
  $$('.research-tabs button').forEach(item=>item.classList.toggle('active',item===button));
  $('#research-compare-panel').hidden=button.dataset.research!=='compare';$('#research-experiment-panel').hidden=button.dataset.research!=='experiment';
}));
$$('.analysis-tabs button').forEach(button=>button.addEventListener('click',()=>{
  $$('.analysis-tabs button').forEach(item=>item.classList.toggle('active',item===button));
  const panels={change:'analysis-change-panel',debate:'analysis-debate-panel',investigate:'analysis-investigate-panel',solutions:'analysis-solutions-panel'};
  Object.entries(panels).forEach(([key,id])=>{$(`#${id}`).hidden=button.dataset.analysis!==key;});
}));
$$('.design-tabs button').forEach(button=>button.addEventListener('click',()=>{
  $$('.design-tabs button').forEach(item=>item.classList.toggle('active',item===button));
  const panels={build:'design-build-panel',improve:'design-improve-panel',decompose:'design-decompose-panel',choices:'design-choices-panel'};
  Object.entries(panels).forEach(([key,id])=>{$(`#${id}`).hidden=button.dataset.design!==key;});
  $('#design-canvas-section').hidden=button.dataset.design==='choices';
}));

let recognition=null;
let micActive=false;
let restartRecognition=null;
function stopSpeech(){micActive=false;clearTimeout(restartRecognition);if(recognition){try{recognition.stop();}catch{}}$('#start-listening').disabled=false;$('#stop-listening').disabled=true;}
$('#start-listening').addEventListener('click',()=>{
  const SpeechApi=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(!SpeechApi){$('#speech-status').textContent='Speech recognition is not available in this browser. Type or paste your explanation instead.';return;}
  if(!recognition){
    recognition=new SpeechApi();recognition.continuous=true;recognition.interimResults=true;recognition.lang='en-US';
    recognition.onresult=event=>{let interim='';for(let i=event.resultIndex;i<event.results.length;i++){const text=event.results[i][0].transcript;if(event.results[i].isFinal){const box=$('#learner-explanation');box.value+=(box.value.trim()?' ':'')+text.trim();box.dispatchEvent(new Event('input',{bubbles:true}));}else interim+=text;}$('#speech-status').textContent=interim?`Listening… ${interim}`:'Listening. Keep explaining; pause when you are done, then press Stop.';};
    recognition.onerror=event=>{if(event.error==='not-allowed'||event.error==='service-not-allowed'){stopSpeech();$('#speech-status').textContent='Microphone access was not granted. You can still type your explanation.';}else if(event.error!=='no-speech'&&event.error!=='aborted'){stopSpeech();$('#speech-status').textContent='Speech recognition stopped. Your transcript is still available to edit.';}};
    recognition.onend=()=>{if(micActive){restartRecognition=setTimeout(()=>{if(micActive){try{recognition.start();}catch{}}},250);}else{$('#start-listening').disabled=false;$('#stop-listening').disabled=true;}};
  }
  micActive=true;$('#start-listening').disabled=true;$('#stop-listening').disabled=false;$('#speech-status').textContent='Listening. Explain the whole topic; press Stop when you finish.';
  try{recognition.start();}catch{$('#speech-status').textContent='Listening is already active.';}
});
$('#stop-listening').addEventListener('click',()=>{stopSpeech();$('#speech-status').textContent='Listening stopped. Review or edit the transcript, then choose Analyze.';});
$('#clear-listener').addEventListener('click',()=>{stopSpeech();$('#listener-topic').value='';$('#source-material').value='';$('#learner-explanation').value='';feynmanPanel.querySelector('#listener-results').hidden=true;$('#speech-status').textContent='You can type, or speak your explanation and review the transcript here.';});

function renderListenerReport(report){
  const results=$('#listener-results');
  const renderItems=(items,kind,empty)=>items.length?`<ul>${items.map(item=>{
    if(kind==='covered')return `<li><strong>${esc(item.concept)}</strong>${item.evidence?`<em>“${esc(item.evidence)}”</em>`:''}${esc(item.feedback)}</li>`;
    if(kind==='correction')return `<li><strong>${esc(item.concept)}</strong><em>Your explanation: ${esc(item.learner_claim)}</em><em>Clarification: ${esc(item.correction)}</em><small>Lesson reference: ${esc(item.source_basis)}</small></li>`;
    return `<li><strong>${esc(item.concept)}</strong>${esc(item.why_it_matters)}</li>`;
  }).join('')}</ul>`:`<p>${empty}</p>`;
  results.innerHTML=`<p class="listener-summary">${esc(report.summary)}</p><div class="feedback-columns"><section class="feedback-card"><h4>YOU EXPLAINED WELL</h4>${renderItems(report.covered_well,'covered','No specific covered points were identified.')}</section><section class="feedback-card corrections"><h4>REVIEW OR CORRECT</h4>${renderItems(report.corrections,'correction','No specific incorrect claims were identified.')}</section><section class="feedback-card missing"><h4>IMPORTANT POINTS TO ADD</h4>${renderItems(report.missing_important_points,'missing','No important omissions were identified from the supplied material.')}</section></div><div class="listener-next"><b>ONE FOLLOW-UP</b>${esc(report.next_question)}</div>`;
  results.hidden=false;results.scrollIntoView({behavior:'smooth',block:'start'});
}

$('#analyze-explanation').addEventListener('click',async()=>{
  stopSpeech();const source=$('#source-material').value.trim(),explanation=$('#learner-explanation').value.trim();
  if(source.length<30){toast('Add the lesson or module material first.');$('#source-material').focus();return;}
  if(explanation.length<10){toast('Add or record the learner’s explanation first.');$('#learner-explanation').focus();return;}
  const button=$('#analyze-explanation');button.disabled=true;button.querySelector('span').textContent='Comparing with the lesson…';$('#listener-results').hidden=true;
  try{const response=await fetch('/activities/api/listener/analyze',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({topic:$('#listener-topic').value.trim(),source_material:source,learner_explanation:explanation})});const result=await response.json();if(!response.ok)throw new Error(typeof result.detail==='string'?result.detail:'The listener could not analyze this explanation.');renderListenerReport(result);}
  catch(error){const results=$('#listener-results');results.innerHTML=`<p class="listener-error">${esc(error.message)}</p>`;results.hidden=false;}
  finally{button.disabled=false;button.querySelector('span').textContent='Listen and analyze';}
});

async function postJSON(path,payload){
  const response=await fetch(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
  const result=await response.json();if(!response.ok)throw new Error(typeof result.detail==='string'?result.detail:'The activity could not finish. Please try again.');return result;
}
function showActivityResult(elementId,html){const element=$(`#${elementId}`);element.innerHTML=html;element.hidden=false;element.scrollIntoView({behavior:'smooth',block:'nearest'});}
function activityError(elementId,error){showActivityResult(elementId,`<p class="listener-error">${esc(error.message)}</p>`);}
function listHtml(items){return items?.length?`<ul>${items.map(item=>`<li>${esc(item)}</li>`).join('')}</ul>`:'<p>Nothing specific to add from the material provided.</p>';}

// Editable concept-map whiteboard: node positions are percentages of the board.
const mapState={nodes:[],edges:[],connecting:false,from:null,serial:0};
const mapBoard=$('#map-board'),mapNodes=$('#map-nodes'),mapSvg=$('#map-lines'),mapEdges=$('#map-edges');
function addMapNode(shape='rectangle',label='New idea',role=$('#map-role').value){
  const offset=mapState.nodes.length;const node={id:`n${++mapState.serial}`,shape,label,note:'',role,x:Math.min(8+(offset%4)*22,76),y:Math.min(12+Math.floor(offset/4)*32,72)};mapState.nodes.push(node);renderMap();
}
function renderMap(){
  $('#map-empty').hidden=mapState.nodes.length>0;mapNodes.innerHTML=mapState.nodes.map(node=>`<article class="map-node shape-${node.shape}" data-node="${esc(node.id)}" style="left:${node.x}%;top:${node.y}%"><header class="map-drag"><span>${esc(node.role)}</span><button type="button" data-delete-node="${esc(node.id)}" aria-label="Remove shape">×</button></header><textarea data-node-label="${esc(node.id)}" aria-label="${esc(node.role)} note" placeholder="Type your concept">${esc(node.label)}</textarea><textarea class="map-node-note" data-node-note="${esc(node.id)}" aria-label="Details for ${esc(node.role)}" placeholder="Add details…">${esc(node.note)}</textarea></article>`).join('');
  mapNodes.querySelectorAll('[data-node-label]').forEach(input=>input.addEventListener('input',()=>{const n=mapState.nodes.find(item=>item.id===input.dataset.nodeLabel);if(n)n.label=input.value;}));
  mapNodes.querySelectorAll('[data-node-note]').forEach(input=>input.addEventListener('input',()=>{const n=mapState.nodes.find(item=>item.id===input.dataset.nodeNote);if(n)n.note=input.value;}));
  mapNodes.querySelectorAll('[data-delete-node]').forEach(button=>button.addEventListener('click',()=>{const id=button.dataset.deleteNode;mapState.nodes=mapState.nodes.filter(n=>n.id!==id);mapState.edges=mapState.edges.filter(e=>e.source!==id&&e.target!==id);if(mapState.from===id)mapState.from=null;renderMap();}));
  mapNodes.querySelectorAll('.map-node').forEach(element=>{
    element.addEventListener('click',()=>{if(!mapState.connecting)return;const id=element.dataset.node;if(!mapState.from){mapState.from=id;element.classList.add('connect-start');toast('Start selected. Choose the arrow destination.');return;}if(mapState.from===id)return;mapState.edges.push({id:`e${++mapState.serial}`,source:mapState.from,target:id,label:'describes'});mapState.from=null;mapState.connecting=false;$('#map-connect').classList.remove('active');renderMap();});
    const handle=element.querySelector('.map-drag');handle.addEventListener('pointerdown',event=>{
      if(event.target.closest('button'))return;event.preventDefault();const rect=mapBoard.getBoundingClientRect(),startX=event.clientX,startY=event.clientY,initialX=parseFloat(element.style.left),initialY=parseFloat(element.style.top);handle.setPointerCapture(event.pointerId);
      const move=moveEvent=>{const node=mapState.nodes.find(n=>n.id===element.dataset.node);if(!node)return;node.x=Math.max(0,Math.min(78,initialX+(moveEvent.clientX-startX)/rect.width*100));node.y=Math.max(0,Math.min(78,initialY+(moveEvent.clientY-startY)/rect.height*100));element.style.left=`${node.x}%`;element.style.top=`${node.y}%`;drawMapEdges();};
      const done=()=>{handle.removeEventListener('pointermove',move);handle.removeEventListener('pointerup',done);};handle.addEventListener('pointermove',move);handle.addEventListener('pointerup',done);
    });
  });
  mapEdges.innerHTML=mapState.edges.map(edge=>`<div class="map-edge-label" data-edge-label="${esc(edge.id)}" contenteditable="false" title="Double-click to edit relationship"></div>`).join('');
  mapEdges.querySelectorAll('[data-edge-label]').forEach(label=>{
    const edge=mapState.edges.find(item=>item.id===label.dataset.edgeLabel);label.textContent=edge?.label||'relationship';
    label.addEventListener('dblclick',()=>{label.contentEditable='true';label.classList.add('editing');label.focus();document.execCommand?.('selectAll',false,null);});
    label.addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();label.blur();}});
    label.addEventListener('blur',()=>{const item=mapState.edges.find(e=>e.id===label.dataset.edgeLabel);if(item)item.label=label.innerText.trim().slice(0,180)||'relationship';label.contentEditable='false';label.classList.remove('editing');});
  });
  drawMapEdges();
}
function drawMapEdges(){
  const width=mapBoard.clientWidth,height=mapBoard.clientHeight;mapSvg.setAttribute('viewBox',`0 0 ${width} ${height}`);mapSvg.setAttribute('width',width);mapSvg.setAttribute('height',height);mapSvg.innerHTML='<defs><marker id="map-arrowhead" markerWidth="10" markerHeight="8" refX="8" refY="4" orient="auto"><path d="M0,0 L9,4 L0,8 Z" fill="#d5fb68"/></marker></defs>';
  mapState.edges.forEach(edge=>{const from=mapState.nodes.find(n=>n.id===edge.source),to=mapState.nodes.find(n=>n.id===edge.target);if(!from||!to)return;const x1=from.x/100*width+90,y1=from.y/100*height+62,x2=to.x/100*width+90,y2=to.y/100*height+62;const line=document.createElementNS('http://www.w3.org/2000/svg','line');line.setAttribute('x1',x1);line.setAttribute('y1',y1);line.setAttribute('x2',x2);line.setAttribute('y2',y2);line.setAttribute('stroke','#d5fb68');line.setAttribute('stroke-width','2');line.setAttribute('marker-end','url(#map-arrowhead)');mapSvg.appendChild(line);const label=mapEdges.querySelector(`[data-edge-label="${edge.id}"]`);if(label){label.style.left=`${(x1+x2)/2}px`;label.style.top=`${(y1+y2)/2}px`;}});
}
$$('[data-add-shape]').forEach(button=>button.addEventListener('click',()=>addMapNode(button.dataset.addShape)));
$('#map-connect').addEventListener('click',()=>{mapState.connecting=!mapState.connecting;mapState.from=null;$('#map-connect').classList.toggle('active',mapState.connecting);toast(mapState.connecting?'Choose a start shape, then an end shape.':'Arrow mode cancelled.');});
$('#map-clear').addEventListener('click',()=>{mapState.nodes=[];mapState.edges=[];mapState.connecting=false;mapState.from=null;$('#map-connect').classList.remove('active');$('#map-feedback').hidden=true;renderMap();});
window.addEventListener('resize',drawMapEdges);
$('#map-review').addEventListener('click',async()=>{
  const source=$('#map-source').value.trim();if(source.length<30){toast('Add at least a few lines of lesson notes first.');return;}if(!mapState.nodes.some(n=>n.label.trim()||n.note.trim())){toast('Add ideas to at least one shape.');return;}
  const button=$('#map-review');button.disabled=true;button.querySelector('span').textContent='Reviewing connections…';
  try{const result=await postJSON('/activities/api/understanding/concept-map/evaluate',{topic:$('#listener-topic').value.trim()||'Concept map',source_material:source,nodes:mapState.nodes,edges:mapState.edges});showActivityResult('map-feedback',`<p class="listener-summary">${esc(result.summary)}</p><div class="feedback-columns"><section class="feedback-card"><h4>STRONG CONNECTIONS</h4>${listHtml(result.strong_connections)}</section><section class="feedback-card corrections"><h4>ARROW REVIEW</h4>${result.relationship_reviews.length?`<ul>${result.relationship_reviews.map(x=>`<li><strong>${esc(x.relationship)}</strong>${esc(x.assessment)}</li>`).join('')}</ul>`:'<p>Add labeled arrows to get relationship feedback.</p>'}</section><section class="feedback-card missing"><h4>IDEAS TO ADD</h4>${listHtml(result.missing_ideas)}</section></div><h3>Next steps</h3>${listHtml(result.next_steps)}`);}catch(error){activityError('map-feedback',error);}finally{button.disabled=false;button.querySelector('span').textContent='Review my concept map';}
});
renderMap();

// The Design layer uses the same symbolic canvas behavior with independent state.
const designState={nodes:[],edges:[],connecting:false,from:null,serial:0};
const designBoard=$('#design-board'),designNodes=$('#design-nodes'),designSvg=$('#design-lines'),designEdges=$('#design-edges');
function addDesignPart(shape='rectangle',label='New part',role=$('#design-role').value){const i=designState.nodes.length;designState.nodes.push({id:`d${++designState.serial}`,shape,label,note:'',role,x:Math.min(6+(i%4)*23,76),y:Math.min(10+Math.floor(i/4)*34,72)});renderDesign();}
function renderDesign(){
  $('#design-empty').hidden=designState.nodes.length>0;designNodes.innerHTML=designState.nodes.map(n=>`<article class="map-node shape-${n.shape}" data-dnode="${esc(n.id)}" style="left:${n.x}%;top:${n.y}%"><header class="map-drag"><span>${esc(n.role)}</span><button type="button" data-delete-part="${esc(n.id)}" aria-label="Remove part">×</button></header><textarea data-part-label="${esc(n.id)}" aria-label="${esc(n.role)} label" placeholder="Name this part">${esc(n.label)}</textarea><textarea class="map-node-note" data-part-note="${esc(n.id)}" aria-label="Details for ${esc(n.role)}" placeholder="Purpose or specification…">${esc(n.note)}</textarea></article>`).join('');
  designNodes.querySelectorAll('[data-part-label]').forEach(el=>el.addEventListener('input',()=>{const n=designState.nodes.find(x=>x.id===el.dataset.partLabel);if(n)n.label=el.value;}));
  designNodes.querySelectorAll('[data-part-note]').forEach(el=>el.addEventListener('input',()=>{const n=designState.nodes.find(x=>x.id===el.dataset.partNote);if(n)n.note=el.value;}));
  designNodes.querySelectorAll('[data-delete-part]').forEach(el=>el.addEventListener('click',()=>{const id=el.dataset.deletePart;designState.nodes=designState.nodes.filter(n=>n.id!==id);designState.edges=designState.edges.filter(e=>e.source!==id&&e.target!==id);if(designState.from===id)designState.from=null;renderDesign();}));
  designNodes.querySelectorAll('.map-node').forEach(el=>{
    el.addEventListener('click',()=>{if(!designState.connecting)return;const id=el.dataset.dnode;if(!designState.from){designState.from=id;el.classList.add('connect-start');toast('Start part selected. Choose the destination part.');return;}if(designState.from===id)return;designState.edges.push({id:`de${++designState.serial}`,source:designState.from,target:id,label:'connects to'});designState.from=null;designState.connecting=false;$('#design-connect').classList.remove('active');renderDesign();});
    const handle=el.querySelector('.map-drag');handle.addEventListener('pointerdown',event=>{if(event.target.closest('button'))return;event.preventDefault();const rect=designBoard.getBoundingClientRect(),sx=event.clientX,sy=event.clientY,ix=parseFloat(el.style.left),iy=parseFloat(el.style.top);handle.setPointerCapture(event.pointerId);const move=e=>{const n=designState.nodes.find(x=>x.id===el.dataset.dnode);if(!n)return;n.x=Math.max(0,Math.min(78,ix+(e.clientX-sx)/rect.width*100));n.y=Math.max(0,Math.min(78,iy+(e.clientY-sy)/rect.height*100));el.style.left=`${n.x}%`;el.style.top=`${n.y}%`;drawDesignEdges();};const done=()=>{handle.removeEventListener('pointermove',move);handle.removeEventListener('pointerup',done);};handle.addEventListener('pointermove',move);handle.addEventListener('pointerup',done);});
  });
  designEdges.innerHTML=designState.edges.map(e=>`<div class="map-edge-label" data-design-edge="${esc(e.id)}" contenteditable="false" title="Double-click to edit connection"></div>`).join('');
  designEdges.querySelectorAll('[data-design-edge]').forEach(label=>{const edge=designState.edges.find(e=>e.id===label.dataset.designEdge);label.textContent=edge?.label||'connection';label.addEventListener('dblclick',()=>{label.contentEditable='true';label.classList.add('editing');label.focus();document.execCommand?.('selectAll',false,null);});label.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();label.blur();}});label.addEventListener('blur',()=>{const item=designState.edges.find(e=>e.id===label.dataset.designEdge);if(item)item.label=label.innerText.trim().slice(0,180)||'connection';label.contentEditable='false';label.classList.remove('editing');});});drawDesignEdges();
}
function drawDesignEdges(){const w=designBoard.clientWidth,h=designBoard.clientHeight;designSvg.setAttribute('viewBox',`0 0 ${w} ${h}`);designSvg.setAttribute('width',w);designSvg.setAttribute('height',h);designSvg.innerHTML='<defs><marker id="design-arrowhead" markerWidth="10" markerHeight="8" refX="8" refY="4" orient="auto"><path d="M0,0 L9,4 L0,8 Z" fill="#d5fb68"/></marker></defs>';designState.edges.forEach(e=>{const a=designState.nodes.find(n=>n.id===e.source),b=designState.nodes.find(n=>n.id===e.target);if(!a||!b)return;const x1=a.x/100*w+90,y1=a.y/100*h+62,x2=b.x/100*w+90,y2=b.y/100*h+62,line=document.createElementNS('http://www.w3.org/2000/svg','line');line.setAttribute('x1',x1);line.setAttribute('y1',y1);line.setAttribute('x2',x2);line.setAttribute('y2',y2);line.setAttribute('stroke','#d5fb68');line.setAttribute('stroke-width','2');line.setAttribute('marker-end','url(#design-arrowhead)');designSvg.appendChild(line);const label=designEdges.querySelector(`[data-design-edge="${e.id}"]`);if(label){label.style.left=`${(x1+x2)/2}px`;label.style.top=`${(y1+y2)/2}px`;}});}
$$('[data-design-add-shape]').forEach(button=>button.addEventListener('click',()=>addDesignPart(button.dataset.designAddShape)));
$('#design-connect').addEventListener('click',()=>{designState.connecting=!designState.connecting;designState.from=null;$('#design-connect').classList.toggle('active',designState.connecting);toast(designState.connecting?'Choose the source part, then its destination.':'Connection mode cancelled.');});
$('#design-clear').addEventListener('click',()=>{designState.nodes=[];designState.edges=[];designState.from=null;designState.connecting=false;$('#design-connect').classList.remove('active');$('#design-feedback').hidden=true;renderDesign();});
window.addEventListener('resize',drawDesignEdges);renderDesign();

let poeScenario=null;
$('#poe-create').addEventListener('click',async()=>{
  const source=$('#poe-source').value.trim();if(source.length<30){toast('Add notes for the topic first.');return;}const button=$('#poe-create');button.disabled=true;button.textContent='Building a scenario…';
  try{poeScenario=await postJSON('/activities/api/understanding/predict-observe/generate',{topic:$('#poe-topic').value.trim()||'Study topic',source_material:source,difficulty:'standard'});$('#poe-feedback').hidden=true;$('#poe-challenge').innerHTML=`<div class="poe-card"><span class="source-badge">SCENARIO</span><p>${esc(poeScenario.scenario)}</p><h3>${esc(poeScenario.question)}</h3><label class="listener-field"><span>YOUR PREDICTION</span><textarea id="poe-prediction" placeholder="What do you think will happen, and why?"></textarea></label><button id="poe-reveal" class="action-button primary" type="button">Reveal observation</button><div id="poe-observation-area" hidden><div class="poe-observation"><b>OBSERVATION</b><p>${esc(poeScenario.observation)}</p></div><label class="listener-field"><span>EXPLAIN THE RESULT</span><textarea id="poe-explanation" placeholder="Explain the observation using the lesson notes…"></textarea></label><p class="soft-hint">${esc(poeScenario.explanation_check)}</p><button id="poe-analyze" class="start-button" type="button"><span>Review my reasoning</span><b>↗</b></button></div></div>`;
    $('#poe-reveal').addEventListener('click',()=>{const prediction=$('#poe-prediction').value.trim();if(prediction.length<5){toast('Write your prediction before revealing the outcome.');$('#poe-prediction').focus();return;}$('#poe-observation-area').hidden=false;$('#poe-reveal').disabled=true;});
    $('#poe-analyze').addEventListener('click',async event=>{const prediction=$('#poe-prediction').value.trim(),explanation=$('#poe-explanation').value.trim();if(explanation.length<5){toast('Add your explanation first.');return;}const analyze=event.currentTarget;analyze.disabled=true;analyze.querySelector('span').textContent='Reviewing…';try{const result=await postJSON('/activities/api/understanding/predict-observe/analyze',{topic:$('#poe-topic').value.trim()||'Study topic',source_material:source,scenario:poeScenario.scenario,prediction,observation:poeScenario.observation,explanation});showActivityResult('poe-feedback',`<p class="listener-summary">${esc(result.summary)}</p><div class="feedback-columns"><section class="feedback-card"><h4>PREDICTION</h4><p>${esc(result.prediction_review)}</p></section><section class="feedback-card missing"><h4>EXPLANATION</h4><p>${esc(result.explanation_review)}</p></section></div><div class="listener-next"><b>FOLLOW-UP</b>${esc(result.follow_up)}</div>`);}catch(error){activityError('poe-feedback',error);}finally{analyze.disabled=false;analyze.querySelector('span').textContent='Review my reasoning';}});
  }catch(error){activityError('poe-feedback',error);}finally{button.disabled=false;button.textContent='Create a situation';}
});

let analogyRecognition=null,analogyActive=false,analogyRestart=null;
function stopAnalogySpeech(){analogyActive=false;clearTimeout(analogyRestart);if(analogyRecognition){try{analogyRecognition.stop();}catch{}}const start=$('#analogy-start'),stop=$('#analogy-stop');if(start&&stop){start.disabled=false;stop.disabled=true;}}
$('#analogy-start').addEventListener('click',()=>{const SpeechApi=window.SpeechRecognition||window.webkitSpeechRecognition;if(!SpeechApi){$('#analogy-status').textContent='Speech recognition is unavailable in this browser. Try a supported browser to use the voice-only activity.';return;}if(!analogyRecognition){analogyRecognition=new SpeechApi();analogyRecognition.continuous=true;analogyRecognition.interimResults=true;analogyRecognition.lang='en-US';analogyRecognition.onresult=event=>{let finalText='';for(let i=event.resultIndex;i<event.results.length;i++)if(event.results[i].isFinal)finalText+=event.results[i][0].transcript+' ';if(finalText)$('#analogy-transcript').value+=finalText;};analogyRecognition.onerror=event=>{if(['not-allowed','service-not-allowed'].includes(event.error)){stopAnalogySpeech();$('#analogy-status').textContent='Microphone access was not granted. This activity requires voice input.';}else if(event.error!=='no-speech'&&event.error!=='aborted'){stopAnalogySpeech();$('#analogy-status').textContent='Speech stopped. The captured transcript is still available for review.';}};analogyRecognition.onend=()=>{if(analogyActive)analogyRestart=setTimeout(()=>{if(analogyActive)try{analogyRecognition.start();}catch{}},250);else{$('#analogy-start').disabled=false;$('#analogy-stop').disabled=true;}};}analogyActive=true;$('#analogy-start').disabled=true;$('#analogy-stop').disabled=false;$('#analogy-status').textContent='Listening. Explain the concept through an analogy; press Stop when finished.';try{analogyRecognition.start();}catch{$('#analogy-status').textContent='Listening is already active.';}});
$('#analogy-stop').addEventListener('click',()=>{stopAnalogySpeech();$('#analogy-status').textContent='Recording stopped. Review your transcript, then request feedback.';});
$('#analogy-clear').addEventListener('click',()=>{stopAnalogySpeech();$('#analogy-transcript').value='';$('#analogy-feedback').hidden=true;$('#analogy-status').textContent='Speech recognition requires browser support and microphone permission.';});
$('#analogy-review').addEventListener('click',async()=>{stopAnalogySpeech();const source=$('#analogy-source').value.trim(),transcript=$('#analogy-transcript').value.trim();if(source.length<30){toast('Add the lesson notes first.');return;}if(transcript.length<10){toast('Record your spoken analogy first.');return;}const button=$('#analogy-review');button.disabled=true;button.querySelector('span').textContent='Reviewing analogy…';try{const result=await postJSON('/activities/api/understanding/analogy/analyze',{topic:$('#analogy-topic').value.trim()||'Study topic',source_material:source,analogy_transcript:transcript});showActivityResult('analogy-feedback',`<p class="listener-summary">${esc(result.summary)}</p><div class="feedback-columns"><section class="feedback-card"><h4>MAPPINGS THAT WORK</h4>${listHtml(result.mappings_that_work)}</section><section class="feedback-card corrections"><h4>LIMITS TO CONSIDER</h4>${listHtml(result.mismatches_or_limits)}</section></div><div class="listener-next"><b>REFINE YOUR ANALOGY</b>${esc(result.refinement_question)}</div>`);}catch(error){activityError('analogy-feedback',error);}finally{button.disabled=false;button.querySelector('span').textContent='Review my analogy';}});

let exampleSet=null;
$('#examples-create').addEventListener('click',async()=>{const source=$('#examples-source').value.trim(),concept=$('#examples-concept').value.trim();if(concept.length<2||source.length<30){toast('Add the concept and its lesson notes first.');return;}const button=$('#examples-create');button.disabled=true;button.textContent='Preparing clear cases…';try{exampleSet=await postJSON('/activities/api/understanding/examples/generate',{topic:concept,source_material:source,count:8});$('#examples-concept').value=exampleSet.concept;$('#examples-feedback').hidden=true;$('#examples-cases').innerHTML=exampleSet.cases.map((item,i)=>`<article class="example-case"><p><b>CASE ${String(i+1).padStart(2,'0')}</b> ${esc(item.statement)}</p><label><input type="radio" name="${esc(item.id)}" value="example"> Example</label><label><input type="radio" name="${esc(item.id)}" value="non-example"> Non-example</label><div class="case-feedback" id="result-${esc(item.id)}"></div></article>`).join('');$('#examples-check').disabled=false;}catch(error){activityError('examples-feedback',error);}finally{button.disabled=false;button.textContent='Create cases';}});
$('#examples-check').addEventListener('click',async()=>{if(!exampleSet)return;const choices=[];for(const item of exampleSet.cases){const selection=$(`input[name="${item.id}"]:checked`);if(!selection){toast('Classify every case before reviewing.');return;}choices.push({id:item.id,choice:selection.value});}const button=$('#examples-check');button.disabled=true;button.querySelector('span').textContent='Checking relevance…';try{const result=await postJSON('/activities/api/understanding/examples/evaluate',{topic:$('#examples-concept').value.trim(),concept:exampleSet.concept,source_material:$('#examples-source').value.trim(),cases:exampleSet.cases,choices});for(const item of result.results){const node=$(`#result-${item.id}`);if(node)node.innerHTML=`<b class="${item.correct?'case-right':'case-review'}">${item.confidence==='borderline'?'Borderline case · ':''}${item.correct?'Your classification fits':'Review this classification'}</b><span>${esc(item.explanation)}</span><small>Connection to notes: ${esc(item.source_connection)}</small>`;}showActivityResult('examples-feedback',`<p class="listener-summary">${esc(result.summary)}</p>`);}catch(error){activityError('examples-feedback',error);}finally{button.disabled=false;button.querySelector('span').textContent='Check my classifications';}});

$('#compare-studies').addEventListener('click',async()=>{const payload={topic:$('#compare-topic').value.trim()||'Research topic',study_a:$('#study-a').value.trim(),study_b:$('#study-b').value.trim()};if(payload.study_a.length<50||payload.study_b.length<50){toast('Add at least a short abstract or study summary for both papers.');return;}const button=$('#compare-studies');button.disabled=true;button.querySelector('span').textContent='Comparing the evidence…';try{const result=await postJSON('/activities/api/research/compare-studies',payload);showActivityResult('compare-feedback',`<p class="listener-summary">${esc(result.summary)}</p><div class="study-comparison">${result.dimensions.map(row=>`<article><h3>${esc(row.dimension)}</h3><div><b>STUDY A</b><p>${esc(row.study_a)}</p></div><div><b>STUDY B</b><p>${esc(row.study_b)}</p></div><p class="comparison-note">${esc(row.comparison)}</p></article>`).join('')}</div><h3>Questions to investigate</h3>${listHtml(result.questions_to_investigate)}`);}catch(error){activityError('compare-feedback',error);}finally{button.disabled=false;button.querySelector('span').textContent='Compare the studies';}});
$('#review-experiment').addEventListener('click',async()=>{const payload={topic:$('#experiment-topic').value.trim()||'Research topic',source_material:$('#experiment-source').value.trim(),research_question:$('#research-question').value.trim(),proposed_method:$('#proposed-method').value.trim()};if(payload.source_material.length<30||payload.research_question.length<10||payload.proposed_method.length<20){toast('Add background notes, a question, and your proposed method.');return;}const button=$('#review-experiment');button.disabled=true;button.querySelector('span').textContent='Reviewing your plan…';try{const result=await postJSON('/activities/api/research/experiment-review',payload);showActivityResult('experiment-feedback',`<p class="listener-summary">${esc(result.summary)}</p><div class="feedback-columns"><section class="feedback-card"><h4>WHAT WORKS</h4>${listHtml(result.strengths)}</section><section class="feedback-card corrections"><h4>GAPS TO ADDRESS</h4>${listHtml(result.gaps)}</section><section class="feedback-card missing"><h4>IMPROVEMENTS</h4>${listHtml(result.improvements)}</section></div><h3>Validity &amp; ethics</h3>${listHtml(result.validity_and_ethics)}`);}catch(error){activityError('experiment-feedback',error);}finally{button.disabled=false;button.querySelector('span').textContent='Review my experiment';}});

function renderReview(id,result,labels={}){showActivityResult(id,`<p class="listener-summary">${esc(result.summary)}</p><div class="feedback-columns">${[['requirements_met',labels.met||'REQUIREMENTS MET'],['strong_decisions',labels.strong||'STRONG DECISIONS'],['gaps_or_risks',labels.gaps||'GAPS / RISKS'],['improvements',labels.improve||'IMPROVEMENTS']].map(([key,title])=>`<section class="feedback-card"><h4>${esc(title)}</h4>${listHtml(result[key])}</section>`).join('')}</div>`);}

let changeScenario=null;
$('#change-create').addEventListener('click',async()=>{const topic=$('#change-topic').value.trim(),source=$('#change-source').value.trim();if(topic.length<2||source.length<30){toast('Add a topic and reference notes first.');return;}const button=$('#change-create');button.disabled=true;button.textContent='Building baseline and changed conditions…';try{changeScenario=await postJSON('/activities/api/analysis/change-condition/generate',{topic,source_material:source,difficulty:'standard'});$('#change-feedback').hidden=true;$('#change-challenge').innerHTML=`<article class="challenge-brief"><div><b>BASELINE SYSTEM</b><p>${esc(changeScenario.baseline_system)}</p></div><div><b>CHANGED CONDITIONS</b><p>${esc(changeScenario.changed_conditions)}</p></div><h3>${esc(changeScenario.prompt)}</h3><div class="listener-grid"><label class="listener-field"><span>1 · SYSTEM BEHAVIOR</span><textarea id="change-behavior" placeholder="How will the system behave differently?"></textarea></label><label class="listener-field"><span>2 · OUTPUT CHANGE</span><textarea id="change-output" placeholder="What output changes, and how?"></textarea></label><label class="listener-field"><span>3 · EFFECT ON THE SYSTEM</span><textarea id="change-effect" placeholder="What consequence does that change have on the application/system?"></textarea></label><label class="listener-field"><span>4 · WHY?</span><textarea id="change-reason" placeholder="Explain the causal chain using the relevant principles…"></textarea></label></div><button id="change-reveal" class="action-button primary" type="button">Reveal reference outcome</button><div id="change-reference" class="poe-observation" hidden></div><button id="change-review" class="start-button" type="button" hidden><span>Review my prediction</span><b>↗</b></button></article>`;
  $('#change-reveal').addEventListener('click',()=>{const values=['#change-behavior','#change-output','#change-effect','#change-reason'].map(s=>$(s).value.trim());if(values.some(v=>v.length<5)){toast('Answer all four prediction parts before revealing the reference.');return;}$('#change-reference').innerHTML=`<b>REFERENCE OUTCOME</b><p><strong>Behavior:</strong> ${esc(changeScenario.expected_behavior)}</p><p><strong>Output:</strong> ${esc(changeScenario.expected_output_change)}</p><p><strong>System effect:</strong> ${esc(changeScenario.system_effect)}</p><p><strong>Why:</strong> ${esc(changeScenario.causal_reasoning)}</p>`;$('#change-reference').hidden=false;$('#change-reveal').disabled=true;$('#change-review').hidden=false;});
  $('#change-review').addEventListener('click',async event=>{const review=event.currentTarget;review.disabled=true;review.querySelector('span').textContent='Checking each prediction…';try{const result=await postJSON('/activities/api/analysis/change-condition/evaluate',{topic,source_material:source,baseline_system:changeScenario.baseline_system,changed_conditions:changeScenario.changed_conditions,expected_behavior:changeScenario.expected_behavior,expected_output_change:changeScenario.expected_output_change,system_effect:changeScenario.system_effect,causal_reasoning:changeScenario.causal_reasoning,learner_behavior:$('#change-behavior').value.trim(),learner_output_change:$('#change-output').value.trim(),learner_system_effect:$('#change-effect').value.trim(),learner_reasoning:$('#change-reason').value.trim()});showActivityResult('change-feedback',`<p class="listener-summary">${esc(result.summary)}</p><div class="feedback-columns">${[['behavior_review','BEHAVIOR'],['output_review','OUTPUT'],['system_effect_review','SYSTEM EFFECT'],['causal_reasoning_review','CAUSAL REASONING']].map(([key,title])=>`<section class="feedback-card"><h4>${title}</h4><p>${esc(result[key])}</p></section>`).join('')}</div><div class="listener-next"><b>FOLLOW-UP</b>${esc(result.follow_up)}</div>`);}catch(error){activityError('change-feedback',error);}finally{review.disabled=false;review.querySelector('span').textContent='Review my prediction';}});
}catch(error){activityError('change-feedback',error);}finally{button.disabled=false;button.textContent='Create scenario';}});

let debateState=null;
function renderDebate(){const thread=$('#debate-thread');thread.innerHTML=debateState.messages.map(item=>`<article class="debate-message ${item.speaker==='ai'?'ai':'learner'}"><b>${item.speaker==='ai'?'AI POSITION':'YOUR ARGUMENT'}</b><p>${esc(item.text)}</p></article>`).join('')+ (debateState.lastFeedback?`<article class="debate-feedback"><b>${debateState.status==='concede'?'THE AI CONCEDES':debateState.status==='clarify'?'CLARIFICATION NEEDED':'REASONING REVIEW'}</b><p>${esc(debateState.lastFeedback)}</p>${debateState.strongest?`<small>Strong point: ${esc(debateState.strongest)}</small>`:''}</article>`:'');thread.scrollTop=thread.scrollHeight;$('#debate-reply-area').hidden=!debateState||debateState.status==='concede'||debateState.turns>=6;}
$('#debate-start').addEventListener('click',async()=>{const topic=$('#debate-topic').value.trim(),source=$('#debate-source').value.trim(),context=$('#debate-context').value.trim();if(topic.length<2||source.length<30||context.length<20){toast('Add a topic, technical notes, and a decision scenario.');return;}const button=$('#debate-start');button.disabled=true;button.textContent='Preparing the AI position…';try{const opening=await postJSON('/activities/api/analysis/justification-debate/start',{topic,source_material:source,decision_context:context});debateState={topic,source,context,position:opening.ai_position,messages:[{speaker:'ai',text:`${opening.ai_position}\n\n${opening.initial_reasoning}\n\n${opening.opening_question}`}],status:'debate',turns:0,lastFeedback:'',strongest:''};$('#debate-reply').value='';renderDebate();}catch(error){$('#debate-thread').innerHTML=`<p class="listener-error">${esc(error.message)}</p>`;}finally{button.disabled=false;button.textContent='Start debate';}});
$('#debate-send').addEventListener('click',async()=>{if(!debateState)return;const answer=$('#debate-reply').value.trim();if(answer.length<10){toast('Make a reasoned argument before sending.');return;}const button=$('#debate-send');button.disabled=true;button.querySelector('span').textContent='Considering your evidence…';debateState.messages.push({speaker:'learner',text:answer});try{const result=await postJSON('/activities/api/analysis/justification-debate/turn',{topic:debateState.topic,source_material:debateState.source,decision_context:debateState.context,ai_position:debateState.position,history:debateState.messages.slice(-12)});debateState.messages.push({speaker:'ai',text:result.ai_reply});debateState.status=result.status;debateState.turns++;debateState.lastFeedback=result.reasoning_assessment;debateState.strongest=result.strongest_learner_point;$('#debate-reply').value='';renderDebate();}catch(error){debateState.messages.pop();debateState.lastFeedback=error.message;renderDebate();}finally{button.disabled=false;button.querySelector('span').textContent='Make your case';}});

let applicationCase=null;
$('#investigate-create').addEventListener('click',async()=>{const topic=$('#investigate-topic').value.trim(),source=$('#investigate-source').value.trim(),context=$('#investigate-context').value.trim();if(topic.length<2||source.length<30||context.length<30){toast('Add a topic, reference notes, and application context.');return;}const button=$('#investigate-create');button.disabled=true;button.textContent='Building evidence-based case…';try{applicationCase=await postJSON('/activities/api/analysis/application-investigation/generate',{topic,source_material:source,application_context:context});$('#investigate-feedback').hidden=true;$('#investigate-challenge').innerHTML=`<div class="challenge-brief"><b>APPLICATION SCENARIO</b><p>${esc(applicationCase.scenario)}</p><b>OBSERVED BEHAVIOR / OUTPUT</b><p>${esc(applicationCase.observed_behavior)}</p><h3>${esc(applicationCase.task)}</h3><label class="listener-field"><span>LIKELY DEVICE / ALGORITHM / METHOD</span><input id="implementation-guess" placeholder="Your best-supported diagnosis"></label><label class="listener-field"><span>CLUES AND REASONING</span><textarea id="implementation-reason" placeholder="Connect each observation to relevant properties from your notes…"></textarea></label><button id="investigate-review" class="start-button" type="button"><span>Review my diagnosis</span><b>↗</b></button></div>`;$('#investigate-review').addEventListener('click',async event=>{const guess=$('#implementation-guess').value.trim(),reason=$('#implementation-reason').value.trim();if(guess.length<2||reason.length<10){toast('Name a candidate and explain the evidence.');return;}const review=event.currentTarget;review.disabled=true;review.querySelector('span').textContent='Checking the evidence…';try{const result=await postJSON('/activities/api/analysis/application-investigation/evaluate',{topic,source_material:source,scenario:applicationCase.scenario,observed_behavior:applicationCase.observed_behavior,proposed_implementation:guess,evidence_reasoning:reason});showActivityResult('investigate-feedback',`<p class="listener-summary">${esc(result.summary)}</p><p>${esc(result.fit_review)}</p><div class="feedback-columns"><section class="feedback-card"><h4>SUPPORTING CLUES</h4>${listHtml(result.evidence_that_supports)}</section><section class="feedback-card corrections"><h4>RECONSIDER</h4>${listHtml(result.evidence_to_reconsider)}</section><section class="feedback-card missing"><h4>ALTERNATIVES</h4>${listHtml(result.plausible_alternatives)}</section></div><div class="listener-next"><b>FOLLOW-UP</b>${esc(result.follow_up)}</div>`);}catch(error){activityError('investigate-feedback',error);}finally{review.disabled=false;review.querySelector('span').textContent='Review my diagnosis';}});}catch(error){activityError('investigate-feedback',error);}finally{button.disabled=false;button.textContent='Create investigation';}});

let solutionScenario=null;
$('#solutions-create').addEventListener('click',async()=>{const topic=$('#solutions-topic').value.trim(),source=$('#solutions-source').value.trim(),problem=$('#solutions-problem').value.trim();if(topic.length<2||source.length<30||problem.length<30){toast('Add a topic, notes, and problem constraints.');return;}const button=$('#solutions-create');button.disabled=true;button.textContent='Preparing alternatives…';try{solutionScenario=await postJSON('/activities/api/analysis/compare-solutions/generate',{topic,source_material:source,problem});$('#solutions-options').innerHTML=`<p class="requirement-list"><b>REQUIREMENTS</b>${listHtml(solutionScenario.requirements)}</p>${solutionScenario.options.map(option=>`<article class="solution-option"><label><input type="radio" name="solution-choice" value="${esc(option.id)}"><span><b>${esc(option.name)}</b><small>${esc(option.approach)}</small></span></label><div class="option-tradeoffs"><span><b>Strengths:</b> ${esc(option.strengths.join('; '))}</span><span><b>Trade-offs:</b> ${esc(option.tradeoffs.join('; '))}</span></div></article>`).join('')}`;$('#solutions-reason-wrap').hidden=false;$('#solutions-review').disabled=false;$('#solutions-feedback').hidden=true;}catch(error){activityError('solutions-feedback',error);}finally{button.disabled=false;button.textContent='Create options';}});
$('#solutions-review').addEventListener('click',async()=>{const choice=$('input[name="solution-choice"]:checked')?.value,justification=$('#solutions-reason').value.trim();if(!solutionScenario||!choice||justification.length<20){toast('Choose an option and explain its trade-offs.');return;}const button=$('#solutions-review');button.disabled=true;button.querySelector('span').textContent='Weighing the trade-offs…';try{const result=await postJSON('/activities/api/analysis/compare-solutions/evaluate',{topic:$('#solutions-topic').value.trim(),source_material:$('#solutions-source').value.trim(),problem:$('#solutions-problem').value.trim(),requirements:solutionScenario.requirements,options:solutionScenario.options,chosen_option:choice,justification});showActivityResult('solutions-feedback',`<p class="listener-summary">${esc(result.summary)}</p><div class="feedback-columns"><section class="feedback-card"><h4>FIT TO REQUIREMENTS</h4><p>${esc(result.fit_to_requirements)}</p></section><section class="feedback-card missing"><h4>TRADE-OFF REASONING</h4><p>${esc(result.tradeoff_reasoning)}</p></section><section class="feedback-card"><h4>OTHER VIABLE OPTIONS</h4>${listHtml(result.viable_alternatives)}</section><section class="feedback-card corrections"><h4>CONSIDERATIONS</h4>${listHtml(result.missing_considerations)}</section></div>`);}catch(error){activityError('solutions-feedback',error);}finally{button.disabled=false;button.querySelector('span').textContent='Review my reasoning';}});

function reviewDesignPayload(result){renderReview('design-feedback',result,{met:'REQUIREMENTS ADDRESSED',strong:'SOUND DESIGN DECISIONS',gaps:'GAPS / RISKS',improve:'NEXT IMPROVEMENTS'});}
function designGraph(){return {nodes:designState.nodes,edges:designState.edges};}
$('#design-build-review').addEventListener('click',async event=>{const topic=$('#design-build-topic').value.trim(),source=$('#design-build-source').value.trim(),brief=$('#design-brief').value.trim();if(topic.length<2||source.length<30||brief.length<30||!designState.nodes.length){toast('Add a topic, notes, design brief, and at least one design block.');return;}const b=event.currentTarget;b.disabled=true;b.querySelector('span').textContent='Reviewing requirements…';try{reviewDesignPayload(await postJSON('/activities/api/design/build/review',{topic,source_material:source,design_brief:brief,...designGraph()}));}catch(error){activityError('design-feedback',error);}finally{b.disabled=false;b.querySelector('span').textContent='Review my design';}});
let designChallenge=null;
$('#improve-create').addEventListener('click',async()=>{const topic=$('#design-improve-topic').value.trim(),source=$('#design-improve-source').value.trim(),goal=$('#improvement-goal').value.trim();if(topic.length<2||source.length<30||goal.length<10){toast('Add a topic, reference notes, and improvement target.');return;}const b=$('#improve-create');b.disabled=true;b.textContent='Generating baseline…';try{designChallenge=await postJSON('/activities/api/design/improve/generate',{topic,source_material:source,improvement_goal:goal});$('#improve-baseline').innerHTML=`<b>EXISTING DESIGN</b><p>${esc(designChallenge.existing_design)}</p><b>IMPROVEMENT GOAL</b><p>${esc(designChallenge.improvement_goal)}</p><b>CONSTRAINTS</b>${listHtml(designChallenge.constraints)}`;$('#improve-review').disabled=false;$('#design-feedback').hidden=true;}catch(error){activityError('design-feedback',error);}finally{b.disabled=false;b.textContent='Create baseline challenge';}});
$('#improve-review').addEventListener('click',async event=>{if(!designChallenge||!designState.nodes.length){toast('Draw your proposed improved design first.');return;}const b=event.currentTarget;b.disabled=true;b.querySelector('span').textContent='Comparing proposed changes…';try{reviewDesignPayload(await postJSON('/activities/api/design/improve/review',{topic:$('#design-improve-topic').value.trim(),source_material:$('#design-improve-source').value.trim(),existing_design:designChallenge.existing_design,improvement_goal:designChallenge.improvement_goal,constraints:designChallenge.constraints,...designGraph()}));}catch(error){activityError('design-feedback',error);}finally{b.disabled=false;b.querySelector('span').textContent='Review my improvement';}});
$('#decompose-review').addEventListener('click',async event=>{const topic=$('#decompose-topic').value.trim(),source=$('#decompose-source').value.trim(),description=$('#system-description').value.trim();if(topic.length<2||source.length<30||description.length<30||!designState.nodes.length){toast('Add a topic, notes, system description, and mapped parts.');return;}const b=event.currentTarget;b.disabled=true;b.querySelector('span').textContent='Checking parts and interfaces…';try{reviewDesignPayload(await postJSON('/activities/api/design/decompose/review',{topic,source_material:source,system_description:description,...designGraph()}));}catch(error){activityError('design-feedback',error);}finally{b.disabled=false;b.querySelector('span').textContent='Review my decomposition';}});
$('#choices-review').addEventListener('click',async event=>{const topic=$('#choices-topic').value.trim(),source=$('#choices-source').value.trim(),description=$('#choices-description').value.trim(),reasoning=$('#choices-reasoning').value.trim();if(topic.length<2||source.length<30||description.length<30||reasoning.length<30){toast('Add the topic, notes, design context, and multiple reasons.');return;}const b=event.currentTarget;b.disabled=true;b.querySelector('span').textContent='Checking the design rationale…';try{reviewDesignPayload(await postJSON('/activities/api/design/choices/review',{topic,source_material:source,system_description:description,learner_reasoning:reasoning}));}catch(error){activityError('design-feedback',error);}finally{b.disabled=false;b.querySelector('span').textContent='Review my reasoning';}});

render();

// Integration reporting runs only when this page was launched from a learning module.
(() => {
  const params = new URLSearchParams(location.search);
  if (params.get('integration') !== '1') return;
  if (guidedActivityMode) document.documentElement.classList.add('guided-activity');
  const context = {
    session_id: params.get('session_id'),
    learner_id: params.get('learner_id'),
    topic_id: params.get('topic_id'),
    concept_id: params.get('concept_id'),
    concept_ids: (params.get('concept_ids') || params.get('concept_id') || '').split(',').filter(Boolean),
    module_id: params.get('module_id'),
    activity_type: params.get('activity_type') || 'memorization',
    topic: params.get('topic') || '',
  };
  if (!context.session_id || !context.topic_id || !context.concept_ids.length) return;
  const originalFetch = window.fetch.bind(window);
  window.fetch = async (input, init = {}) => {
    const response = await originalFetch(input, init);
    const rawUrl = typeof input === 'string' ? input : input?.url || '';
    const path = new URL(rawUrl, location.href).pathname;
    if (!response.ok || !/\/(evaluate|analyze|review|turn)$/.test(path) || path.includes('/integration/')) return response;
    try {
      const evaluation = await response.clone().json();
      const submission = typeof init.body === 'string' ? JSON.parse(init.body) : {};
      const tracked = await originalFetch('/api/integration/activity', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...context, activity_id: crypto.randomUUID(), evaluation, submission }),
      });
      const mastery = await tracked.json().catch(() => null);
      if (tracked.ok && mastery) {
        localStorage.setItem('vidhatri-last-mastery-update', JSON.stringify({
          topic_id: context.topic_id, concept_ids: context.concept_ids,
          mastery: mastery.updatedMastery?.masteryEstimate ?? null, at: Date.now(),
        }));
        window.dispatchEvent(new CustomEvent('vidhatri:mastery-updated', { detail: mastery }));
        if (guidedActivityMode) window.parent.postMessage({ type: 'vidya-guided-activity-complete' }, location.origin);
      }
    } catch (error) {
      console.warn('Knowledge Tracker could not record this evaluated activity.', error);
    }
    return response;
  };
  const layer = ({ memorization: 0, understanding: 1, analysis: 2, design: 3, research: 4 })[context.activity_type];
  const layerButton = document.querySelectorAll('#layer-tabs button')[layer];
  if (layerButton) setTimeout(() => layerButton.click(), 0);
  fetch(`/api/integration/activity-context?session_id=${encodeURIComponent(context.session_id)}&module_id=${encodeURIComponent(context.module_id)}`)
    .then((response) => response.ok ? response.json() : null)
    .then((module) => {
      if (!module) return;
      document.querySelectorAll('#topic, #game-topic, [id$="-topic"]').forEach((field) => {
        field.value = guidedActivityMode ? module.title || module.topic : module.topic;
        field.dispatchEvent(new Event('input', { bubbles: true }));
      });
      document.querySelectorAll('#source-material, [id$="-source"]').forEach((field) => {
        field.value = module.source_material;
        field.dispatchEvent(new Event('input', { bubbles: true }));
      });
      if (guidedRecallMode) startGuidedRecall();
    })
    .catch(() => {});
})();

if (guidedGameMode) {
  document.documentElement.classList.add('guided-game');
  $('#topic').value = (activityParams.get('topic') || 'Learning topic').slice(0, 100);
  const chosenMode = modes[Math.floor(Math.random() * modes.length)];
  $('#game').value = chosenMode;
  $('#difficulty').value = 'medium';
  setTimeout(() => form.requestSubmit(), 0);
}

if (guidedRecallMode) {
  document.documentElement.classList.add('guided-recall');
  window.setTimeout(startGuidedRecall, 2500);
}
