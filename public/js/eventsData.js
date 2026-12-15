/* =====================================================================================
   [MODULE 1B] EventsData (18 種命運事件 + 10 種全場突發事件)
   - 想新增/調整課堂事件文案與數值，直接修改此檔案即可！
   ===================================================================================== */
const FATE_EVENTS = [
  {
    type: 'choice', title: '網路代購「超便宜水貨瘦瘦針」', icon: '📦',
    desc: '社團團購來路不明的低價針劑，要冒險試打還是檢舉拒絕？',
    options: [
      {
        icon: '💉', label: '冒險施打水貨',
        effects: [{ text: '🎲 ≥4 成功：暴瘦 -12%', tone: 'good' }, { text: '🤮 ≤3 假藥：虛弱 1 回＋反彈期 2 回', tone: 'bad' }],
        action: async (p) => {
          const ok = await runInteractiveDiceCheck(p, {
            title: '水貨瘦瘦針真偽檢定', desc: '擲出 4～6 點抽到真貨大瘦；1～3 點買到假藥嚴重腸胃虛弱！',
            threshold: 4, successText: '暴瘦 -12% 肥胖', failText: '假藥虛弱 1 回合＋反彈期 2 回合'
          });
          if (ok) {
            await showBroadcastBanner('💉', `【${p.name}】水貨針竟然有效！`, '一口氣 -12% 肥胖！', '#10b981');
            await applyObesityChange(p, -12, '水貨瘦瘦針', 'drug');
          } else {
            p.weakTurns = Math.max(p.weakTurns, 1);
            p.reboundTurns = Math.max(p.reboundTurns, 2);
            p.sideEffectsHit++;
            await showBroadcastBanner('🤮', `【${p.name}】買到假藥腸胃重傷！`, '下回進入「虛弱限步 1 格＋禁卡」並觸發 2 回合反彈期！', '#f43f5e');
            SoundFX.bad(); await sleep(900);
          }
        }
      },
      {
        icon: '🛡️', label: '果斷檢舉並拒絕',
        effects: [{ text: '❤️ +1 健康度', tone: 'good' }, { text: '🃏 +1 道具卡', tone: 'info' }],
        action: async (p) => {
          await showBroadcastBanner('🛡️', `【${p.name}】成功識破假藥詐騙！`, '+1 健康度・獲贈 1 張道具卡', '#10b981');
          addHealth(p, 1, '識破假藥'); giveRandomCard(p); SoundFX.good(); await sleep(800);
        }
      }
    ]
  },
  {
    type: 'choice', title: '期末考／專案熬夜趕工', icon: '💻',
    desc: '明天就要交報告了，半夜肚子餓到咕嚕叫怎麼辦？',
    options: [
      {
        icon: '☕', label: '喝黑咖啡硬撐',
        effects: [{ text: '⚡ 下回步數 +2', tone: 'info' }, { text: '📈 +2% 肥胖', tone: 'warn' }],
        action: async (p) => {
          modifyStepMod(p, 2);
          addCoins(p, 3, '加班費補助', true);
          await showBroadcastBanner('☕', `【${p.name}】喝黑咖啡爆肝趕工！`, GameState.economyEnabled ? '下回步數 +2・熬夜水腫 +2%・加班費 +3 🪙' : '下回步數 +2・熬夜水腫 +2% 肥胖', '#0ea5e9');
          await applyObesityChange(p, 2, '熬夜水腫');
        }
      },
      {
        icon: '🍟', label: '叫宵夜外送邊吃邊做',
        effects: [{ text: '📈 +5% 肥胖', tone: 'bad' }, { text: '🃏 +2 道具卡', tone: 'info' }],
        action: async (p) => {
          await showBroadcastBanner('🍟', `【${p.name}】狂嗑宵夜換取靈感！`, '+5% 肥胖・獲得 2 張道具卡', '#f59e0b');
          giveRandomCard(p); giveRandomCard(p); await applyObesityChange(p, 5, '熬夜吃宵夜');
        }
      }
    ]
  },
  {
    type: 'choice', title: '朋友喜酒滿漢全席', icon: '🥂',
    desc: '好朋友結婚辦桌，滿桌油炸佛跳牆與甜點拼盤！',
    options: [
      {
        icon: '🥦', label: '禮貌出席只夾青菜',
        effects: [{ text: '❤️ +1 健康度', tone: 'good' }, { text: '📉 -2% 肥胖', tone: 'good' }],
        action: async (p) => {
          await showBroadcastBanner('🥦', `【${p.name}】喜酒超強自制力！`, '-2% 肥胖・+1 健康度', '#10b981');
          addHealth(p, 1, '喜酒克制'); await applyObesityChange(p, -2, '喜酒克制', 'health');
        }
      },
      {
        icon: '🍰', label: '吃回本狂掃甜點',
        effects: [{ text: '📈 +5% 肥胖', tone: 'bad' }, { text: '🃏 +2 道具卡', tone: 'info' }],
        action: async (p) => {
          addCoins(p, 3, '抽中婚禮遊戲獎金', true);
          await showBroadcastBanner('🍰', `【${p.name}】喜酒吃到撐破肚皮！`, GameState.economyEnabled ? '+5% 肥胖・+2 道具卡・婚禮抽獎 +3 🪙' : '+5% 肥胖・獲得 2 張道具卡', '#f43f5e');
          giveRandomCard(p); giveRandomCard(p); await applyObesityChange(p, 5, '喜酒狂吃');
        }
      }
    ]
  },
  {
    type: 'choice', title: '免費一對一教練體驗課', icon: '💪',
    desc: '健身房教練免費幫你上一堂魔鬼核心訓練，要全力衝刺嗎？',
    options: [
      {
        icon: '🔥', label: '全力爆汗操到鐵腿',
        effects: [{ text: '📉 -7% 肥胖', tone: 'good' }, { text: '❤️ +1 健康・🦵下回-1步', tone: 'warn' }],
        action: async (p) => {
          modifyStepMod(p, -1);
          await showBroadcastBanner('💪', `【${p.name}】完成魔鬼教練課！`, '-7% 肥胖・+1 健康・鐵腿下回步數 -1', '#10b981');
          addHealth(p, 1, '魔鬼教練課'); await applyObesityChange(p, -7, '魔鬼教練課', 'health');
        }
      },
      {
        icon: '🧘', label: '改成溫和伸展修復',
        effects: [{ text: '📉 -3% 肥胖・+1❤️', tone: 'good' }, { text: '🩺 解除反彈期與減速', tone: 'info' }],
        action: async (p) => {
          p.reboundTurns = 0; if (p.stepMod < 0) p.stepMod = 0;
          await showBroadcastBanner('🧘', `【${p.name}】溫和伸展修復狀態！`, '-3% 肥胖・+1 健康・解除反彈與減速', '#10b981');
          addHealth(p, 1, '伸展修復'); await applyObesityChange(p, -3, '伸展修復', 'health');
        }
      }
    ]
  },
  {
    type: 'choice', title: '體重進入停滯期（撞牆期）', icon: '🧱',
    desc: '連續一週體重計數字文風不動，你決定怎麼突破？',
    options: [
      {
        icon: '🧘', label: '調整作息耐心等待',
        effects: [{ text: '❤️ +1 健康度', tone: 'good' }, { text: '🩺 清除所有負面狀態', tone: 'info' }],
        action: async (p) => {
          p.weakTurns = 0; p.blurredTurns = 0; p.reboundTurns = 0;
          await showBroadcastBanner('🧘', `【${p.name}】平靜度過停滯期！`, '+1 健康度・清除所有異常', '#10b981');
          addHealth(p, 1, '穩定心態'); SoundFX.good(); await sleep(800);
        }
      },
      {
        icon: '⚡', label: '極端三天只喝水斷食',
        effects: [{ text: '📉 -7% 肥胖', tone: 'good' }, { text: '💔 -1 健康・下回步數 -1', tone: 'bad' }],
        action: async (p) => {
          p.health = Math.max(0, p.health - 1); modifyStepMod(p, -1);
          await showBroadcastBanner('⚡', `【${p.name}】採極端斷食法！`, '-7% 肥胖・但流失肌肉 -1 健康、下回 -1 步', '#f59e0b');
          await applyObesityChange(p, -7, '極端斷食');
        }
      }
    ]
  },
  {
    type: 'choice', title: '學校舉辦體能燃脂挑戰賽', icon: '🏅',
    desc: '通過體能測驗即可大瘦並領取獎勵道具！（健康度 ≥ 3 直接過關）',
    options: [
      {
        icon: '🏃', label: '報名挑戰！',
        effects: [{ text: '🎲 ≥4 或健康≥3：-7% & +1卡', tone: 'good' }, { text: '😅 失敗：小瘦 -2%', tone: 'info' }],
        action: async (p) => {
          let ok = p.health >= 3;
          if (!ok) {
            ok = await runInteractiveDiceCheck(p, {
              title: '體能燃脂挑戰賽', desc: '擲出 4～6 點過關拿大獎！',
              threshold: 4, successText: '過關！-7% 肥胖 & +1 道具卡', failText: '志在參加：-2% 肥胖'
            });
          }
          if (ok) {
            await showBroadcastBanner('🏅', `【${p.name}】通過體能挑戰賽！`, '-7% 肥胖・獲得 1 張道具卡', '#10b981');
            giveRandomCard(p); await applyObesityChange(p, -7, '體能挑戰優勝', 'health');
          } else {
            await showBroadcastBanner('😅', `【${p.name}】完賽領取參加獎`, '-2% 肥胖', '#0ea5e9');
            await applyObesityChange(p, -2, '挑戰參加獎', 'health');
          }
        }
      },
      {
        icon: '👏', label: '在場邊加油領補給',
        effects: [{ text: '🃏 +1 道具卡', tone: 'info' }],
        action: async (p) => {
          await showBroadcastBanner('👏', `【${p.name}】在場邊熱血加油！`, '獲得 1 張道具卡', '#0ea5e9');
          giveRandomCard(p); SoundFX.good(); await sleep(700);
        }
      }
    ]
  },
  {
    type: 'instant', title: '抽中免費健身房月卡', icon: '🎫',
    desc: '運氣爆棚！馬上開始規律重訓！',
    effects: [{ text: '📉 -5% 肥胖', tone: 'good' }, { text: '❤️ +1 健康度', tone: 'good' }],
    action: async (p) => {
      await showBroadcastBanner('🎫', `【${p.name}】抽中免費健身房月卡！`, '-5% 肥胖・+1 健康度', '#10b981');
      addHealth(p, 1, '健身月卡'); await applyObesityChange(p, -5, '健身月卡', 'health');
    }
  },
  {
    type: 'instant', title: '滑到深夜美食吃播短影音', icon: '📱',
    desc: '看著起司瀑布忍不住點了外送…（健康度 ≥ 4 免疫）',
    effects: [{ text: '📈 +4% 肥胖 (健康≥4免疫)', tone: 'bad' }],
    action: async (p) => {
      if (p.health >= 4 || p.talent === 'zen') {
        await showBroadcastBanner('🛡️', `【${p.name}】意志堅定直接滑走！`, p.talent === 'zen' ? '🧘 自律達人天賦免疫宵夜短影音' : '健康度 ≥ 4 免疫宵夜短影音', '#10b981');
        SoundFX.good(); await sleep(800);
      } else {
        await showBroadcastBanner('📱', `【${p.name}】被吃播洗腦點了宵夜！`, '+4% 肥胖', '#f43f5e');
        await applyObesityChange(p, 4, '宵夜吃播誘惑');
      }
    }
  },
  {
    type: 'instant', title: '天氣太冷窩在被窩不想動', icon: '🥶',
    desc: '整天黏在床上，下回合步數減少！',
    effects: [{ text: '🐢 下回步數 -1', tone: 'warn' }],
    action: async (p) => {
      modifyStepMod(p, -1);
      await showBroadcastBanner('🥶', `【${p.name}】天冷賴床不想出門！`, '下回合移動步數 -1', '#f59e0b');
      SoundFX.bad(); await sleep(800);
    }
  },
  {
    type: 'instant', title: '同事團購飲料居然沒揪你', icon: '🥲',
    desc: '雖然有點難過，但意外避開了全糖熱量炸彈！',
    effects: [{ text: '📉 -3% 肥胖', tone: 'good' }, { text: '🃏 +1 道具卡', tone: 'info' }],
    action: async (p) => {
      await showBroadcastBanner('🥲', `【${p.name}】因禍得福避開手搖飲！`, '-3% 肥胖・+1 道具卡', '#10b981');
      giveRandomCard(p); await applyObesityChange(p, -3, '避開團購飲料', 'health');
    }
  },
  {
    type: 'instant', title: '走路上下班達成日行萬步', icon: '👟',
    desc: '不知不覺累積超多日常活動量！',
    effects: [{ text: '📉 -4% 肥胖', tone: 'good' }, { text: '⚡ 下回步數 +1', tone: 'info' }],
    action: async (p) => {
      modifyStepMod(p, 1);
      await showBroadcastBanner('👟', `【${p.name}】達成日行萬步！`, '-4% 肥胖・下回步數 +1', '#10b981');
      await applyObesityChange(p, -4, '日行萬步', 'health');
    }
  },
  {
    type: 'instant', title: '年度健檢紅字警告', icon: '📋',
    desc: '嚇到立刻開始忌口！(若肥胖 > 60% 額外 -4%)',
    effects: [{ text: '❤️ +1 健康度', tone: 'good' }, { text: '📉 肥胖>60% 額外 -4%', tone: 'good' }],
    action: async (p) => {
      await showBroadcastBanner('📋', `【${p.name}】收到健檢紅字警告！`, p.obesity > 60 ? '+1 健康度・痛定思痛 -4% 肥胖' : '+1 健康度', '#f59e0b');
      addHealth(p, 1, '健檢警覺');
      if (p.obesity > 60) await applyObesityChange(p, -4, '痛定思痛', 'health');
      else { SoundFX.good(); await sleep(800); }
    }
  },
  {
    type: 'choice', title: '辦公室下午茶雞排珍奶團購', icon: '🧋',
    desc: '同事揪團訂罪惡下午茶！你要自律改喝無糖綠，還是順手請場上一位對手喝全糖珍奶？',
    options: [
      {
        icon: '🍵', label: '自律婉拒改喝無糖綠',
        effects: [{ text: '📉 -2% 肥胖', tone: 'good' }, { text: '❤️ +1 健康度', tone: 'good' }],
        action: async (p) => {
          await showBroadcastBanner('🍵', `【${p.name}】婉拒下午茶誘惑！`, '-2% 肥胖・+1 健康度', '#10b981');
          addHealth(p, 1, '婉拒下午茶');
          await applyObesityChange(p, -2, '改喝無糖綠', 'health');
        }
      },
      {
        icon: '🧋', label: '順手請對手喝全糖珍奶 (3D選角)',
        effects: [{ text: '🎯 目標對手 +5% 肥胖', tone: 'warn' }, { text: '🃏 自己抽 1 張卡', tone: 'info' }],
        action: async (p) => {
          const target = p.isAI
            ? AIEngine.pickBestTarget(p, 'prank')
            : await selectTargetIn3D(p, '🧋 辦公室團購請客', '點選一名玩家，熱情請他喝一杯全糖珍奶！');
          if (target) {
            await spawnProjectileVFX(p, target, 0xf43f5e);
            if (target.regiftShield) {
              target.regiftShield = false;
              SoundFX.regift();
              await showBroadcastBanner('🙅', `【${target.name}】禮貌婉拒並轉送回來！`, `「我飲控中，這杯還你！」【${p.name}】反喝 +5% 肥胖！`, '#a855f7');
              await spawnProjectileVFX(target, p, 0xc084fc);
              await applyObesityChange(p, 5, '珍奶被婉拒轉回');
            } else {
              await showBroadcastBanner('🧋', `【${p.name}】熱情請【${target.name}】喝下午茶！`, `【${target.name}】+5% 肥胖・【${p.name}】抽 1 張卡`, '#f43f5e');
              giveRandomCard(p);
              await applyObesityChange(target, 5, '被請喝下午茶珍奶');
            }
          }
        }
      }
    ]
  },
  {
    type: 'choice', title: '社區健康講座：瘦瘦針與停藥管理', icon: '🩺',
    desc: '專科醫師分享正確減重與避免停藥復胖的秘訣，現場還發放健康禮包！',
    options: [
      {
        icon: '📋', label: '認真聽講做筆記',
        effects: [{ text: '❤️ +1 健康度', tone: 'good' }, { text: '🩺 清除反彈期與所有異常', tone: 'info' }],
        action: async (p) => {
          p.reboundTurns = 0; p.weakTurns = 0; p.blurredTurns = 0;
          await showBroadcastBanner('🩺', `【${p.name}】掌握正確停藥管理！`, '+1 健康度・解除反彈期與異常狀態', '#10b981');
          addHealth(p, 1, '健康講座'); SoundFX.good(); await sleep(750);
        }
      },
      {
        icon: '🎁', label: '領取現場健康補給包',
        effects: [{ text: '🃏 獲得 2 張道具卡', tone: 'info' }],
        action: async (p) => {
          addCoins(p, 3, '講座抽獎禮券', true);
          await showBroadcastBanner('🎁', `【${p.name}】領走滿滿健康補給包！`, GameState.economyEnabled ? '獲得 2 張道具卡・禮券 +3 🪙' : '獲得 2 張互動道具卡', '#0ea5e9');
          giveRandomCard(p); giveRandomCard(p); SoundFX.good(); await sleep(700);
        }
      }
    ]
  },
  {
    type: 'choice', title: '網紅聯名「減重神秘盲盒」', icon: '🎁',
    desc: '桌上擺著三個包裝精美的神祕盲盒，每個都藏著完全不同的命運！',
    options: [
      { icon: '🟥', label: '紅色熱情盒', effects: [{ text: '🎲 隨機開出大獎或炸彈', tone: 'warn' }], action: async (p) => openMysteryBox(p, '紅色熱情盒') },
      { icon: '🟦', label: '藍色冷靜盒', effects: [{ text: '🎲 隨機開出大獎或炸彈', tone: 'warn' }], action: async (p) => openMysteryBox(p, '藍色冷靜盒') },
      { icon: '🟨', label: '金色傳說盒', effects: [{ text: '🎲 隨機開出大獎或炸彈', tone: 'warn' }], action: async (p) => openMysteryBox(p, '金色傳說盒') }
    ]
  },
  {
    type: 'choice', title: '抽中雙人豪華健康 SPA 券', icon: '🧖',
    desc: '可以獨享深度排毒，或找一位場上盟友一起清除負面狀態並瘦身！',
    options: [
      {
        icon: '🤝', label: '找盟友雙人同行 (3D選角)',
        effects: [{ text: '📉 雙方 -4% & +1❤️', tone: 'good' }, { text: '🃏 雙方各抽1卡 & 清異常', tone: 'info' }],
        action: async (p) => {
          const ally = p.isAI
            ? AIEngine.pickBestTarget(p, 'ally')
            : await selectTargetIn3D(p, '🧖 雙人健康 SPA', '請在 3D 場上點選一名盟友同享排毒 SPA！');
          if (ally) {
            [p, ally].forEach(x => { x.weakTurns = 0; x.blurredTurns = 0; x.reboundTurns = 0; });
            await showBroadcastBanner('🧖', `【${p.name}】揪【${ally.name}】去做雙人 SPA！`, '雙方 -4%・+1 健康・各抽 1 卡・清除異常', '#10b981');
            await spawnProjectileVFX(p, ally, 0x38bdf8);
            addHealth(p, 1, '雙人SPA'); addHealth(ally, 1, '雙人SPA');
            giveRandomCard(p); giveRandomCard(ally);
            await applyObesityChange(p, -4, 'SPA排毒', 'health');
            await applyObesityChange(ally, -4, 'SPA排毒', 'health');
          }
        }
      },
      {
        icon: '✨', label: '自己獨享 VIP 排毒',
        effects: [{ text: '📉 自己 -6% & +1❤️', tone: 'good' }, { text: '🩺 清除所有負面狀態', tone: 'info' }],
        action: async (p) => {
          p.weakTurns = 0; p.blurredTurns = 0; p.reboundTurns = 0;
          await showBroadcastBanner('✨', `【${p.name}】獨享 VIP 排毒 SPA！`, '-6% 肥胖・+1 健康・清除所有異常', '#10b981');
          addHealth(p, 1, 'VIP排毒');
          await applyObesityChange(p, -6, 'VIP排毒', 'health');
        }
      }
    ]
  },
  {
    type: 'choice', title: '限時 7 天魔鬼瘦身對賭', icon: '🎲',
    desc: '朋友跟你打賭這週能不能撐過嚴格控管，賭贏暴瘦、賭輸請吃宵夜！',
    options: [
      {
        icon: '🔥', label: '接受對賭豪賭一把！',
        effects: [{ text: '🎲 ≥4：暴瘦 -11%', tone: 'good' }, { text: '💥 ≤3：破功 +7%', tone: 'bad' }],
        action: async (p) => {
          const ok = await runInteractiveDiceCheck(p, {
            title: '7 天魔鬼瘦身對賭', desc: '擲出 4～6 點對賭大獲全勝；1～3 點半夜破功！',
            threshold: 4, successText: '🎉 贏得對賭！暴瘦 -11%', failText: '🍔 半夜破功！暴肥 +7%'
          });
          if (ok) {
            await showBroadcastBanner('🔥', `【${p.name}】魔鬼對賭大勝！`, '一口氣暴瘦 -11% 肥胖！', '#10b981');
            await applyObesityChange(p, -11, '魔鬼對賭大勝', 'health');
          } else {
            await showBroadcastBanner('🍔', `【${p.name}】對賭破功怒吃宵夜！`, '+7% 肥胖', '#f43f5e');
            await applyObesityChange(p, 7, '對賭破功');
          }
        }
      },
      {
        icon: '🙅', label: '不參加極端賭局',
        effects: [{ text: '📉 穩健 -2% 肥胖', tone: 'good' }],
        action: async (p) => {
          await showBroadcastBanner('🙅', `【${p.name}】拒絕極端對賭`, '穩健 -2% 肥胖', '#10b981');
          await applyObesityChange(p, -2, '穩健自律', 'health');
        }
      }
    ]
  },
  {
    type: 'instant', title: '被路人拍到醜照意外爆紅！', icon: '📸',
    desc: '羞恥心瞬間轉化為超強燃脂動力，直接點燃連擊狀態！',
    effects: [{ text: '📉 -4% 肥胖', tone: 'good' }, { text: '🔥 燃脂連擊 +1', tone: 'warn' }],
    action: async (p) => {
      p.combo = Math.max(p.combo || 0, 1);
      await showBroadcastBanner('📸', `【${p.name}】受刺激發憤圖強！`, '-4% 肥胖・直接點燃 🔥 燃脂連擊！', '#f59e0b');
      await applyObesityChange(p, -4, '發憤圖強', 'health');
    }
  }
];

