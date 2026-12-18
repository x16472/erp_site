import { TemplateView } from "../api/template-view.js";
const view = new TemplateView();

import { apiData, escapeHtml, requireEmployee, jsonRequest } from "../api.js";

class AdventureController {
    constructor() {
        this.initialized = false;
        this.updateAdventureState = this.updateAdventureState.bind(this);
        this.generateRequestId = this.generateRequestId.bind(this);
        this.ensureInitialized = this.ensureInitialized.bind(this);
        this.loadWorldsAndSaves = this.loadWorldsAndSaves.bind(this);
        this.renderSlots = this.renderSlots.bind(this);
        this.openCreateModal = this.openCreateModal.bind(this);
        this.closeCreateModal = this.closeCreateModal.bind(this);
        this.submitCreateSave = this.submitCreateSave.bind(this);
        this.openSaveGame = this.openSaveGame.bind(this);
        this.openGameScreen = this.openGameScreen.bind(this);
        this.renderGameScreen = this.renderGameScreen.bind(this);
        this.renderDialogue = this.renderDialogue.bind(this);
        this.renderCombat = this.renderCombat.bind(this);
        this.renderActions = this.renderActions.bind(this);
        this.renderLogs = this.renderLogs.bind(this);
        this.renderJournalContent = this.renderJournalContent.bind(this);
        this.clearCompletedSave = this.clearCompletedSave.bind(this);
        this.dispatchAction = this.dispatchAction.bind(this);
        this.syncMobilePanels = this.syncMobilePanels.bind(this);
    }

