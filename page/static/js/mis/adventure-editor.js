import { TemplateView } from "../api/template-view.js";
const view = new TemplateView();

import { apiData, jsonRequest } from "../api.js";
import { renderFields, nodeTemplates, clone } from './adventure-form.js';

class AdventureEditorController {
    constructor() {
        this.initialized = false;
        this.setDirty = this.setDirty.bind(this);
        this.pushUndo = this.pushUndo.bind(this);
        this.undo = this.undo.bind(this);
        this.redo = this.redo.bind(this);
        this.adminRequest = this.adminRequest.bind(this);
        this.initAdventureEditor = this.initAdventureEditor.bind(this);
        this.loadWorlds = this.loadWorlds.bind(this);
        this.updateWorldStatusBadge = this.updateWorldStatusBadge.bind(this);
        this.loadStaffOptions = this.loadStaffOptions.bind(this);
        this.loadDraft = this.loadDraft.bind(this);
        this.renderAll = this.renderAll.bind(this);
        this.renderSubnavFlows = this.renderSubnavFlows.bind(this);
        this.renderFlowchartWorkspace = this.renderFlowchartWorkspace.bind(this);
        this.clearCanvas = this.clearCanvas.bind(this);
        this.renderCanvasGraph = this.renderCanvasGraph.bind(this);
        this.drawConnections = this.drawConnections.bind(this);
        this.applyTransform = this.applyTransform.bind(this);
        this.renderNodeListView = this.renderNodeListView.bind(this);
        this.renderNodeInspector = this.renderNodeInspector.bind(this);
        this.renderResourceWorkspace = this.renderResourceWorkspace.bind(this);
        this.bindEditorEvents = this.bindEditorEvents.bind(this);
        this.saveDraft = this.saveDraft.bind(this);
    }

    init() {
        const controller = this;
        if (this.initialized) return;
        this.initialized = true;
        controller.currentWorldNo = 'DEMO_TOWN';
        controller.currentDraft = null;
        controller.currentDraftRevision = 1;
        controller.isDirty = false;
        controller.currentSection = 'flowcharts';
        controller.currentFlowId = 'flow_guard_captain';
        controller.selectedNodeId = null;
        controller.zoom = 1.0;
        controller.pan = { x: 40, y: 40 };
        controller.isDraggingNode = false;
        controller.draggedNode = null;
        controller.dragStartPos = { x: 0, y: 0 };
        controller.isPanning = false;
        controller.panStartPos = { x: 0, y: 0 };
        controller.connectingFrom = null;
        controller.undoStack = [];
        controller.redoStack = [];
        controller.staffOptions = [];
        controller.isListView = false;
        controller.initialization = null;
        controller.eventsBound = false;
        controller.simState = null;
        controller.simActions = [];
        controller.simPending = false;
        controller.advWorldSelect = document.querySelector('#advWorldSelect');
        controller.advNewWorldBtn = document.querySelector('#advNewWorldBtn');
        controller.advStatusPill = document.querySelector('#advStatusPill');
        controller.advDraftRev = document.querySelector('#advDraftRev');
        controller.advDirtyTag = document.querySelector('#advDirtyTag');
        controller.advSaveDraftBtn = document.querySelector('#advSaveDraftBtn');
        controller.advValidateBtn = document.querySelector('#advValidateBtn');
        controller.advTestRunBtn = document.querySelector('#advTestRunBtn');
        controller.advPublishBtn = document.querySelector('#advPublishBtn');
        controller.advNavCol = document.querySelector('#advNavCol');
        controller.advFlowSubnavList = document.querySelector('#advFlowSubnavList');
        controller.advCanvasTitle = document.querySelector('#advCanvasTitle');
        controller.advCanvasViewport = document.querySelector('#advCanvasViewport');
        controller.advCanvasLayer = document.querySelector('#advCanvasLayer');
        controller.advConnectionsSvg = document.querySelector('#advConnectionsSvg');
        controller.advNodeListView = document.querySelector('#advNodeListView');
        controller.advNodeListTableBody = document.querySelector('#advNodeListTableBody');
        controller.advZoomIn = document.querySelector('#advZoomIn');
        controller.advZoomOut = document.querySelector('#advZoomOut');
        controller.advZoomReset = document.querySelector('#advZoomReset');
        controller.advToggleView = document.querySelector('#advToggleView');
        controller.advAddNodeSelect = document.querySelector('#advAddNodeSelect');
        controller.advUndoBtn = document.querySelector('#advUndoBtn');
        controller.advRedoBtn = document.querySelector('#advRedoBtn');
        controller.advInspectorCol = document.querySelector('#advInspectorCol');
        controller.advInspectorTitle = document.querySelector('#advInspectorTitle');
        controller.advInspectorBody = document.querySelector('#advInspectorBody');
        controller.advSimModal = document.querySelector('#advSimModal');
        controller.advSimCloseBtn = document.querySelector('#advSimCloseBtn');
        controller.advSimRunBtn = document.querySelector('#advSimRunBtn');
        controller.advSimTrace = document.querySelector('#advSimTrace');
        document.querySelector('#adminTabs')?.addEventListener('click', event => {
            const tab = event.target.closest('[data-panel]');
            if (tab && tab.dataset.panel === 'adventurePanel') {
                controller.initAdventureEditor();
            }
        });
    }

