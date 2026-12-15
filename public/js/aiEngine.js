/* =====================================================================================
   [MODULE] AIEngine (v2.0 智慧 AI 電腦補位決策引擎)
   - 三種流派性格：
     * gym    (健身狂 AI)  : 優先累積健康度、運動與原型餐，防禦與結盟為主
     * drug   (猛健樂 AI)  : 熱衷診所強效針與干擾領先者，高風險高爆發
     * hybrid (雙軌策略 AI): 先養健康 Lv2～3 防反彈，再看局勢打針與搶寶箱
   ===================================================================================== */
const AIEngine = (() => {
  function pickBestTarget(actor, intent = 'attack') {
    const others = GameState.players.filter(o => o.id !== actor.id);
    if (!others.length) return null;
    if (intent === 'ally') {
      // Cooperate with someone who is behind (highest obesity) so we don't help the #1 leader
      return [...others].sort((a, b) => b.obesity - a.obesity)[0];
    }
    if (intent === 'steal') {
      const withCards = others.filter(o => o.cards.length > 0).sort((a, b) => a.obesity - b.obesity);
      if (withCards.length) return withCards[0];
    }
    if (intent === 'swap') {
      // Find someone standing close to a golden chest
      const nearChest = others.find(o => GameState.chestTiles.some(ct => ((ct - o.tile + 24) % 24) <= 3));
      if (nearChest) return nearChest;
    }
    // Default attack: snipe lowest obesity leader (preferring targets without mirrorShield)
    const noMirror = others.filter(o => !o.mirrorShield);
    const pool = noMirror.length ? noMirror : others;
    return [...pool].sort((a, b) => a.obesity - b.obesity)[0];
  }

  function pickCardToPlay(actor) {
    if (!actor.cards.length || actor.weakActiveThisTurn || GameState.cardUsedThisTurn) return -1;
    const style = actor.aiStyle || 'hybrid';

    // Priority 1: Meal replacement if it wins immediately
    const finIdx = actor.cards.findIndex(c => c.id === 'mealrep' && actor.obesity <= SharedGameConfig.WIN_OBESITY + 6);
    if (finIdx >= 0) return finIdx;

    // Priority 2: Checkup / Menu when debuffed or planning drug
    const debuffed = actor.reboundTurns > 0 || actor.blurredTurns > 0 || actor.stepMod < 0;
    if (debuffed) {
      const cleanIdx = actor.cards.findIndex(c => c.id === 'checkup' || c.id === 'menu');
      if (cleanIdx >= 0) return cleanIdx;
    }

    // Priority 3: Mirror shield when leading (#1 or #2)
    const sorted = [...GameState.players].sort((a, b) => a.obesity - b.obesity);
    const myRank = sorted.findIndex(x => x.id === actor.id);
    if (myRank <= 1 && !actor.mirrorShield) {
      const mIdx = actor.cards.findIndex(c => c.id === 'mirror');
      if (mIdx >= 0) return mIdx;
    }

    // Priority 4: Attack leader if we are not #1
    if (myRank > 0 || style === 'drug') {
      const atkIdx = actor.cards.findIndex(c => ['boba', 'spam', 'remedy', 'steal'].includes(c.id));
      if (atkIdx >= 0) return atkIdx;
    }

    // Priority 5: Self-buffs & health cards
    const buffIdx = actor.cards.findIndex(c => ['water2k', 'mealrep', 'spin', 'will', 'checkup', 'menu', 'coffee'].includes(c.id));
    if (buffIdx >= 0) return buffIdx;

    return actor.cards.length >= 3 ? 0 : -1;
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
        if (txt.includes('衛教') || txt.includes('核心增肌') || txt.includes('穩定') || txt.includes('自律')) score += 10;
        if (txt.includes('猛健樂') || txt.includes('水貨') || txt.includes('斷食')) score -= 12;
        if (txt.includes('免疫') || txt.includes('克制')) score += 8;
      } else if (style === 'drug') {
        if (txt.includes('猛健樂') || txt.includes('長效') || txt.includes('溫和日打')) score += 16;
        if (txt.includes('對賭') || txt.includes('轉移') || txt.includes('戰帖') || txt.includes('盲盒')) score += 11;
        if (txt.includes('-7%') || txt.includes('-8%') || txt.includes('-10%')) score += 9;
        if (txt.includes('衛教')) score -= 6;
      } else {
        // Hybrid: build health to 2+ first, then mix clinic/sport intelligently
        if (actor.health < 2 && (txt.includes('健康') || txt.includes('❤️') || txt.includes('衛教'))) score += 13;
        if (actor.health >= 2 && (txt.includes('長效') || txt.includes('猛健樂') || txt.includes('溫和日打'))) score += 12;
        if (actor.sideEffectShield && txt.includes('猛健樂')) score += 20;
        if (txt.includes('克制') || txt.includes('免疫')) score += 8;
        if (txt.includes('-6%') || txt.includes('-7%') || txt.includes('-5%')) score += 6;
      }

      // Avoid bingeing if combo is active
      if (actor.combo >= 2 && (txt.includes('放棄掙扎') || txt.includes('大吃'))) score -= 10;
      if (score > bestScore) { bestScore = score; best = { o, i }; }
    });

    return best.i;
  }

  async function executeTurn(actor) {
    if (!actor || !actor.isAI || GameState.phase !== 'AWAITING_ACTION') return;
    await sleep(750);
    if (GameState.phase !== 'AWAITING_ACTION' || GameState.players[GameState.activeIdx]?.id !== actor.id) return;

    // 1. Consider playing a card
    const cardIdx = pickCardToPlay(actor);
    if (cardIdx >= 0) {
      const card = actor.cards[cardIdx];
      let aiTarget = null;
      if (card.needTarget) {
        const intent = card.id === 'spin' ? 'ally' : card.id === 'steal' ? 'steal' : card.id === 'swap' ? 'swap' : 'attack';
        aiTarget = pickBestTarget(actor, intent);
      }
      await useItemCard(actor, cardIdx, true, aiTarget);
      if (GameState.phase !== 'AWAITING_ACTION' || GameState.players[GameState.activeIdx]?.id !== actor.id) return;
      await sleep(600);
    }

    // 2. Consider double step if unlocked and beneficial
    if (actor.health >= 3 && !actor.doubleStepUsed && !actor.weakActiveThisTurn && GameState.round >= 3) {
      if (Math.random() < 0.55) {
        GameState.doubleStepActive = true;
        updateHUD();
        await sleep(300);
      }
    }

    // 3. Roll dice
    await handleRollClick(true);
  }

  return {
    pickBestTarget,
    pickEventOption,
    executeTurn
  };
})();