    init() {
        const controller = this;
        if (this.initialized) return;
        this.initialized = true;
        controller.esc = escapeHtml;
        controller.currentEmployee = null;
        controller.activeWorldNo = 'DEMO_TOWN';
        controller.activeWorldData = null;
        controller.activeSave = null;
        controller.activeState = null;
        controller.activeRevision = 1;
        controller.hasInitialized = false;
        controller.adventureStatus = '就緒';
        controller.isActionPending = false;
        controller.selectedSlot = 1;
        controller.selectedTrait = '';
        controller.pendingAction = null;
        controller.pendingClear = null;
        controller.historyCursor = 0;
        controller.historyLogs = [];
        controller.advMainStage = document.querySelector('#advMainStage');
        controller.advWorkspaceMain = document.querySelector('#advWorkspaceMain');
        controller.advLogPanel = document.querySelector('#advLogPanel');
        controller.playerStateEl = document.querySelector('#playerState');
        controller.adventureSection = document.querySelector('#pl6');
        controller.adventureEntry = document.querySelector('#adventureEntry');
        controller.adventureGame = document.querySelector('#adventureGame');
        controller.advSlotsGrid = document.querySelector('#advSlotsGrid');
        controller.advWorldTitle = document.querySelector('#advWorldTitle');
        controller.advWorldDesc = document.querySelector('#advWorldDesc');
        controller.advCreateModal = document.querySelector('#advCreateModal');
        controller.advModalCloseBtn = document.querySelector('#advModalCloseBtn');
        controller.advCancelCreate = document.querySelector('#advCancelCreate');
        controller.advConfirmCreate = document.querySelector('#advConfirmCreate');
        controller.advPlayerPreview = document.querySelector('#advPlayerPreview');
        controller.advTraitsList = document.querySelector('#advTraitsList');
        controller.advBackToSaves = document.querySelector('#advBackToSaves');
        controller.advWorldNameDisplay = document.querySelector('#advWorldNameDisplay');
        controller.advSlotIndexDisplay = document.querySelector('#advSlotIndexDisplay');
        controller.advRevDisplay = document.querySelector('#advRevDisplay');
        controller.advSaveStatus = document.querySelector('#advSaveStatus');
        controller.advTimeBadge = document.querySelector('#advTimeBadge');
        controller.advLocTitle = document.querySelector('#advLocTitle');
        controller.advLocDesc = document.querySelector('#advLocDesc');
        controller.advTurnCounter = document.querySelector('#advTurnCounter');
        controller.advNpcPills = document.querySelector('#advNpcPills');
        controller.advObjPills = document.querySelector('#advObjPills');
        controller.advDialogueBox = document.querySelector('#advDialogueBox');
        controller.advSpeakerName = document.querySelector('#advSpeakerName');
        controller.advDialogueText = document.querySelector('#advDialogueText');
        controller.advDialogueChoices = document.querySelector('#advDialogueChoices');
        controller.advCombatArena = document.querySelector('#advCombatArena');
        controller.advCombatRound = document.querySelector('#advCombatRound');
        controller.advFighterPlayerName = document.querySelector('#advFighterPlayerName');
        controller.advCombatPlayerHpVal = document.querySelector('#advCombatPlayerHpVal');
        controller.advCombatPlayerHpBar = document.querySelector('#advCombatPlayerHpBar');
        controller.advCombatPlayerEpVal = document.querySelector('#advCombatPlayerEpVal');
        controller.advCombatPlayerEpBar = document.querySelector('#advCombatPlayerEpBar');
        controller.advFighterEnemyName = document.querySelector('#advFighterEnemyName');
        controller.advCombatEnemyHpVal = document.querySelector('#advCombatEnemyHpVal');
        controller.advCombatEnemyHpBar = document.querySelector('#advCombatEnemyHpBar');
        controller.advCombatActions = document.querySelector('#advCombatActions');
        controller.advActionsPanel = document.querySelector('#advActionsPanel');
        controller.advActionsGrid = document.querySelector('#advActionsGrid');
        controller.advLogStream = document.querySelector('#advLogStream');
        controller.advLoadMoreHistory = document.querySelector('#advLoadMoreHistory');
        controller.advCharAvatar = document.querySelector('#advCharAvatar');
        controller.advCharName = document.querySelector('#advCharName');
        controller.advCharDept = document.querySelector('#advCharDept');
        controller.advCharTrait = document.querySelector('#advCharTrait');
        controller.advCharHpText = document.querySelector('#advCharHpText');
        controller.advCharHpBar = document.querySelector('#advCharHpBar');
        controller.advCharEpText = document.querySelector('#advCharEpText');
        controller.advCharEpBar = document.querySelector('#advCharEpBar');
        controller.advCharGold = document.querySelector('#advCharGold');
        controller.advStatAtk = document.querySelector('#advStatAtk');
        controller.advStatDef = document.querySelector('#advStatDef');
        controller.advStatStr = document.querySelector('#advStatStr');
        controller.advStatAgi = document.querySelector('#advStatAgi');
        controller.advStatInt = document.querySelector('#advStatInt');
        controller.advStatCha = document.querySelector('#advStatCha');
        controller.advBagCount = document.querySelector('#advBagCount');
        controller.advEquipWeapon = document.querySelector('#advEquipWeapon');
        controller.advEquipArmor = document.querySelector('#advEquipArmor');
        controller.advInventoryList = document.querySelector('#advInventoryList');
        controller.advMapGrid = document.querySelector('#advMapGrid');
        controller.advJournalContent = document.querySelector('#advJournalContent');
        controller.advMobileTabs = document.querySelector('#advMobileTabs');
        controller.advSidebar = document.querySelector('#advSidebar');
        controller.currentJournalTab = 'quests';
        controller.currentMobileSub = 'scene';
        document.querySelector('#staffTabs')?.addEventListener('click', event => {
            const tab = event.target.closest('[data-panel]');
            if (!tab) return;
            if (tab.dataset.panel === 'pl6') {
                controller.ensureInitialized();
                // 點擊事件可能早於共用控制器切換 active，使用目標分頁更新狀態。
                controller.updateAdventureState(controller.activeState ? (controller.activeState.combat ? '戰鬥中' : '就緒') : controller.adventureStatus, tab.dataset.panel);
            } else if (controller.playerStateEl) {
                controller.playerStateEl.textContent = '工作區就緒';
            }
        });
        controller.advSlotsGrid?.addEventListener('click', event => {
            const clearBtn = event.target.closest('[data-action="clear-save"]');
            if (clearBtn) { controller.clearCompletedSave(clearBtn.dataset.saveNo, Number(clearBtn.dataset.revision)); return; }
            const newBtn = event.target.closest('[data-action="new-save"]');
            if (newBtn) {
                controller.openCreateModal(parseInt(newBtn.dataset.slot, 10));
                return;
            }
            const contBtn = event.target.closest('[data-action="continue-save"]');
            if (contBtn) {
                controller.openSaveGame(contBtn.dataset.saveNo);
                return;
            }
        });
        controller.advModalCloseBtn?.addEventListener('click', controller.closeCreateModal);
        controller.advCancelCreate?.addEventListener('click', controller.closeCreateModal);
        controller.advConfirmCreate?.addEventListener('click', controller.submitCreateSave);
        controller.advTraitsList?.addEventListener('click', event => {
            const card = event.target.closest('[data-trait-id]');
            if (!card) return;
            controller.advTraitsList.querySelectorAll('.adventure-trait-card').forEach(c => c.classList.remove('selected'));
            card.classList.add('selected');
            controller.selectedTrait = card.dataset.traitId;
        });
        controller.advBackToSaves?.addEventListener('click', () => {
            if (controller.isActionPending || controller.pendingAction || controller.pendingClear) { alert('請先確認目前行動或清除結果，再切換存檔。'); return; }
            controller.adventureGame.hidden = true;
            controller.adventureEntry.hidden = false;
            controller.loadWorldsAndSaves();
        });
        controller.advDialogueChoices?.addEventListener('click', event => {
            const btn = event.target.closest('[data-choice-payload]');
            if (!btn) return;
            const payload = JSON.parse(btn.dataset.choicePayload);
            controller.dispatchAction(payload);
        });
        controller.advCombatActions?.addEventListener('click', event => {
            const btn = event.target.closest('[data-action-payload]');
            if (!btn) return;
            const payload = JSON.parse(btn.dataset.actionPayload);
            controller.dispatchAction(payload);
        });
        controller.advMapGrid?.addEventListener('click', event => {
            const btn = event.target.closest('[data-travel-id]');
            if (!btn) return;
            controller.dispatchAction({
                action: 'move',
                target_location_id: btn.dataset.travelId,
            });
        });
        controller.advInventoryList?.addEventListener('click', event => {
            const btn = event.target.closest('[data-item-action]');
            if (!btn) return;
            const action = btn.dataset.itemAction;
            const itemId = btn.dataset.itemId;
            if (action === 'use') {
                controller.dispatchAction({ action: 'use_item', item_id: itemId });
            } else if (action === 'equip') {
                controller.dispatchAction({ action: 'equip_item', item_id: itemId });
            }
        });
        document.querySelector('.adventure-journal-tabs')?.addEventListener('click', event => {
            const btn = event.target.closest('[data-j]');
            if (!btn) return;
            document.querySelectorAll('.adv-j-tab').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            controller.currentJournalTab = btn.dataset.j;
            controller.renderJournalContent();
        });
        controller.advMobileTabs?.addEventListener('click', event => {
            const btn = event.target.closest('[data-sub]');
            if (!btn) return;
            controller.currentMobileSub = btn.dataset.sub;
            controller.advMobileTabs.querySelectorAll('.adventure-m-tab').forEach(b => b.classList.toggle('active', b === btn));
            controller.syncMobilePanels();
        });
        window.matchMedia('(max-width: 600px)').addEventListener('change', controller.syncMobilePanels);
        controller.adventureSection?.addEventListener('error', event => {
            if (event.target instanceof HTMLImageElement && !event.target.src.endsWith('/static/png/appicon.png')) event.target.src = 'static/png/appicon.png';
        }, true);
        controller.advLoadMoreHistory?.addEventListener('click', async () => {
            if (!controller.activeSave || controller.advLoadMoreHistory.disabled) return;
            controller.advLoadMoreHistory.disabled = true;
            try {
                const rows = await apiData(`/api/adventure/history?save_no=${encodeURIComponent(controller.activeSave.save_no)}&before_id=${controller.historyCursor}`);
                if (rows.length) {
                    controller.historyCursor = rows[rows.length - 1].cursor;
                    controller.historyLogs = [...rows.slice().reverse().flatMap(row => row.response.new_logs || []), ...controller.historyLogs];
                    controller.renderLogs(controller.historyLogs);
                }
            } catch (error) { alert(error.message); }
            finally { controller.advLoadMoreHistory.disabled = false; }
        });
        {
            const activeTab = document.querySelector('#staffTabs .active')?.dataset.panel;
            if (activeTab === 'pl6') {
                controller.ensureInitialized();
            }
        }
    }