    setDirty(dirty = true) {
        const controller = this;
        controller.isDirty = dirty;
        if (controller.advDirtyTag) controller.advDirtyTag.hidden = !dirty;
    }

    pushUndo() {
        const controller = this;
        if (!controller.currentDraft) return;
        controller.undoStack.push(JSON.stringify(controller.currentDraft.content));
        if (controller.undoStack.length > 30) controller.undoStack.shift();
        controller.redoStack = [];
        controller.setDirty(true);
    }

    undo() {
        const controller = this;
        if (!controller.undoStack.length) return;
        controller.redoStack.push(JSON.stringify(controller.currentDraft.content));
        const prev = controller.undoStack.pop();
        controller.currentDraft.content = JSON.parse(prev);
        controller.renderAll();
    }

    redo() {
        const controller = this;
        if (!controller.redoStack.length) return;
        controller.undoStack.push(JSON.stringify(controller.currentDraft.content));
        const next = controller.redoStack.pop();
        controller.currentDraft.content = JSON.parse(next);
        controller.renderAll();
    }

    async adminRequest(path, payload) {
        const controller = this;
        const session = await apiData('/api/admin/session');
        if (!session?.authenticated) throw new Error('請先登入管理員。');
        return jsonRequest(path, payload, { csrf: session.csrf });
    }

    async initAdventureEditor() {
        const controller = this;
        if (controller.initialization) return controller.initialization;
        controller.initialization = (async () => {
            if (!controller.eventsBound) { controller.bindEditorEvents(); controller.eventsBound = true; }
            await controller.loadWorlds();
            await controller.loadStaffOptions();
            if (controller.advWorldSelect.options.length) await controller.loadDraft(controller.currentWorldNo);
        })().catch(error => { controller.initialization = null; alert(error.message); });
        return controller.initialization;
    }

    async loadWorlds() {
        const controller = this;
        try {
            const worlds = await apiData('/api/admin/adventure/worlds');
            if (controller.advWorldSelect && worlds && worlds.length) {
                view.replace(controller.advWorldSelect, view.list(worlds.map(w => view.create('adventure-editor-load-worlds', {
                    "value": (w.world_no),
                    "selected": Boolean(w.world_no === controller.currentWorldNo ? 'selected' : ''),
                    "w-world_name": w.world_name,
                    "w-world_no": w.world_no,
                })), ''));
                const activeW = worlds.find(w => w.world_no === controller.currentWorldNo) || worlds[0];
                controller.currentWorldNo = activeW.world_no;
                controller.advWorldSelect.value = controller.currentWorldNo;
                controller.updateWorldStatusBadge(activeW.is_open);
            }
        } catch (err) {
            console.error('載入世界列表失敗：', err);
        }
    }

    updateWorldStatusBadge(isOpen) {
        const controller = this;
        if (controller.advStatusPill) {
            controller.advStatusPill.textContent = isOpen ? '已開放遊玩' : '未開放草稿';
            controller.advStatusPill.className = 'tag';
        }
    }

    async loadStaffOptions() {
        const controller = this;
        try {
            controller.staffOptions = await apiData('/api/admin/adventure/staff-options') || [];
        } catch (err) {
            console.error('載入員工選項失敗：', err);
        }
    }

    async loadDraft(worldNo) {
        const controller = this;
        try {
            controller.currentDraft = await apiData(`/api/admin/adventure/draft?world_no=${encodeURIComponent(worldNo)}`);
            controller.currentDraftRevision = controller.currentDraft.revision;
            if (controller.advDraftRev) controller.advDraftRev.textContent = controller.currentDraftRevision;
            controller.setDirty(false);
            controller.undoStack = [];
            controller.redoStack = [];

            // 確保初始流程圖 ID 合法
            const flowKeys = Object.keys(controller.currentDraft.content?.flowcharts || {});
            if (!flowKeys.includes(controller.currentFlowId)) {
                controller.currentFlowId = flowKeys[0] || '';
            }

            controller.renderAll();
        } catch (err) {
            console.error('載入草稿失敗：', err);
        }
    }