async function openMysteryBox(p, boxName) {
  const roll = Math.random();
  if (roll < 0.4) {
    await showBroadcastBanner('🎁', `【${p.name}】打開${boxName}：頂級高蛋白大獎！`, '-9% 肥胖・+1 健康度', '#10b981');
    addCoins(p, 3, '盲盒獎金', true); addHealth(p, 1, '盲盒大獎'); await applyObesityChange(p, -9, '盲盒大獎', 'health');
  } else if (roll < 0.75) {
    await showBroadcastBanner('🎁', `【${p.name}】打開${boxName}：道具大禮包！`, '獲得 2 張道具卡・下回步數 +2', '#0ea5e9');
    addCoins(p, 2, '盲盒紅包', true); modifyStepMod(p, 2); giveRandomCard(p); giveRandomCard(p); SoundFX.good(); await sleep(800);
  } else {
    await showBroadcastBanner('💣', `【${p.name}】打開${boxName}：全糖珍珠炸彈！`, '+7% 肥胖', '#f43f5e');
    await applyObesityChange(p, 7, '盲盒奶茶炸彈');
  }
}

const GLOBAL_EVENTS = [
  {
    id: 'bbq', icon: '🍖', title: '全場突發：中秋烤肉節！', sub: '全員 +5% 肥胖（健康度 ≥ 3 減半為 +2%）', color: '#f97316',
    run: async () => {
      addBattleLog('🍖 【全場事件・中秋烤肉節】全員 +5% 肥胖（健康度 ≥ 3 減半為 +2%）', 'warn');
      const tok = GameState.sessionToken;
      for (const pl of GameState.players) {
        if (!isSessionAlive(tok)) return;
        const gain = pl.health >= 3 ? 2 : 5;
        await applyObesityChange(pl, gain, pl.health >= 3 ? '烤肉克制減半' : '中秋烤肉節', 'other', true);
      }
    }
  },
  {
    id: 'sportsday', icon: '🏅', title: '全場突發：全校運動會！', sub: '健康度前兩名額外 -4% 肥胖並獲得 1 張道具卡', color: '#10b981',
    run: async () => {
      addBattleLog('🏅 【全場事件・全校運動會】健康度前兩名額外 -4% 肥胖並獲得 1 張道具卡', 'good');
      const top2 = [...GameState.players].sort((a, b) => b.health - a.health).slice(0, 2);
      const tok = GameState.sessionToken;
      for (const pl of top2) {
        if (!isSessionAlive(tok)) return;
        giveRandomCard(pl);
        await applyObesityChange(pl, -4, '全校運動會', 'health', true);
      }
    }
  },
  {
    id: 'freeboba', icon: '🧋', title: '全場突發：免費手搖飲試喝會！', sub: '全員獲得 1 張道具卡，但肥胖最低的第 1 名被請客 +5%！', color: '#f43f5e',
    run: async () => {
      const leader = [...GameState.players].sort((a, b) => a.obesity - b.obesity)[0];
      addBattleLog(`🧋 【全場事件・免費手搖飲試喝會】全員抽 1 張卡，第 1 名【${leader.name}】被熱情請客 +5%`, 'warn');
      GameState.players.forEach(pl => giveRandomCard(pl));
      await applyObesityChange(leader, 5, '第1名被請喝珍奶', 'other', true);
    }
  },
  {
    id: 'coldwave', icon: '🥶', title: '全場突發：霸王級寒流來襲！', sub: '健康度 ≤ 1 者暴食 +5%；健康度 ≥ 3 者高代謝燃脂 -4%！', color: '#0ea5e9',
    run: async () => {
      addBattleLog('🥶 【全場事件・霸王寒流】健康 ≤ 1 者 +5% 肥胖；健康 ≥ 3 者高代謝 -4%！', 'info');
      const tok = GameState.sessionToken;
      for (const pl of GameState.players) {
        if (!isSessionAlive(tok)) return;
        if (pl.health <= 1) await applyObesityChange(pl, 5, '寒流暴食', 'other', true);
        else if (pl.health >= 3) await applyObesityChange(pl, -4, '寒流高代謝燃脂', 'health', true);
      }
    }
  },
  {
    id: 'clinicpromo', icon: '🛡️', title: '全場突發：健檢安全防護週！', sub: '全員獲得「免疫下次副作用」護盾，並解除停藥反彈期！', color: '#a855f7',
    run: async () => {
      addBattleLog('🛡️ 【全場事件・安全防護週】全員獲得副作用護盾並解除停藥反彈期！', 'good');
      GameState.players.forEach(pl => {
        pl.sideEffectShield = true; pl.reboundTurns = 0;
        spawn3DFloatSprite(pl, '🛡️ 獲得副作用盾!', '#38bdf8');
      });
      SoundFX.good(); updateHUD(); await sleep(1000);
    }
  },
  {
    id: 'windswap', icon: '🌪️', title: '全場突發：體重拉近大風吹！', sub: '最胖者激勵 -6% & 抽1卡；最瘦者太放鬆 +4%！', color: '#ec4899',
    run: async () => {
      const sorted = [...GameState.players].sort((a, b) => a.obesity - b.obesity);
      const best = sorted[0], worst = sorted[sorted.length - 1];
      addBattleLog(`🌪️ 【全場事件・大風吹】最胖【${worst.name}】-6% 並抽卡；最瘦【${best.name}】放鬆 +4%`, 'warn');
      giveRandomCard(worst);
      addCoins(worst, 4, '大風吹勵志補助', true);
      await applyObesityChange(worst, -6, '大風吹逆襲', 'health', true);
      if (best.id !== worst.id) await applyObesityChange(best, 4, '領先鬆懈', 'other', true);
    }
  },
  {
    id: 'walkathon', icon: '🏃', title: '全場突發：全民健走挑戰！', sub: '所有玩家立刻往前快跑 2 格，並齊步燃脂 -3%！', color: '#10b981',
    run: async () => {
      addBattleLog('🏃 【全場事件・全民健走挑戰】全員往前衝刺 2 格並 -3% 肥胖！', 'good');
      const tok = GameState.sessionToken;
      for (const pl of GameState.players) {
        if (!isSessionAlive(tok)) return;
        for (let s = 0; s < 2; s++) {
          const next = (pl.tile + 1) % 24;
          const off = getPlayerOffsetOnTile(pl.id);
          const toPos = new THREE.Vector3(tileCoords[next].x + off.x, 0.38, tileCoords[next].z + off.z);
          SoundFX.hop();
          if (NetworkAdapter.isHost()) NetworkAdapter.emitFX('hop', { playerId: pl.id, toTile: next, dur: 240, spin: false });
          await animateHop(pl.rig.root, pl.rig.root.position.clone(), toPos, 240, false);
          pl.tile = next;
          if (next === 0) {
            SoundFX.coin();
            giveRandomCard(pl);
            addCoins(pl, SharedGameConfig.ECONOMY.START_PASS_REWARD, '健走過起點發薪');
          }
        }
        await applyObesityChange(pl, -3, '全民健走', 'health', true);
      }
    }
  },
  {
    id: 'livestream', icon: '📱', title: '全場突發：網紅減重盲盒直播！', sub: '隨機一半玩家抽中神效 -5%，另一半踩雷 +4%！', color: '#f59e0b',
    run: async () => {
      addBattleLog('📱 【全場事件・盲盒直播】全員開箱！運氣決定 -5% 或 +4%！', 'info');
      const tok = GameState.sessionToken;
      for (const pl of GameState.players) {
        if (!isSessionAlive(tok)) return;
        const lucky = Math.random() < 0.5;
        await applyObesityChange(pl, lucky ? -5 : 4, lucky ? '盲盒神效' : '盲盒踩雷', 'other', true);
      }
    }
  },
  {
    id: 'salad_day', icon: '🥗', title: '全場突發：無肉原型蔬食日！', sub: '全員 +1 健康度，並立即解除虛弱與視力模糊！', color: '#22c55e',
    run: async () => {
      addBattleLog('🥗 【全場事件・原型蔬食日】全員 +1 健康度，清除虛弱與視力模糊！', 'good');
      GameState.players.forEach(pl => {
        pl.weakTurns = 0; pl.blurredTurns = 0;
        addHealth(pl, 1, '蔬食日');
      });
      SoundFX.good(); await sleep(1000);
    }
  },
  {
    id: 'sprint_week', icon: '⚡', title: '全場突發：終極燃脂衝刺週！', sub: '全員下回步數 +2！肥胖最高者額外獲得 2 張逆轉道具卡！', color: '#eab308',
    run: async () => {
      const worst = [...GameState.players].sort((a, b) => b.obesity - a.obesity)[0];
      addBattleLog(`⚡ 【全場事件・衝刺週】全員下回步數 +2！【${worst.name}】獲贈 2 張逆轉道具卡`, 'good');
      GameState.players.forEach(pl => {
        modifyStepMod(pl, 2);
        spawn3DFloatSprite(pl, '⚡ 下回步數 +2!', '#facc15');
      });
      giveRandomCard(worst); giveRandomCard(worst); addCoins(worst, 3, '衝刺補給金', true);
      SoundFX.good(); updateHUD(); await sleep(1000);
    }
  }
];