    updateAdventureState(statusText, activeTab = document.querySelector('#staffTabs .active')?.dataset.panel) {
        const controller = this;
        controller.adventureStatus = statusText;
        if (controller.advSaveStatus) {
            controller.advSaveStatus.textContent = statusText;
        }
        if (activeTab === 'pl6' && controller.playerStateEl) {
            controller.playerStateEl.textContent = `穿越冒險：${statusText}`;
        }
    }

    generateRequestId() {
        const controller = this;
        return 'REQ_' + Math.random().toString(36).substring(2, 10) + '_' + Date.now();
    }

    async ensureInitialized() {
        const controller = this;
        if (controller.hasInitialized) return;
        controller.hasInitialized = true;
        controller.updateAdventureState('載入存檔中…');
        try {
            const session = await requireEmployee();
            controller.currentEmployee = session.employee;
            await controller.loadWorldsAndSaves();
            controller.updateAdventureState('就緒');
        } catch (err) {
            controller.hasInitialized = false;
            controller.updateAdventureState('載入失敗');
            console.error('穿越冒險初始化失敗：', err);
        }
    }

    async loadWorldsAndSaves() {
        const controller = this;
        const worlds = await apiData('/api/adventure/worlds');
        if (!worlds?.length) { controller.advSlotsGrid.textContent = '目前沒有開放的世界。'; return; }
        if (worlds && worlds.length) {
            controller.activeWorldData = worlds[0];
            controller.activeWorldNo = controller.activeWorldData.world_no;
            if (controller.advWorldTitle) controller.advWorldTitle.textContent = controller.activeWorldData.world_name;
            if (controller.advWorldDesc) controller.advWorldDesc.textContent = controller.activeWorldData.description;
        }

        const saves = await apiData('/api/adventure/saves');
        controller.renderSlots(saves || []);
    }