    renderAll() {
        const controller = this;
        controller.renderSubnavFlows();
        if (controller.currentSection === 'flowcharts') {
            controller.renderFlowchartWorkspace();
        } else {
            controller.renderResourceWorkspace();
        }
    }

    renderSubnavFlows() {
        const controller = this;
        if (!controller.advFlowSubnavList || !controller.currentDraft) return;
        const flows = controller.currentDraft.content?.flowcharts || {};
        view.replace(controller.advFlowSubnavList, view.group(view.list(Object.entries(flows).map(([fid, f]) => view.create('adventure-editor-render-subnav-flows', {
            "class": "catalog-item " + (fid === controller.currentFlowId && controller.currentSection === 'flowcharts' ? 'active' : ''),
            "data-flow-id": (fid),
            "name-fid": f.name || fid,
        })), ''), view.create('adventure-editor-render-subnav-flows-2')));
    }

    renderFlowchartWorkspace() {
        const controller = this;
        const flows = controller.currentDraft?.content?.flowcharts || {};
        const flow = flows[controller.currentFlowId];

        if (!flow) {
            if (controller.advCanvasTitle) controller.advCanvasTitle.textContent = '無選取流程圖';
            if (controller.advNodeListView) controller.advNodeListView.hidden = true;
            controller.clearCanvas();
            return;
        }

        if (controller.advCanvasTitle) controller.advCanvasTitle.textContent = `流程圖：${flow.name || controller.currentFlowId}`;

        if (controller.isListView) {
            controller.renderNodeListView(flow);
        } else {
            controller.renderCanvasGraph(flow);
        }
        controller.renderNodeInspector();
    }

    clearCanvas() {
        const controller = this;
        controller.advCanvasLayer.querySelectorAll('.adv-node-item').forEach(n => n.remove());
        if (controller.advConnectionsSvg) view.replace(controller.advConnectionsSvg, '');
    }

    renderCanvasGraph(flow) {
        const controller = this;
        if (controller.advNodeListView) controller.advNodeListView.hidden = true;
        controller.advCanvasViewport.hidden = false;
        controller.clearCanvas();

        const nodes = flow.nodes || {};
        let defaultX = 60;
        let defaultY = 60;

        // 建立節點 DOM
        Object.entries(nodes).forEach(([nid, node], idx) => {
            if (node.x === undefined) node.x = defaultX + (idx % 4) * 260;
            if (node.y === undefined) node.y = defaultY + Math.floor(idx / 4) * 160;

            const el = document.createElement('div');
            el.className = `adv-node-item type-${node.type} ${nid === controller.selectedNodeId ? 'selected' : ''}`;
            el.dataset.nodeId = nid;
            el.style.left = `${node.x}px`;
            el.style.top = `${node.y}px`;

            const typeLabels = {
                start: '起點 (Start)',
                narrative: '敘事 (Narrative)',
                choice: '等待選擇 (Choice)',
                condition: '條件分支 (Condition)',
                check: '屬性檢定 (Check)',
                random: '隨機分支 (Random)',
                effect: '狀態效果 (Effect)',
                combat: '戰鬥 (Combat)',
                end: '結束 (End)',
            };

            let previewText = node.text || node.label || '';
            if (node.type === 'condition') {
                previewText = `條件: ${node.condition?.field || ''} ${node.condition?.op || ''} ${node.condition?.value || ''}`;
            } else if (node.type === 'check') {
                previewText = `檢定: ${node.stat} (基礎 ${node.base_chance}%)`;
            } else if (node.type === 'combat') {
                previewText = `敵人: ${node.enemy_id}`;
            } else if (node.type === 'choice') {
                previewText = `選項數: ${(node.choices || []).length}`;
            }

            view.replace(el, view.create('adventure-editor-render-canvas-graph-3', {
                "node-type": typeLabels[node.type] || node.type,
                "nid": nid,
                "previewtext": previewText || '(空內容)',
                "in-button": node.type !== 'start' ? view.create('adventure-editor-render-canvas-graph') : '',
                "out-button": node.type !== 'end' ? view.create('adventure-editor-render-canvas-graph-2') : '',
            }));

            controller.advCanvasLayer.appendChild(el);
        });

        controller.applyTransform();
        controller.drawConnections(flow);
    }

