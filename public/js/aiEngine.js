/* =====================================================================================
   [MODULE] AIEngine (v3.0 智慧 AI 電腦補位決策引擎 — 純瘦身生活博弈版)
   ===================================================================================== */
const AIEngine = (() => {
  function pickBestTarget(actor, intent = 'prank') {
    const others = GameState.players.filter(o => o.id !== actor.id);
    if (!others.length) return null;
    if (intent === 'ally') {
      return [...others].sort((a, b) => b.obesity - a.obesity)[0];
    }
    if (intent === 'bento') {
      const withCards = others.filter(o => o.cards.length > 0).sort((a, b) => a.obesity - b.obesity);
      if (withCards.length) return withCards[0];
    }
    // Prefer teasing the #1 leader who doesn't currently hold regiftShield
    const noShield = others.filter(o => !o.regiftShield);
    const pool = noShield.length ? noShield : others;
    return [...pool].sort((a, b) => a.obesity - b.obesity)[0];
  }

  function pickCardToPlay(actor) {
    if (!actor.cards.length || actor.weakActiveThisTurn || GameState.cardUsedThisTurn) return -1;
    const style = actor.aiStyle || 'hybrid';

    const finIdx = actor.cards.findIndex(c => c.id === 'mealrep' && actor.obesity <= SharedGameConfig.WIN_OBESITY + 6);
    if (finIdx >= 0) return finIdx;

    const debuffed = actor.reboundTurns > 0 || actor.blurredTurns > 0 || actor.stepMod < 0;
    if (debuffed) {
      const cleanIdx = actor.cards.findIndex(c => c.id === 'checkup' || c.id === 'menu');
      if (cleanIdx >= 0) return cleanIdx;
    }

    const sorted = [...GameState.players].sort((a, b) => a.obesity - b.obesity);
    const myRank = sorted.findIndex(x => x.id === actor.id);
    if (myRank <= 1 && !actor.regiftShield) {
      const rIdx = actor.cards.findIndex(c => c.id === 'regift');
      if (rIdx >= 0) return rIdx;
    }

    if (myRank > 0 || style === 'drug') {
      const prankIdx = actor.cards.findIndex(c => ['boba', 'spam', 'dessert', 'bingewatch', 'remedy', 'swapbento'].includes(c.id));
      if (prankIdx >= 0) return prankIdx;
    }

    const buffIdx = actor.cards.findIndex(c => ['water2k', 'mealrep', 'spin', 'will', 'checkup', 'menu', 'coffee'].includes(c.id));
    if (buffIdx >= 0) return buffIdx;

    return actor.cards.length >= getMaxCards(actor) ? 0 : -1;
  }

  function pickEventOption(actor, options) {
    const valid = options.map((o, i) => ({ o, i })).filter(x => !x.o.disabled);
    if (!valid.length) return 0;
    const style = actor.aiStyle || 'hybrid';

    let best = valid[0];
    let bestScore = -999;

    valid.forEach(({ o, i }) => {
      const txt = `${o.label} ${(o.effects || []).map(e => e.text).join(' ')}`;
      let score = Math.random() * 2;

      if (style === 'gym') {
        if (txt.includes('健康') || txt.includes('❤️')) score += 12;
        if (txt.includes('衛教') || txt.includes('核心增肌') || txt.includes('穩定') || txt.includes('自律') || txt.includes('聽講')) score += 10;
        if (txt.includes('猛健樂') || txt.includes('水貨') || txt.includes('斷食')) score -= 12;
        if (txt.includes('免疫') || txt.includes('克制')) score += 8;
      } else if (style === 'drug') {
        if (txt.includes('猛健樂') || txt.includes('長效') || txt.includes('溫和日打')) score += 16;
        if (txt.includes('對賭') || txt.includes('請對手') || txt.includes('盲盒')) score += 10;
        if (txt.includes('-7%') || txt.includes('-8%') || txt.includes('-10%')) score += 9;
        if (txt.includes('衛教')) score -= 6;
      } else {
        if (actor.health < 2 && (txt.includes('健康') || txt.includes('❤️') || txt.includes('衛教'))) score += 13;
        if (actor.health >= 2 && (txt.includes('長效') || txt.includes('猛健樂') || txt.includes('溫和日打'))) score += 12;
        if (actor.sideEffectShield && txt.includes('猛健樂')) score += 20;
        if (txt.includes('克制') || txt.includes('免疫')) score += 8;
        if (txt.includes('-6%') || txt.includes('-7%') || txt.includes('-5%')) score += 6;
      }

      if (actor.combo >= 2 && (txt.includes('放棄掙扎') || txt.includes('大吃'))) score -= 10;
      if (score > bestScore) { bestScore = score; best = { o, i }; }
    });

    return best.i;
  }

  async function executeTurn(actor, forceTakeover = false) {
    const tok = GameState.sessionToken;
    if (!actor || (!actor.isAI && !forceTakeover) || GameState.phase !== 'AWAITING_ACTION') return;
    await sleep(750);
    if (!isSessionAlive(tok) || GameState.phase !== 'AWAITING_ACTION' || GameState.players[GameState.activeIdx]?.id !== actor.id) return;

    const cardIdx = pickCardToPlay(actor);
    if (cardIdx >= 0) {
      const card = actor.cards[cardIdx];
      let aiTarget = null;
      if (card.needTarget) {
        const intent = card.id === 'spin' ? 'ally' : card.id === 'swapbento' ? 'bento' : 'prank';
        aiTarget = pickBestTarget(actor, intent);
      }
      await useItemCard(actor, cardIdx, true, aiTarget);
      if (!isSessionAlive(tok) || GameState.phase !== 'AWAITING_ACTION' || GameState.players[GameState.activeIdx]?.id !== actor.id) return;
      await sleep(600);
    }

    if (!isSessionAlive(tok) || GameState.phase !== 'AWAITING_ACTION' || GameState.players[GameState.activeIdx]?.id !== actor.id) return;
    if (actor.health >= 3 && !actor.doubleStepUsed && !actor.weakActiveThisTurn && GameState.round >= 3) {
      if (Math.random() < 0.55) {
        GameState.doubleStepActive = true;
        updateHUD();
        await sleep(300);
      }
    }

    if (!isSessionAlive(tok) || GameState.phase !== 'AWAITING_ACTION' || GameState.players[GameState.activeIdx]?.id !== actor.id) return;
    await handleRollClick(true);
  }

  return { pickBestTarget, pickEventOption, executeTurn };
})();