    renderSlots(saves) {
        const controller = this;
        view.replace(controller.advSlotsGrid, '');
        const worldSaves = saves.filter(s => s.world_no === controller.activeWorldNo);

        for (let slot = 1; slot <= 3; slot++) {
            const existing = worldSaves.find(s => s.slot_index === slot);
            const card = document.createElement('div');
            card.className = `portal-card adventure-slot-card ${existing ? '' : 'adventure-slot-empty'}`;

            if (existing) {
                const timeDesc = { morning: '清晨', noon: '正午', dusk: '傍晚', night: '深夜' }[existing.time_of_day] || '白天';
                view.replace(card, view.create('adventure-render-slots-3', {
                    "data-save-no": (existing.save_no),
                    "slot": slot,
                    "character-display_name": existing.character?.display_name || '冒險者',
                    "character-department": existing.character?.department || '',
                    "character-position": existing.character?.position || '',
                    "existing-save_display_no": existing.save_display_no || "—",
                    "existing-version_display_no": existing.version_display_no || "—",
                    "existing-revision": existing.revision,
                    "existing-turn": existing.completed ? '★ 已破關' : `第 ${existing.turn} 回合`,
                    "timedesc": timeDesc,
                    "existing-hp": existing.hp,
                    "existing-max_hp": existing.max_hp,
                    "existing-gold": existing.gold,
                    "existing-completed": existing.completed ? '查看結局' : '繼續冒險',
                    "revision-button": existing.completed ? view.create('adventure-render-slots-2', { "data-save-no": (existing.save_no), "data-revision": (existing.revision) }) : '',
                }));
            } else {
                view.replace(card, view.create('adventure-render-slots', { "data-slot": (slot), "slot": slot }));
            }
            controller.advSlotsGrid.appendChild(card);
        }
    }

    async openCreateModal(slot) {
        const controller = this;
        if (controller.pendingClear || controller.isActionPending) { alert('請先確認目前清除或行動結果。'); return; }
        controller.selectedSlot = slot;
        controller.selectedTrait = '';
        if (controller.advPlayerPreview && controller.currentEmployee) {
            view.replace(controller.advPlayerPreview, view.create('adventure-open-create-modal-3', {
                "src": (controller.currentEmployee.photo_file ? `static/staff/${controller.currentEmployee.photo_file}` : 'static/png/appicon.png'),
                "currentemployee-display_name": controller.currentEmployee.display_name,
                "currentemployee-employee_id": controller.currentEmployee.employee_id,
                "currentemployee-department": controller.currentEmployee.department,
                "currentemployee-position": controller.currentEmployee.position,
            }));
        }

        const traits = controller.activeWorldData?.traits || [];
        controller.selectedTrait = traits[0]?.id || '';
        view.replace(controller.advTraitsList, view.list(traits.map((t, idx) => view.create('adventure-open-create-modal-2', {
            "class": "adventure-trait-card " + (idx === 0 ? 'selected' : '') + " btn second",
            "data-trait-id": (t.id),
            "t-name": t.name,
            "t-desc": t.desc || '',
        })), '') || view.create('adventure-open-create-modal'));

        controller.advCreateModal.showModal();
    }