    drawConnections(flow) {
        const controller = this;
        if (!controller.advConnectionsSvg) return;
        view.replace(controller.advConnectionsSvg, view.create('adventure-editor-draw-connections'));

        const nodes = flow.nodes || {};

        const drawPath = (fromId, toId, className = 'adv-connection-path') => {
            const fromNode = nodes[fromId];
            const toNode = nodes[toId];
            if (!fromNode || !toNode) return;

            // 起點：右側出口；終點：左側入口
            const startX = (fromNode.x || 0) + 220;
            const startY = (fromNode.y || 0) + 40;
            const endX = (toNode.x || 0);
            const endY = (toNode.y || 0) + 40;

            const dx = Math.max(40, Math.abs(endX - startX) * 0.5);
            const d = `M ${startX} ${startY} C ${startX + dx} ${startY}, ${endX - dx} ${endY}, ${endX} ${endY}`;

            const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
            path.setAttribute('d', d);
            path.setAttribute('class', className);
            path.setAttribute('marker-end', 'url(#advArrow)');
            controller.advConnectionsSvg.appendChild(path);
        };

        Object.entries(nodes).forEach(([nid, node]) => {
            if (node.next_node_id) {
                drawPath(nid, node.next_node_id);
            }
            if (node.next_node_true) {
                drawPath(nid, node.next_node_true, 'adv-connection-path branch-true');
            }
            if (node.next_node_false) {
                drawPath(nid, node.next_node_false, 'adv-connection-path branch-false');
            }
            if (node.success_node_id) {
                drawPath(nid, node.success_node_id, 'adv-connection-path branch-true');
            }
            if (node.fail_node_id) {
                drawPath(nid, node.fail_node_id, 'adv-connection-path branch-false');
            }
            if (node.win_node_id) {
                drawPath(nid, node.win_node_id, 'adv-connection-path branch-true');
            }
            if (node.lose_node_id) {
                drawPath(nid, node.lose_node_id, 'adv-connection-path branch-false');
            }
            if (node.escape_node_id) {
                drawPath(nid, node.escape_node_id);
            }
            if (node.choices) {
                node.choices.forEach(c => {
                    if (c.next_node_id) drawPath(nid, c.next_node_id);
                });
            }
            if (node.branches) {
                node.branches.forEach(b => {
                    if (b.next_node_id) drawPath(nid, b.next_node_id);
                });
            }
        });
    }

    applyTransform() {
        const controller = this;
        if (controller.advCanvasLayer) {
            controller.advCanvasLayer.style.transform = `translate(${controller.pan.x}px, ${controller.pan.y}px) scale(${controller.zoom})`;
        }
    }

    renderNodeListView(flow) {
        const controller = this;
        if (!controller.advNodeListView || !controller.advNodeListTableBody) return;
        controller.advNodeListView.hidden = false;
        controller.advCanvasViewport.hidden = true;
        const nodes = flow.nodes || {};

        const nodeOptions = view.list(Object.keys(nodes).map(k => view.create('adventure-editor-render-node-list-view-4', { "value": (k), "k": k })), '');

        view.replace(controller.advNodeListTableBody, view.list(Object.entries(nodes).map(([nid, node]) => view.create('adventure-editor-render-node-list-view-3', {
            "data-node-id": (nid),
            "data-select-node": (nid),
            "nid": nid,
            "node-type": node.type,
            "node-enemy_id": node.text || node.label || node.stat || node.enemy_id || '-',
            "join-select": node.type !== 'end' ? view.create('adventure-editor-render-node-list-view-2', {
                "data-node-id": (nid),
                "option-join": view.list(Object.keys(nodes).map(k => view.create('adventure-editor-render-node-list-view', { "value": (k), "selected": Boolean(k === node.next_node_id ? 'selected' : ''), "k": k })), ''),
            }) : '章節結束',
        })), ''));
    }

    renderNodeInspector() {
        const controller = this;
        const flow = controller.currentDraft?.content?.flowcharts?.[controller.currentFlowId];
        const node = flow?.nodes?.[controller.selectedNodeId];
        if (!node) { controller.advInspectorBody.textContent = '請選取節點。'; return; }
        controller.advInspectorTitle.textContent = `節點：${controller.selectedNodeId}`;
        renderFields(controller.advInspectorBody, node, controller.pushUndo, () => controller.drawConnections(flow), { nodeIds: Object.keys(flow.nodes), lockType: true });
        const remove = document.createElement('button');
        remove.type = 'button'; remove.textContent = '刪除節點'; remove.className = 'btn second';
        remove.onclick = () => {
            if (!confirm(`刪除節點 ${controller.selectedNodeId}？引用此節點的連線也需調整。`)) return;
            controller.pushUndo(); delete flow.nodes[controller.selectedNodeId]; controller.selectedNodeId = null; controller.renderAll();
        };
        controller.advInspectorBody.append(remove);
    }