    closeCreateModal() {
        const controller = this;
        controller.advCreateModal.close();
    }

    async submitCreateSave() {
        const controller = this;
        if (controller.advConfirmCreate.disabled) return;
        controller.advConfirmCreate.disabled = true;
        controller.updateAdventureState('正在進入故事世界…');
        try {
            const session = await requireEmployee();
            const payload = {
                world_no: controller.activeWorldNo,
                slot_index: controller.selectedSlot,
                trait_id: controller.selectedTrait,
            };
            const result = await jsonRequest('/api/adventure/saves/create', payload, {
                csrf: session.csrf,
                fallbackMessage: '建立存檔失敗',
            });
            controller.closeCreateModal();
            controller.openGameScreen(result);
        } catch (err) {
            alert(err.message || '建立存檔失敗');
            controller.updateAdventureState('就緒');
        } finally {
            controller.advConfirmCreate.disabled = false;
        }
    }

    async openSaveGame(saveNo) {
        const controller = this;
        if (controller.pendingClear) { alert('請再次按清除，先確認上一筆清除結果。'); return; }
        controller.updateAdventureState('正在載入存檔…');
        try {
            const result = await apiData(`/api/adventure/state?save_no=${encodeURIComponent(saveNo)}`);
            controller.openGameScreen(result);
        } catch (err) {
            alert(err.message || '載入存檔失敗');
            controller.updateAdventureState('就緒');
        }
    }

    openGameScreen(data) {
        const controller = this;
        controller.activeSave = data;
        controller.historyCursor = 0;
        controller.historyLogs = [];
        controller.activeState = data.state;
        controller.activeRevision = data.revision;

        controller.adventureEntry.hidden = true;
        controller.adventureGame.hidden = false;

        controller.renderGameScreen();
        controller.syncMobilePanels();
        controller.updateAdventureState(controller.activeState.combat ? '戰鬥中' : '就緒');
    }

    renderGameScreen() {
        const controller = this;
        if (!controller.activeSave || !controller.activeState) return;

        // 頂部資訊
        controller.advWorldNameDisplay.textContent = controller.activeSave.world_name || '陌生小鎮';
        controller.advSlotIndexDisplay.textContent = controller.activeSave.slot_index;
        controller.advRevDisplay.textContent = controller.activeRevision;

        // 場景資訊卡
        controller.advTimeBadge.textContent = controller.activeState.time_name || '白天';
        controller.advLocTitle.textContent = controller.activeSave.location?.name || '未知地點';
        controller.advLocDesc.textContent = controller.activeSave.location?.description || '';
        controller.advTurnCounter.textContent = controller.activeState.turn || 1;

        // 在場 NPC
        const npcs = controller.activeSave.npcs_in_scene || [];
        view.replace(controller.advNpcPills, npcs.length ? view.list(npcs.map(npc => view.create('adventure-render-game-screen-9', {
            "src": (npc.photo_file ? `static/staff/${npc.photo_file}` : 'static/png/appicon.png'),
            "alt": (npc.name),
            "npc-name": npc.name,
            "npc-title": npc.title || '居民',
        })), '') : view.create('adventure-render-game-screen-8'));

        // 環境物件
        const objects = controller.activeSave.location?.objects || [];
        view.replace(controller.advObjPills, objects.length ? view.list(objects.map(obj => view.create('adventure-render-game-screen-7', { "obj-name": obj.name })), '') : view.create('adventure-render-game-screen-6'));

        // 側欄角色屬性
        const char = controller.activeState.character || {};
        controller.advCharName.textContent = char.display_name || '冒險者';
        controller.advCharDept.textContent = `${char.department || ''} · ${char.position || ''}`;
        controller.advCharTrait.textContent = char.trait_name || '無特長';
        if (controller.advCharAvatar && char.photo_file) {
            controller.advCharAvatar.src = `static/staff/${controller.esc(char.photo_file)}`;
        }

        const hpPercent = Math.max(0, Math.min(100, (char.hp / char.max_hp) * 100));
        controller.advCharHpText.textContent = `${char.hp} / ${char.max_hp}`;
        controller.advCharHpBar.value = hpPercent;

        const epPercent = Math.max(0, Math.min(100, (char.ep / char.max_ep) * 100));
        controller.advCharEpText.textContent = `${char.ep} / ${char.max_ep}`;
        controller.advCharEpBar.value = epPercent;

        controller.advCharGold.textContent = `${char.gold} 金幣`;

        controller.advStatAtk.textContent = char.atk || 10;
        controller.advStatDef.textContent = char.def || 5;
        const attrs = char.attributes || {};
        controller.advStatStr.textContent = attrs.strength || 10;
        controller.advStatAgi.textContent = attrs.agility || 10;
        controller.advStatInt.textContent = attrs.intellect || 10;
        controller.advStatCha.textContent = attrs.charisma || 10;

        // 側欄背包與裝備
        const equip = controller.activeState.equipment || {};
        controller.advEquipWeapon.textContent = equip.weapon || '無';
        controller.advEquipArmor.textContent = equip.armor || '無';

        const inv = controller.activeState.inventory || [];
        controller.advBagCount.textContent = `${inv.reduce((sum, i) => sum + i.count, 0)} 件`;
        view.replace(controller.advInventoryList, inv.length ? view.list(inv.map(i => view.create('adventure-render-game-screen-5', {
            "i-name": i.name,
            "i-count": i.count,
            "i-description": i.description || '',
            "item_id-button": i.type === 'consumable' ? view.create('adventure-render-game-screen-3', { "data-item-id": (i.item_id) }) : '',
            "equipped-button": ['weapon', 'armor', 'accessory'].includes(i.type) ? view.create('adventure-render-game-screen-4', { "data-item-id": (i.item_id), "i-equipped": i.equipped ? '卸下' : '裝備' }) : '',
        })), '') : view.create('adventure-render-game-screen-2'));

        // 地圖列表
        const exits = controller.activeSave.location?.exits || [];
        view.replace(controller.advMapGrid, view.list(exits.map(e => view.create('adventure-render-game-screen', { "data-travel-id": (e.id), "e-name": e.name })), ''));

        // 手札內容
        controller.renderJournalContent();

        // 歷史紀錄
        controller.renderLogs(controller.activeState.recent_logs || []);

        // 根據狀態切換展示區塊（對話 vs 戰鬥 vs 自由探索）
        if (controller.activeState.flags?.game_ended) {
            controller.advCombatArena.hidden = true;
            controller.advDialogueBox.hidden = true;
            controller.advActionsPanel.hidden = false;
            controller.renderActions(controller.activeSave.available_actions || []);
        } else if (controller.activeState.combat) {
            controller.advDialogueBox.hidden = true;
            controller.advActionsPanel.hidden = true;
            controller.advCombatArena.hidden = false;
            controller.renderCombat(controller.activeState.combat);
        } else if (controller.activeState.interaction) {
            controller.advCombatArena.hidden = true;
            controller.advActionsPanel.hidden = true;
            controller.advDialogueBox.hidden = false;
            controller.renderDialogue();
        } else {
            controller.advCombatArena.hidden = true;
            controller.advDialogueBox.hidden = true;
            controller.advActionsPanel.hidden = false;
            controller.renderActions(controller.activeSave.available_actions || []);
        }
    }

    renderDialogue() {
        const controller = this;
        const choices = controller.activeSave.available_actions || [];
        const lastLog = [...(controller.activeState.recent_logs || [])].reverse().find(l => l.type === 'dialogue' || l.type === 'narrative');

        controller.advSpeakerName.textContent = lastLog?.speaker || '對話事件';
        controller.advDialogueText.textContent = lastLog?.text || '請選擇你的回應：';

        view.replace(controller.advDialogueChoices, view.list(choices.map(c => view.create('adventure-render-dialogue', { "data-choice-payload": (JSON.stringify(c)), "c-label": c.label })), ''));
    }