    renderResourceWorkspace() {
        const controller = this;
        if (!controller.advCanvasViewport || !controller.advInspectorBody) return;
        if (controller.advCanvasTitle) controller.advCanvasTitle.textContent = `資源編輯：${controller.currentSection}`;
        if (controller.advNodeListView) controller.advNodeListView.hidden = true;
        controller.clearCanvas();

        controller.advCanvasViewport.hidden = true;
        const content = controller.currentDraft?.content || {};

        if (controller.currentSection === 'world_settings') {
            controller.advInspectorTitle.textContent = '世界設定';
            const world = {};
            for (const key of ['world_name', 'description', 'start_location_id', 'safe_location_id', 'traits', 'initial_inventory']) {
                world[key] = content[key] ?? (['traits', 'initial_inventory'].includes(key) ? [] : '');
            }
            renderFields(controller.advInspectorBody, world, controller.pushUndo, () => Object.assign(content, world));
        } else if (controller.currentSection === 'staff_mapping') {
            controller.advInspectorTitle.textContent = '員工角色映射管理';
            const npcs = content.npcs || {};
            view.replace(controller.advInspectorBody, view.create('adventure-editor-render-resource-workspace-3', {
                "div-join": view.list(Object.entries(npcs).map(([nid, npc]) => view.create('adventure-editor-render-resource-workspace-2', {
                    "data-npc-id": (nid),
                    "data-npc-id-2": (nid),
                    "value": (npc.fallback_character?.name || ''),
                    "slot_name-nid": npc.slot_name || nid,
                    "option-join": view.list(controller.staffOptions.map(s => view.create('adventure-editor-render-resource-workspace', {
                        "value": (s.employee_id),
                        "selected": Boolean(s.employee_id === npc.mapped_employee_id ? 'selected' : ''),
                        "s-display_name": s.display_name,
                        "s-employee_id": s.employee_id,
                        "s-department": s.department,
                        "s-position": s.position,
                    })), ''),
                })), ''),
            }));
            document.querySelectorAll('.adv-staff-map-select').forEach(sel => {
                sel.onchange = () => {
                    controller.pushUndo();
                    const nid = sel.dataset.npcId;
                    const chosen = controller.staffOptions.find(s => s.employee_id === sel.value);
                    npcs[nid].mapped_employee_id = sel.value;
                    npcs[nid].mapped_employee_snapshot = chosen ? {
                        employee_id: chosen.employee_id,
                        display_name: chosen.display_name,
                        department: chosen.department,
                        position: chosen.position,
                        photo_file: chosen.photo_file,
                    } : null;
                };
            });
            document.querySelectorAll('.adv-fallback-name').forEach(inp => {
                inp.onchange = () => {
                    controller.pushUndo();
                    const nid = inp.dataset.npcId;
                    npcs[nid].fallback_character = npcs[nid].fallback_character || {};
                    npcs[nid].fallback_character.name = inp.value;
                };
            });
        } else {
            controller.advInspectorTitle.textContent = `資源管理：${controller.currentSection}`;
            content[controller.currentSection] ??= {};
            renderFields(controller.advInspectorBody, content[controller.currentSection], controller.pushUndo, () => { }, {});
        }
    }