    renderCombat(combat) {
        const controller = this;
        controller.advCombatRound.textContent = combat.round || 1;
        controller.advFighterPlayerName.textContent = controller.activeState.character?.display_name || '玩家';
        controller.advFighterEnemyName.textContent = combat.enemy_name || '敵人';

        const char = controller.activeState.character || {};
        const pHpPct = Math.max(0, Math.min(100, (char.hp / char.max_hp) * 100));
        controller.advCombatPlayerHpVal.textContent = `${char.hp}/${char.max_hp}`;
        controller.advCombatPlayerHpBar.value = pHpPct;

        const pEpPct = Math.max(0, Math.min(100, (char.ep / char.max_ep) * 100));
        controller.advCombatPlayerEpVal.textContent = `${char.ep}/${char.max_ep}`;
        controller.advCombatPlayerEpBar.value = pEpPct;

        const eHpPct = Math.max(0, Math.min(100, (combat.enemy_hp / combat.enemy_max_hp) * 100));
        controller.advCombatEnemyHpVal.textContent = `${combat.enemy_hp}/${combat.enemy_max_hp}`;
        controller.advCombatEnemyHpBar.value = eHpPct;

        const actions = controller.activeSave.available_actions || [];
        view.replace(controller.advCombatActions, view.list(actions.map(a => view.create('adventure-render-combat', {
            "class": "btn " + (a.subaction === 'attack' ? 'primary' : 'second'),
            "data-action-payload": (JSON.stringify(a)),
            "a-label": a.label,
        })), ''));
    }

    renderActions(actions) {
        const controller = this;
        view.replace(controller.advActionsGrid, '');
        if (controller.activeState.flags?.game_ended) {
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'btn red';
            button.textContent = '清除此存檔，釋放槽位';
            button.onclick = () => controller.clearCompletedSave(controller.activeSave.save_no, controller.activeRevision);
            controller.advActionsGrid.appendChild(button);
            return;
        }
        if (!actions.length) {
            view.replace(controller.advActionsGrid, view.create('adventure-render-actions-4'));
            return;
        }

        actions.forEach(a => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'btn second adventure-act-btn';
            view.replace(btn, view.create('adventure-render-actions-3', {
                "a-label": a.label,
                "desc-span": a.desc ? view.create('adventure-render-actions', { "a-desc": a.desc }) : '',
                "join-span": a.cost && Object.keys(a.cost).length ? view.create('adventure-render-actions-2', {
                    "v-join": Object.entries(a.cost).map(([k, v]) => `${k === 'turn' ? '回合' : k === 'ep' ? '精力' : '金幣'} -${v}`).join('，'),
                }) : '',
            }));
            btn.addEventListener('click', () => controller.dispatchAction(a));
            controller.advActionsGrid.appendChild(btn);
        });
    }

    renderLogs(logs) {
        const controller = this;
        view.replace(controller.advLogStream, view.list(logs.map(l => view.create('adventure-render-logs', {
            "class": "adventure-log-item " + (l.type || 'narrative') + " hint",
            "l-turn": l.turn,
            "l-text": l.text,
        })), ''));
        controller.advLogStream.scrollTop = controller.advLogStream.scrollHeight;
    }

    renderJournalContent() {
        const controller = this;
        if (controller.currentJournalTab === 'quests') {
            const quests = controller.activeState.quests || [];
            view.replace(controller.advJournalContent, quests.length ? view.list(quests.map(q => view.create('adventure-render-journal-content-7', {
                "q-name": q.name,
                "q-stage": q.completed ? '（★ 已達成）' : `（階段 ${q.stage}）`,
                "q-description": q.description,
                "method_used-div": q.method_used ? view.create('adventure-render-journal-content-6', { "q-method_used": q.method_used }) : '',
            })), '') : view.create('adventure-render-journal-content-5'));
        } else if (controller.currentJournalTab === 'relations') {
            const rels = controller.activeState.relationships || [];
            view.replace(controller.advJournalContent, rels.length ? view.list(rels.map(r => view.create('adventure-render-journal-content-4', { "r-name": r.name, "r-title": r.title || '人物', "r-affinity": r.affinity })), '') : view.create('adventure-render-journal-content-3'));
        } else {
            const clues = controller.activeState.clues || [];
            view.replace(controller.advJournalContent, clues.length ? view.list(clues.map(c => view.create('adventure-render-journal-content-2', { "c": c })), '') : view.create('adventure-render-journal-content'));
        }
    }

    async clearCompletedSave(saveNo, revision) {
        const controller = this;
        if (controller.isActionPending || controller.pendingAction) { alert('請先確認目前行動結果，再清除存檔。'); return; }
        if (controller.pendingClear && controller.pendingClear.save_no !== saveNo) { alert('請先重試上一筆存檔清除。'); return; }
        if (!controller.pendingClear && !confirm('確定完整清除此已破關存檔？角色、物品、任務、進度及全部行動歷史都會永久刪除，槽位還原為空，無法復原。')) return;
        controller.pendingClear ||= { save_no: saveNo, expected_revision: revision };
        controller.isActionPending = true;
        controller.updateAdventureState('清除存檔中…');
        try {
            const session = await requireEmployee();
            await jsonRequest('/api/adventure/saves/clear', controller.pendingClear, { csrf: session.csrf });
            controller.pendingClear = null;
            controller.activeSave = controller.activeState = null;
            controller.activeRevision = 1;
            controller.historyCursor = 0; controller.historyLogs = [];
            controller.advLogStream.replaceChildren();
            controller.adventureGame.hidden = true;
            controller.adventureEntry.hidden = false;
            controller.advSlotsGrid.replaceChildren();
            try { await controller.loadWorldsAndSaves(); controller.updateAdventureState('已清除存檔，可重新建立角色'); }
            catch (error) {
                controller.advSlotsGrid.textContent = '存檔已清除；清單讀取失敗，請重新整理頁面。';
                controller.updateAdventureState('已清除存檔，清單更新失敗');
            }
        } catch (error) {
            if (error.status && error.status < 500) controller.pendingClear = null;
            alert((error.message || '清除結果尚未確認') + (controller.pendingClear ? '；請再次按同一筆存檔的清除按鈕確認結果。' : ''));
            controller.updateAdventureState(controller.pendingClear ? '清除結果待確認' : '清除未完成，請重新載入存檔');
            if (error.code === 'CONFLICT') {
                if (controller.adventureGame.hidden) {
                    try { await controller.loadWorldsAndSaves(); } catch { controller.updateAdventureState('存檔清單更新失敗，請重新整理'); }
                } else { await controller.openSaveGame(saveNo); }
            }
        } finally { controller.isActionPending = false; }
    }

    async dispatchAction(actionPayload) {
        const controller = this;
        if (controller.isActionPending) return;
        if (controller.pendingClear) { alert('請先確認存檔清除結果。'); return; }
        controller.isActionPending = true;
        controller.updateAdventureState('行動處理中…');

        try {
            const session = await requireEmployee();
            const requestId = controller.pendingAction?.request_id || controller.generateRequestId();
            const payload = controller.pendingAction || {
                save_no: controller.activeSave.save_no,
                request_id: requestId,
                expected_revision: controller.activeRevision,
                action: actionPayload,
            };

            controller.pendingAction = payload;
            const result = await jsonRequest('/api/adventure/action', payload, {
                csrf: session.csrf,
                fallbackMessage: '行動執行失敗',
            });

            controller.pendingAction = null;
            // 更新狀態
            controller.activeState = result.state;
            controller.activeRevision = result.revision;
            controller.activeSave.location = result.location;
            controller.activeSave.npcs_in_scene = result.npcs_in_scene;
            controller.activeSave.available_actions = result.available_actions;

            controller.renderGameScreen();
            controller.updateAdventureState(controller.activeState.combat ? '戰鬥中' : '就緒');
        } catch (err) {
            if (err.code === 'CONFLICT') {
                controller.pendingAction = null;
                alert('存檔狀態已在其他視窗或操作中更新，正在為您同步最新狀態…');
                await controller.openSaveGame(controller.activeSave.save_no);
            } else {
                if (err.status && err.status < 500) controller.pendingAction = null;
                alert((err.message || '行動執行失敗') + (controller.pendingAction ? '；再次操作將先確認上一筆行動結果。' : ''));
                controller.updateAdventureState('就緒');
            }
        } finally {
            controller.isActionPending = false;
        }
    }

    syncMobilePanels() {
        const controller = this;
        const mobile = window.matchMedia('(max-width: 600px)').matches;
        const showScene = !mobile || ['scene', 'log'].includes(controller.currentMobileSub);
        if (controller.advWorkspaceMain) controller.advWorkspaceMain.hidden = !showScene;
        if (controller.advMainStage) controller.advMainStage.hidden = mobile && controller.currentMobileSub !== 'scene';
        if (controller.advLogPanel) controller.advLogPanel.hidden = mobile && controller.currentMobileSub !== 'log';
        controller.advSidebar.hidden = mobile && showScene;
        const ids = { char: 'advSubChar', bag: 'advSubBag', map: 'advSubMap', quests: 'advSubQuests' };
        document.querySelectorAll('#advSidebar .adventure-card').forEach(card => {
            card.hidden = mobile && !showScene && card.id !== ids[controller.currentMobileSub];
        });
    }
}

export const AdventurePlayer = new AdventureController();