    bindEditorEvents() {
        const controller = this;
        window.addEventListener('beforeunload', event => { if (controller.isDirty) { event.preventDefault(); event.returnValue = ''; } });
        controller.advWorldSelect?.addEventListener('change', async () => {
            if (controller.isDirty && !confirm('放棄尚未儲存的草稿？')) { controller.advWorldSelect.value = controller.currentWorldNo; return; }
            controller.currentWorldNo = controller.advWorldSelect.value;
            await controller.loadDraft(controller.currentWorldNo);
        });
        controller.advNewWorldBtn?.addEventListener('click', async () => {
            const worldNo = prompt('新世界編號（1～50 字）');
            if (!worldNo?.trim()) return;
            const worldName = prompt('新世界名稱');
            if (!worldName?.trim()) return;
            try {
                await controller.adminRequest('/api/admin/adventure/worlds/save', { world_no: worldNo.trim(), world_name: worldName.trim(), description: '', is_open: false });
                controller.currentWorldNo = worldNo.trim(); await controller.loadWorlds(); await controller.loadDraft(controller.currentWorldNo);
            } catch (error) { alert(error.message); }
        });
        // 導覽切換
        controller.advNavCol?.addEventListener('click', event => {
            const item = event.target.closest('[data-nav]');
            if (item) {
                controller.advNavCol.querySelectorAll('[data-nav]').forEach(b => b.classList.remove('active'));
                item.classList.add('active');
                controller.currentSection = item.dataset.nav;
                controller.renderAll();
                return;
            }

            const subitem = event.target.closest('[data-flow-id]');
            if (subitem) {
                controller.advNavCol.querySelectorAll('[data-nav]').forEach(b => b.classList.remove('active'));
                document.querySelector('[data-nav="flowcharts"]')?.classList.add('active');
                controller.currentSection = 'flowcharts';
                controller.currentFlowId = subitem.dataset.flowId;
                controller.selectedNodeId = null;
                controller.renderAll();
                return;
            }

            if (event.target.closest('#advCreateFlowBtn')) {
                const fid = prompt('請輸入新流程圖英文識別碼 (例如: flow_inn_gossip)：');
                if (fid && fid.trim()) {
                    const flowKey = fid.trim();
                    controller.pushUndo();
                    controller.currentDraft.content.flowcharts[flowKey] = {
                        id: flowKey,
                        name: flowKey,
                        nodes: {
                            start: { type: 'start', next_node_id: 'node_1', x: 60, y: 60 },
                            node_1: { type: 'narrative', text: '全新劇情事件起點。', next_node_id: 'end', x: 260, y: 60 },
                            end: { type: 'end', end_type: 'return_to_exploration', x: 480, y: 60 },
                        },
                    };
                    controller.currentFlowId = flowKey;
                    controller.renderAll();
                }
            }
        });


        function connectPort(event) {
            const port = event.target.closest('[data-port]');
            if (!port) return;
            const nid = port.closest('[data-node-id]')?.dataset.nodeId;
            const flow = controller.currentDraft?.content?.flowcharts?.[controller.currentFlowId];
            if (!flow || !nid) return;
            if (port.dataset.port === 'out') {
                const node = flow.nodes[nid];
                let fields = ['next_node_id'];
                if (node.type === 'condition') fields = ['next_node_true', 'next_node_false'];
                if (node.type === 'check') fields = ['success_node_id', 'fail_node_id'];
                if (node.type === 'combat') fields = ['win_node_id', 'lose_node_id', 'escape_node_id'];
                if (node.type === 'choice' || node.type === 'random') {
                    const key = node.type === 'choice' ? 'choices' : 'branches';
                    fields = (node[key] || []).map((_, i) => `${key}.${i}.next_node_id`);
                }
                if (!fields.length) { alert('請先在節點表單新增選項或分支。'); return; }
                const choice = fields.length === 1 ? fields[0] : prompt('輸入要連線的出口：\n' + fields.join('\n'), fields[0]);
                if (fields.includes(choice)) controller.connectingFrom = { nid, field: choice };
            } else if (controller.connectingFrom) {
                controller.pushUndo();
                let target = flow.nodes[controller.connectingFrom.nid];
                const path = controller.connectingFrom.field.split('.');
                for (const part of path.slice(0, -1)) target = target[part];
                target[path[path.length - 1]] = nid;
                controller.connectingFrom = null; controller.drawConnections(flow); controller.renderNodeInspector();
            }
            event.stopPropagation();
        }
        controller.advCanvasViewport?.addEventListener('click', event => { if (event.detail === 0) connectPort(event); });
        controller.advCanvasViewport?.addEventListener('pointerdown', event => {
            if (event.target.closest('[data-port="out"]')) { connectPort(event); event.preventDefault(); }
        });
        controller.advCanvasViewport?.addEventListener('pointerup', event => {
            if (event.target.closest('[data-port="in"]')) connectPort(event);
        });

        // 畫布滑鼠互動：拖曳節點、平移與滾輪縮放
        controller.advCanvasViewport?.addEventListener('pointerdown', event => {
            if (event.target.closest('[data-port]')) return;
            const nodeEl = event.target.closest('.adv-node-item');
            if (nodeEl) {
                controller.pushUndo();
                controller.isDraggingNode = true;
                controller.draggedNode = nodeEl;
                controller.selectedNodeId = nodeEl.dataset.nodeId;
                document.querySelectorAll('.adv-node-item').forEach(n => n.classList.remove('selected'));
                nodeEl.classList.add('selected');
                controller.renderNodeInspector();

                controller.dragStartPos = {
                    x: event.clientX,
                    y: event.clientY,
                    origLeft: parseFloat(nodeEl.style.left) || 0,
                    origTop: parseFloat(nodeEl.style.top) || 0,
                };
                event.stopPropagation();
                return;
            }

            // 點擊空白處平移畫布
            controller.isPanning = true;
            controller.advCanvasViewport.classList.add('panning');
            controller.panStartPos = {
                x: event.clientX - controller.pan.x,
                y: event.clientY - controller.pan.y,
            };
        });

        window.addEventListener('pointermove', event => {
            if (controller.isDraggingNode && controller.draggedNode) {
                const dx = (event.clientX - controller.dragStartPos.x) / controller.zoom;
                const dy = (event.clientY - controller.dragStartPos.y) / controller.zoom;
                const newX = Math.round(controller.dragStartPos.origLeft + dx);
                const newY = Math.round(controller.dragStartPos.origTop + dy);

                controller.draggedNode.style.left = `${newX}px`;
                controller.draggedNode.style.top = `${newY}px`;

                const flow = controller.currentDraft?.content?.flowcharts?.[controller.currentFlowId];
                if (flow && flow.nodes[controller.draggedNode.dataset.nodeId]) {
                    flow.nodes[controller.draggedNode.dataset.nodeId].x = newX;
                    flow.nodes[controller.draggedNode.dataset.nodeId].y = newY;
                    controller.drawConnections(flow);
                }
                return;
            }

            if (controller.isPanning) {
                controller.pan.x = event.clientX - controller.panStartPos.x;
                controller.pan.y = event.clientY - controller.panStartPos.y;
                controller.applyTransform();
            }
        });

        window.addEventListener('pointerup', () => {
            if (controller.isDraggingNode) {
                controller.isDraggingNode = false;
                controller.draggedNode = null;
            }
            if (controller.isPanning) {
                controller.isPanning = false;
                controller.advCanvasViewport?.classList.remove('panning');
            }
        });

        // 縮放控制
        controller.advZoomIn?.addEventListener('click', () => { controller.zoom = Math.min(1.5, controller.zoom + 0.1); controller.applyTransform(); });
        controller.advZoomOut?.addEventListener('click', () => { controller.zoom = Math.max(0.5, controller.zoom - 0.1); controller.applyTransform(); });
        controller.advZoomReset?.addEventListener('click', () => { controller.zoom = 1.0; controller.pan = { x: 40, y: 40 }; controller.applyTransform(); });

        // 切換圖形 vs 清單檢視
        controller.advToggleView?.addEventListener('click', () => {
            controller.isListView = !controller.isListView;
            controller.advToggleView.textContent = controller.isListView ? '圖形畫布' : '節點清單';
            controller.renderFlowchartWorkspace();
        });

        // 新增節點
        controller.advAddNodeSelect?.addEventListener('change', () => {
            const type = controller.advAddNodeSelect.value;
            if (!type) return;
            controller.advAddNodeSelect.value = '';

            const flow = controller.currentDraft?.content?.flowcharts?.[controller.currentFlowId];
            if (!flow) return;

            const newId = `node_${Date.now().toString(36).substring(4)}`;
            controller.pushUndo();
            flow.nodes[newId] = { ...clone(nodeTemplates[type]), x: Math.round((-controller.pan.x + 300) / controller.zoom), y: Math.round((-controller.pan.y + 200) / controller.zoom) };

            controller.selectedNodeId = newId;
            controller.renderFlowchartWorkspace();
        });

        // 復原 / 重做
        controller.advUndoBtn?.addEventListener('click', controller.undo);
        controller.advRedoBtn?.addEventListener('click', controller.redo);

        // 快捷鍵 (Ctrl+Z, Ctrl+Y, Ctrl+S)
        window.addEventListener('keydown', event => {
            if (!document.querySelector('#adventurePanel.active') || event.target.closest('input, textarea, select, [contenteditable]')) return;
            if (event.ctrlKey && event.key === 'z') { event.preventDefault(); controller.undo(); }
            if (event.ctrlKey && event.key === 'y') { event.preventDefault(); controller.redo(); }
            if (event.ctrlKey && event.key === 's') { event.preventDefault(); controller.saveDraft(); }
        });

        // 儲存草稿
        controller.advSaveDraftBtn?.addEventListener('click', controller.saveDraft);

        // 靜態驗證
        controller.advValidateBtn?.addEventListener('click', async () => {
            try {
                const res = await controller.adminRequest('/api/admin/adventure/validate', { content: controller.currentDraft.content });
                if (res.valid) {
                    alert('✓ 劇本結構驗證通過！無懸空連線與缺少出口錯誤。');
                } else {
                    alert('✗ 劇本驗證失敗，發現以下錯誤：\r\n- ' + res.errors.join('\r\n- '));
                }
            } catch (err) {
                alert('驗證請求失敗：' + err.message);
            }
        });

        // 正式發布
        controller.advPublishBtn?.addEventListener('click', async () => {
            if (!confirm(`確定要將世界【${controller.currentWorldNo}】的目前草稿發布為正式版本嗎？\r\n發布後將建立不可變版本快照並對員工開放遊玩。`)) return;
            try {
                if (controller.isDirty && !(await controller.saveDraft())) return;
                const res = await controller.adminRequest('/api/admin/adventure/publish', {
                    world_no: controller.currentWorldNo,
                    expected_revision: controller.currentDraftRevision,
                });
                alert(`★ 成功發布版本：【${res.version_display_no || "—"}】！世界已正式開放遊玩。`);
                await controller.loadWorlds();
                await controller.loadDraft(controller.currentWorldNo);
            } catch (err) {
                alert('發布失敗：' + err.message);
            }
        });

        // 每次開啟可明確重設；單步之間保留獨立狀態。
        async function stepSimulation(reset = false) {
            if (controller.simPending) return;
            controller.simPending = true;
            controller.advSimRunBtn.disabled = true;
            try {
                const actionIndex = Number(document.querySelector('#advSimActionType').value);
                const res = await controller.adminRequest('/api/admin/adventure/test-run', {
                    content: controller.currentDraft.content, initial_state: reset ? null : controller.simState,
                    action: reset ? {} : controller.simActions[actionIndex] || {},
                    rng_seed: Number(document.querySelector('#advSimSeed').value) || 42,
                });
                controller.simState = res.new_state; controller.simActions = res.available_actions;
                document.querySelector('#advSimActionType').replaceChildren(...controller.simActions.map((a, i) => {
                    const option = document.createElement('option'); option.value = i; option.textContent = a.label; return option;
                }));
                controller.advSimTrace.textContent = res.logs.map(l => l.text).join('\n') + '\n' + JSON.stringify(res.diff, null, 2);
            } catch (error) { controller.advSimTrace.textContent = error.message; }
            finally { controller.simPending = false; controller.advSimRunBtn.disabled = false; }
        }
        controller.advTestRunBtn?.addEventListener('click', async () => { controller.advSimModal.showModal(); await stepSimulation(true); });
        controller.advSimCloseBtn?.addEventListener('click', () => { controller.advSimModal.close(); });
        controller.advSimRunBtn?.addEventListener('click', () => stepSimulation());
        const resetSimulation = document.createElement('button'); resetSimulation.type = 'button';
        resetSimulation.textContent = '重設試跑'; resetSimulation.className = 'btn second';
        resetSimulation.onclick = () => stepSimulation(true); controller.advSimRunBtn?.after(resetSimulation);

        // 清單檢視中的下一出口快速下拉選單
        controller.advNodeListTableBody?.addEventListener('change', event => {
            const sel = event.target.closest('.adv-inline-next');
            if (!sel) return;
            const nid = sel.dataset.nodeId;
            const flow = controller.currentDraft?.content?.flowcharts?.[controller.currentFlowId];
            if (flow && flow.nodes[nid]) {
                controller.pushUndo();
                flow.nodes[nid].next_node_id = sel.value;
            }
        });
        controller.advNodeListTableBody?.addEventListener('click', event => {
            const btn = event.target.closest('[data-select-node]');
            if (!btn) return;
            controller.selectedNodeId = btn.dataset.selectNode;
            controller.renderNodeInspector();
        });
    }

    async saveDraft() {
        const controller = this;
        try {
            const res = await controller.adminRequest('/api/admin/adventure/draft/save', {
                world_no: controller.currentWorldNo,
                expected_revision: controller.currentDraftRevision,
                content: controller.currentDraft.content,
            });
            controller.currentDraftRevision = res.revision;
            if (controller.advDraftRev) controller.advDraftRev.textContent = controller.currentDraftRevision;
            controller.setDirty(false);
            alert('草稿已成功儲存！修訂號：' + controller.currentDraftRevision);
            return true;
        } catch (err) {
            alert('儲存草稿失敗：' + err.message);
        }
    }
}

export const AdventureEditor = new AdventureEditorController();
