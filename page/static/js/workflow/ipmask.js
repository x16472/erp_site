const numberFormat = new Intl.NumberFormat('zh-TW');
const splitLimit = 1024;
const defaultExample = { ip: '203.204.103.97', prefix: 24 };
const examples = [
    { ip: '26.2.21.198', prefix: 8, note: 'Class A 範例' },
    { ip: '140.137.41.227', prefix: 16, note: 'Class B 範例' },
    { ...defaultExample, note: 'Class C 範例' },
    { ip: '192.168.10.77', prefix: 26, note: '私有位址｜每網段 62 台主機' },
    { ip: '172.16.45.9', prefix: 20, note: '私有位址｜位於 172.16.0.0/12 內' },
    { ip: '10.10.10.10', prefix: 30, note: '點對點連線｜2 台主機' },
    { ip: '127.0.0.1', prefix: 8, note: '本機迴路 loopback' },
];
const classTable = [
    { cls: 'A', bits: '0', first: '1 – 126', range: '1.0.0.0 – 126.0.0.0', mask: '255.0.0.0 (/8)' },
    { cls: 'B', bits: '10', first: '128 – 191', range: '128.1.0.0 – 191.255.0.0', mask: '255.255.0.0 (/16)' },
    { cls: 'C', bits: '110', first: '192 – 223', range: '192.0.1.0 – 223.255.255.0', mask: '255.255.255.0 (/24)' },
    { cls: 'D', bits: '1110', first: '224 – 239', range: '224.0.0.0 – 239.255.255.255', mask: '無 (群播 multicast)' },
    { cls: 'E', bits: '1111', first: '240 – 255', range: '240.0.0.0 – 255.255.255.254', mask: '無 (保留)' },
];
const specialNetworks = [
    [0x00000000, 8, '保留位址：此網路 (0.0.0.0/8)', 'warn'],
    [0x0A000000, 8, '私有位址 (10.0.0.0/8)', 'ok'],
    [0x64400000, 10, '共享位址空間 (100.64.0.0/10)', 'warn'],
    [0x7F000000, 8, '迴路位址 loopback (127.0.0.0/8)', 'warn'],
    [0xA9FE0000, 16, '連結本機位址 (169.254.0.0/16)', 'warn'],
    [0xAC100000, 12, '私有位址 (172.16.0.0/12)', 'ok'],
    [0xC0000200, 24, '文件範例位址 (192.0.2.0/24)', 'warn'],
    [0xC0A80000, 16, '私有位址 (192.168.0.0/16)', 'ok'],
    [0xC6336400, 24, '文件範例位址 (198.51.100.0/24)', 'warn'],
    [0xCB007100, 24, '文件範例位址 (203.0.113.0/24)', 'warn'],
    [0xE0000000, 4, '群播位址 multicast (Class D)', 'warn'],
    [0xF0000000, 4, '保留位址 (Class E)', 'warn'],
];

// 運算與輸入驗證不依賴 DOM，供計算結果與子網路規劃共用。
export const IPv4 = {
    toString(value) {
        return [24, 16, 8, 0].map(shift => (value >>> shift) & 255).join('.');
    },

    parse(text) {
        const raw = String(text).trim();
        if (!raw) return { error: '請輸入 IP 位址。' };
        const parts = raw.split('.');
        if (parts.length !== 4) return { error: 'IP 位址須為 4 段數字並以點分隔，例如 203.204.103.97。' };
        let value = 0;
        for (const [index, part] of parts.entries()) {
            if (!/^\d{1,3}$/.test(part)) return { error: `第 ${index + 1} 段「${part}」不是 0 到 255 的整數。` };
            if (part.length > 1 && part.startsWith('0')) return { error: `第 ${index + 1} 段不可有前導 0。` };
            const octet = Number(part);
            if (octet > 255) return { error: `第 ${index + 1} 段 ${octet} 超過 255。` };
            value = value * 256 + octet;
        }
        return { value };
    },

    prefixToMask(prefix) {
        // JavaScript 位移量以 32 取餘數，/0 必須另外處理。
        return prefix === 0 ? 0 : (0xFFFFFFFF << (32 - prefix)) >>> 0;
    },

    parseMask(text) {
        const raw = String(text).trim();
        if (!raw) return { error: '請輸入子網路遮罩。' };
        if (/^\/?\d{1,2}$/.test(raw)) {
            const prefix = Number(raw.replace('/', ''));
            return prefix > 32
                ? { error: '簡寫位元數須為 0 到 32。' }
                : { prefix, fromCidr: true };
        }
        const result = this.parse(raw);
        if (result.error) return { error: `遮罩格式錯誤：${result.error}` };
        const inverse = (~result.value) >>> 0;
        if ((inverse & (inverse + 1)) !== 0) {
            return { error: '遮罩須為連續的 1 接著連續的 0，例如 255.255.255.0。' };
        }
        const prefix = result.value.toString(2).replace(/0/g, '').length;
        return { prefix };
    },

    calculate(ip, prefix) {
        const mask = this.prefixToMask(prefix);
        const wildcard = (~mask) >>> 0;
        const network = (ip & mask) >>> 0;
        const broadcast = (network | wildcard) >>> 0;
        const hostBits = 32 - prefix;
        const total = 2 ** hostBits;
        // /31 的兩端皆可使用；/32 代表單一主機，不扣除網路與廣播位址。
        const usable = prefix >= 31 ? total : total - 2;
        const first = prefix >= 31 ? network : network + 1;
        const last = prefix >= 31 ? broadcast : broadcast - 1;
        return { ip, prefix, mask, wildcard, network, broadcast, hostBits, total, usable, first, last };
    },

    classify(ip) {
        const first = ip >>> 24;
        if (first < 128) return { cls: 'A', bits: '0', defaultPrefix: 8 };
        if (first < 192) return { cls: 'B', bits: '10', defaultPrefix: 16 };
        if (first < 224) return { cls: 'C', bits: '110', defaultPrefix: 24 };
        if (first < 240) return { cls: 'D', bits: '1110', defaultPrefix: null };
        return { cls: 'E', bits: '1111', defaultPrefix: null };
    },

    addressType(ip) {
        if (ip === 0xFFFFFFFF) return { label: '受限廣播位址 (255.255.255.255)', tone: 'warn' };
        for (const [base, prefix, label, tone] of specialNetworks) {
            if (((ip ^ base) >>> (32 - prefix)) === 0) return { label, tone };
        }
        return { label: '公有位址 (Public)', tone: 'primary' };
    },

    role(result) {
        if (result.prefix === 32) return '單一主機位址 (/32)';
        if (result.prefix === 31) return '點對點連線，兩端位址皆可使用 (/31)';
        if (result.ip === result.network) return '網路位址 (主機位元全為 0)，不可指派給主機';
        if (result.ip === result.broadcast) return '廣播位址 (主機位元全為 1)，不可指派給主機';
        return '可指派給主機的位址';
    },

    subnettingStatus(prefix, classification) {
        const { cls, defaultPrefix } = classification;
        if (defaultPrefix === null) return `不適用 (Class ${cls} 沒有預設網路遮罩)`;
        if (prefix === defaultPrefix) return '與分級預設遮罩相同';
        if (prefix > defaultPrefix) {
            const borrowed = prefix - defaultPrefix;
            return `子網路切割 (Subnetting)：向主機位元多借 ${borrowed} 位元，可切成 ${numberFormat.format(2 ** borrowed)} 個子網路`;
        }
        const merged = defaultPrefix - prefix;
        return `超網路 (Supernetting / CIDR)：比預設遮罩少 ${merged} 位元，相當於合併 ${numberFormat.format(2 ** merged)} 個 Class ${cls} 網路`;
    },

    planSplit(prefix, mode, value) {
        if (prefix > 30) return { error: `/${prefix} 網路已無法再切割。` };
        if (!Number.isSafeInteger(value) || value < 1) return { error: '請輸入 1 以上的整數。' };
        let newPrefix;
        if (mode === 'count') {
            let borrowed = 0;
            while (2 ** borrowed < value) borrowed++;
            newPrefix = prefix + borrowed;
            if (newPrefix > 30) {
                return { error: `最多只能切成 ${numberFormat.format(2 ** (30 - prefix))} 個子網路 (切割後遮罩不可超過 /30)。需要 ${numberFormat.format(value)} 個子網路須借 ${borrowed} 位元，超過可借的 ${30 - prefix} 位元。` };
            }
        } else {
            let hostBits = 2;
            while (2 ** hostBits - 2 < value) hostBits++;
            newPrefix = 32 - hostBits;
            if (newPrefix < prefix) {
                return { error: `/${prefix} 網路最多只有 ${numberFormat.format(2 ** (32 - prefix) - 2)} 台可用主機，無法滿足每個子網路 ${numberFormat.format(value)} 台。` };
            }
        }
        const borrowed = newPrefix - prefix;
        const size = 2 ** (32 - newPrefix);
        return { newPrefix, borrowed, count: 2 ** borrowed, size, usable: size - 2 };
    },

    buildSubnets(network, plan, limit = splitLimit) {
        return Array.from({ length: Math.min(plan.count, limit) }, (_, index) => {
            const subnet = network + index * plan.size;
            const broadcast = subnet + plan.size - 1;
            return { index, network: subnet, first: subnet + 1, last: broadcast - 1, broadcast, usable: plan.usable };
        });
    },
};

const createElement = (tag, className = '', text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
};

const renderDefinitions = (list, items) => {
    list.replaceChildren(...items.flatMap(([label, value]) => [
        createElement('dt', '', label), createElement('dd', '', value),
    ]));
};

const binaryNode = (value, prefix) => {
    const code = createElement('code');
    for (let octet = 0; octet < 4; octet++) {
        const bits = ((value >>> (24 - 8 * octet)) & 255).toString(2).padStart(8, '0');
        const netBits = Math.max(0, Math.min(8, prefix - 8 * octet));
        if (netBits) code.append(createElement('strong', '', bits.slice(0, netBits)));
        if (netBits < 8) code.append(createElement('span', '', bits.slice(netBits)));
        if (octet < 3) code.append('.');
    }
    return code;
};

export const IpMask = {
    initialized: false,

    init() {
        if (this.initialized) return;
        this.root = document.getElementById('pl5');
        if (!this.root) return;
        this.prepareLayout();
        this.state = { prefix: 24, maskError: '', calculation: null, split: null, visibleRows: [] };
        this.buildClassTable();
        this.buildReferenceTable();
        this.updateSplitLabels();
        this.bindEvents();
        this.syncFromCidr();
        this.recalculate();
        this.initialized = true;
    },

    get(id) {
        return this.root.querySelector(`#${id}`);
    },

    // 沿用原有欄位與共用 CSS，避免讓分頁用的 .panel 隱藏內部明細。
    prepareLayout() {
        const canvas = this.get('ip_canvas');
        const header = canvas.firstElementChild;
        const dashboard = canvas.querySelector('.dashboard-grid');
        header.className = 'card-head';
        header.children[1].textContent = '依 TCP/IP 分級網路定址 (Class A 至 E) 與網路遮罩原理運算';
        header.after(dashboard);
        dashboard.className = 'metric-grid';
        dashboard.setAttribute('aria-label', '網段摘要');
        [...dashboard.children].forEach(card => {
            card.className = 'metric-card';
            const label = card.firstElementChild;
            label.replaceWith(createElement('span', '', label.textContent));
            const value = card.lastElementChild;
            const paragraph = createElement('p', '', value.textContent);
            paragraph.id = value.id;
            value.replaceWith(paragraph);
        });

        const layout = canvas.querySelector('.main-layout');
        layout.className = 'portal-grid workspace-layout';
        const [left, right] = layout.children;
        left.className = 'portal-card narrow';
        right.className = 'portal-card';
        const heading = (node, text = node.textContent) => {
            node.replaceWith(createElement('h2', '', text));
        };
        heading(left.firstElementChild.firstElementChild);
        heading(left.lastElementChild.firstElementChild);
        const form = this.get('calcForm');
        form.className = 'field';
        [...form.children].forEach(group => { group.className = 'field'; });
        this.get('ipInput').parentElement.className = 'field';
        this.get('maskInput').parentElement.className = 'field';
        this.get('cidrInput').parentElement.parentElement.className = 'field';
        this.get('cidrInput').previousElementSibling.remove();
        this.root.querySelector('label[for="cidrInput"]').textContent = '簡寫 / CIDR';
        ['ipInput', 'maskInput', 'cidrInput'].forEach(id => {
            this.get(id).setAttribute('aria-describedby', 'formError');
            this.get(id).required = true;
        });
        this.get('formError').className = 'error-note';
        // form.lastElementChild.className = 'card-actions';
        form.querySelector('[type="submit"]').className = 'btn';
        ['f2Button', 'resetButton', 'copyButton', 'clearLogsButton'].forEach(id => {
            this.get(id).className = 'btn second';
        });
        this.get('f2Button').setAttribute('aria-haspopup', 'dialog');
        left.querySelector('[role="radiogroup"]').className = 'check-grid';
        this.get('splitValue').parentElement.className = 'field';
        this.get('splitValue').setAttribute('aria-describedby', 'splitHint splitError');

        const [result, split, classification, reference, logs] = right.children;
        split.className = '';
        split.hidden = false;
        [result, split, reference, logs].forEach(section => {
            section.firstElementChild.className = 'card-head';
            heading(section.firstElementChild.firstElementChild);
        });
        heading(classification.firstElementChild, 'IPv4 分級網路對照');
        const progress = createElement('progress', 'progress');
        progress.id = 'bitbar';
        progress.max = 32;
        progress.value = 0;
        progress.setAttribute('aria-hidden', 'true');
        this.get('bitbar').replaceWith(progress);
        progress.nextElementSibling.append('。二進位以粗體標示網路位元，一般字體標示主機位元。');
        ['resultTable', 'splitTable', 'classTable', 'refTable'].forEach(id => {
            const table = this.get(id);
            table.className = id === 'resultTable' ? 'data-table' : 'data-table staff-directory-table';
            table.parentElement.className = 'table-scroll';
        });
        this.get('splitSearch').parentElement.className = 'card-head';
        this.get('splitError').className = 'error-note';
        this.get('splitEmpty').className = 'empty';
        // reference.lastElementChild.textContent = '選取列為目前使用的遮罩。一般網段扣除網路與廣播位址；/31 可用於點對點連線，/32 代表單一主機。';
        const log = createElement('pre', '', '[SYSTEM] 計算器已就緒。已載入預設範例：203.204.103.97 / 24。');
        log.id = 'logBox';
        log.setAttribute('role', 'log');
        log.setAttribute('aria-live', 'polite');
        log.tabIndex = 0;
        const logScroll = createElement('div', 'table-scroll');
        this.get('logBox').replaceWith(logScroll);
        logScroll.append(log);
        this.get('clearLogsButton').type = 'button';
        // canvas.lastElementChild.textContent = 'IP 網段、遮罩計算器';

        const oldModal = this.get('f2Modal');
        const dialog = createElement('dialog', 'portal-card');
        dialog.id = 'f2Modal';
        dialog.setAttribute('aria-labelledby', 'f2ModalTitle');
        const dialogHeader = createElement('div', 'card-head');
        const title = createElement('h2', '', 'F2 開窗查詢 - 範例位址');
        title.id = 'f2ModalTitle';
        const close = this.get('closeModalButton');
        close.className = 'btn second';
        dialogHeader.append(title, close);
        const searchField = createElement('div', 'field');
        const label = createElement('label', '', '搜尋範例位址');
        label.htmlFor = 'f2Search';
        const search = this.get('f2Search');
        search.className = '';
        const list = this.get('modalList');
        list.className = 'field';
        searchField.append(label, search, list);
        dialog.append(dialogHeader, searchField);
        oldModal.replaceWith(dialog);
    },

    // 輸入同步與事件集中於控制器，維持工作面板的延遲載入與單次初始化。
    bindEvents() {
        this.get('ipInput').addEventListener('input', () => {
            const input = this.get('ipInput');
            const cidr = input.value.trim().match(/^(.+?)\s*\/\s*(\d+)$/);
            if (cidr) {
                input.value = cidr[1].trim();
                this.get('cidrInput').value = cidr[2];
                this.syncFromCidr();
            }
            this.recalculate();
        });
        this.get('ipInput').addEventListener('keydown', event => {
            if (event.key !== 'F2') return;
            event.preventDefault();
            this.openExamples();
        });
        this.get('maskInput').addEventListener('input', () => {
            this.syncFromMask();
            this.recalculate();
        });
        this.get('cidrInput').addEventListener('input', () => {
            this.syncFromCidr();
            this.recalculate();
        });
        this.get('calcForm').addEventListener('submit', event => {
            event.preventDefault();
            this.recalculate();
            const result = this.state.calculation;
            if (!result) return this.addLog('INVALID', `輸入有誤，未計算：${this.get('formError').textContent}`);
            this.addLog('CALC', `${IPv4.toString(result.ip)}/${result.prefix} → 網路 ${IPv4.toString(result.network)}、廣播 ${IPv4.toString(result.broadcast)}、可用主機 ${numberFormat.format(result.usable)}`);
        });
        this.get('resetButton').addEventListener('click', () => {
            this.get('ipInput').value = defaultExample.ip;
            this.applyPrefix(defaultExample.prefix);
            this.addLog('RESET', `已還原預設範例：${defaultExample.ip} / ${defaultExample.prefix}`);
        });
        this.root.querySelectorAll('input[name="splitMode"]').forEach(radio => {
            radio.addEventListener('change', () => {
                this.updateSplitLabels();
                this.calculateSplit();
                this.addLog('SPLIT_MODE', `切割依據調整為：${radio.parentElement.textContent.trim()}`);
            });
        });
        this.get('splitValue').addEventListener('input', () => this.calculateSplit());
        this.get('splitValue').addEventListener('change', () => {
            const plan = this.state.split?.plan;
            if (plan) this.addLog('SPLIT', `切成 ${numberFormat.format(plan.count)} 個 /${plan.newPrefix} 子網路，每個可用主機 ${numberFormat.format(plan.usable)}`);
        });
        this.get('splitSearch').addEventListener('input', () => this.renderSplit());
        this.get('copyButton').addEventListener('click', () => this.copySplitTable());
        const referenceBody = this.get('refTable').tBodies[0];
        const applyReference = event => {
            const row = event.target.closest('tr[data-prefix]');
            if (!row || !referenceBody.contains(row)) return;
            const prefix = Number(row.dataset.prefix);
            this.applyPrefix(prefix);
            this.addLog('REF_APPLY', `由速查表套用遮罩 ${IPv4.toString(IPv4.prefixToMask(prefix))} (/${prefix})`);
        };
        referenceBody.addEventListener('click', applyReference);
        referenceBody.addEventListener('keydown', event => {
            if (event.key !== 'Enter' && event.key !== ' ') return;
            event.preventDefault();
            applyReference(event);
        });
        this.get('f2Button').addEventListener('click', () => this.openExamples());
        this.get('f2Search').addEventListener('input', () => this.renderExamples());
        this.get('closeModalButton').addEventListener('click', () => this.closeExamples());
        this.get('f2Modal').addEventListener('close', () => this.exampleOpener?.focus());
        this.get('f2Modal').addEventListener('click', event => {
            if (event.target !== this.get('f2Modal')) return;
            const bounds = event.target.getBoundingClientRect();
            if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) {
                this.closeExamples();
            }
        });
        this.get('clearLogsButton').addEventListener('click', () => {
            this.get('logBox').textContent = '[SYSTEM] 日誌已手動清空。';
        });
    },

    syncFromCidr() {
        const raw = this.get('cidrInput').value.trim();
        if (!/^\d{1,2}$/.test(raw) || Number(raw) > 32) {
            this.state.maskError = '簡寫位元數須為 0 到 32 的整數。';
            return;
        }
        this.state.prefix = Number(raw);
        this.state.maskError = '';
        this.get('maskInput').value = IPv4.toString(IPv4.prefixToMask(this.state.prefix));
    },

    syncFromMask() {
        const result = IPv4.parseMask(this.get('maskInput').value);
        this.state.maskError = result.error || '';
        if (result.error) return;
        this.state.prefix = result.prefix;
        this.get('cidrInput').value = String(result.prefix);
        if (result.fromCidr) this.get('maskInput').value = IPv4.toString(IPv4.prefixToMask(result.prefix));
    },

    applyPrefix(prefix) {
        this.get('cidrInput').value = String(prefix);
        this.syncFromCidr();
        this.recalculate();
    },

    recalculate() {
        const ip = IPv4.parse(this.get('ipInput').value);
        this.get('ipInput').setAttribute('aria-invalid', String(Boolean(ip.error)));
        ['maskInput', 'cidrInput'].forEach(id => {
            this.get(id).setAttribute('aria-invalid', String(Boolean(this.state.maskError)));
        });
        const error = ip.error || this.state.maskError;
        this.get('formError').textContent = error || '';
        this.get('formError').hidden = !error;
        this.state.calculation = error ? null : IPv4.calculate(ip.value, this.state.prefix);
        this.renderCalculation();
        this.calculateSplit();
    },

    splitMode() {
        return this.root.querySelector('input[name="splitMode"]:checked').value;
    },

    updateSplitLabels() {
        const byCount = this.splitMode() === 'count';
        this.get('splitLabel').textContent = byCount ? '需要的子網路數量' : '每個子網路需要的主機數';
        this.get('splitHint').textContent = byCount
            ? '子網路數量會進位到 2 的次方，例如需要 5 個會切成 8 個。'
            : '主機數不含網路位址與廣播位址，系統會挑選剛好足夠的遮罩。';
    },

    calculateSplit() {
        const result = this.state.calculation;
        this.state.split = null;
        if (result) {
            const raw = this.get('splitValue').value.trim();
            const plan = IPv4.planSplit(result.prefix, this.splitMode(), raw ? Number(raw) : NaN);
            this.state.split = plan.error ? { error: plan.error } : {
                plan,
                rows: IPv4.buildSubnets(result.network, plan),
                ipIndex: Math.floor((result.ip - result.network) / plan.size),
            };
        }
        this.renderSplit();
    },

    // 動態內容只建立文字節點，避免把輸入值當作 HTML。
    renderCalculation() {
        const result = this.state.calculation;
        const classification = result ? IPv4.classify(result.ip) : null;
        const type = result ? IPv4.addressType(result.ip) : null;
        const dashboard = {
            'dash-network': result ? `${IPv4.toString(result.network)} / ${result.prefix}` : '—',
            'dash-hosts': result ? numberFormat.format(result.usable) : '—',
            'dash-class': result ? `Class ${classification.cls}` : '—',
            'dash-type': type?.label || '—',
        };
        Object.entries(dashboard).forEach(([id, text]) => { this.get(id).textContent = text; });
        this.get('dash-type').classList.toggle('success-note', type?.tone === 'ok');
        this.get('resultTag').textContent = result ? `${IPv4.toString(result.ip)} / ${result.prefix}` : '';
        this.get('netBits').textContent = result ? result.prefix : '—';
        this.get('hostBits').textContent = result ? result.hostBits : '—';
        this.get('bitbar').value = result ? result.prefix : 0;
        this.get('bitbar').title = result ? `網路 ${result.prefix} 位元 / 主機 ${result.hostBits} 位元` : '';
        this.get('resultTable').tBodies[0].replaceChildren();
        this.get('propList').replaceChildren();
        this.highlightRows('refTable', row => result !== null && Number(row.dataset.prefix) === result.prefix);
        this.highlightRows('classTable', row => row.dataset.cls === classification?.cls);
        if (!result) {
            renderDefinitions(this.get('propList'), [['狀態', '請先輸入有效的 IP 位址與遮罩。']]);
            return;
        }
        const rows = [
            ['IP 位址', result.ip],
            ['子網路遮罩', result.mask],
            ['反向遮罩 (Wildcard)', result.wildcard],
            ['網路位址 (主機位元全 0)', result.network],
            ['第一個可用主機', result.first],
            ['最後一個可用主機', result.last],
            [result.prefix >= 31 ? '網段結尾位址 (無廣播用途)' : '廣播位址 (主機位元全為 1)', result.broadcast],
        ];
        this.get('resultTable').tBodies[0].replaceChildren(...rows.map(([label, value]) => {
            const row = createElement('tr');
            row.append(createElement('td', '', label), createElement('td', '', IPv4.toString(value)));
            const binary = createElement('td');
            binary.append(binaryNode(value, result.prefix));
            row.append(binary);
            return row;
        }));
        const hostText = result.prefix <= 30
            ? `${numberFormat.format(result.usable)} (2^${result.hostBits} − 2)`
            : result.prefix === 31 ? '2 (點對點連線)' : '1 (單一主機)';
        renderDefinitions(this.get('propList'), [
            ['簡寫表示', `${IPv4.toString(result.ip)} / ${result.prefix}`],
            ['位址總數', `${numberFormat.format(result.total)} (2^${result.hostBits})`],
            ['可用主機數', hostText],
            ['IP 分級', `Class ${classification.cls} (最高位元 ${classification.bits})`],
            ['分級預設遮罩', classification.defaultPrefix === null ? '無' : `${IPv4.toString(IPv4.prefixToMask(classification.defaultPrefix))} (/${classification.defaultPrefix})`],
            ['與分級的關係', IPv4.subnettingStatus(result.prefix, classification)],
            ['位址類型', type.label],
            ['此 IP 的角色', IPv4.role(result)],
        ]);
    },

    renderSplit() {
        const split = this.state.split;
        const body = this.get('splitTable').tBodies[0];
        body.replaceChildren();
        this.get('splitSummary').replaceChildren();
        this.get('splitNote').hidden = true;
        this.get('splitError').hidden = !split?.error;
        this.get('splitError').textContent = split?.error || '';
        this.state.visibleRows = [];
        if (!split || split.error) {
            this.get('splitCount').textContent = '';
            this.get('splitEmpty').hidden = false;
            this.get('splitEmpty').textContent = split
                ? '目前的設定無法切割，請調整上方條件。'
                : '請先輸入有效的 IP 位址與遮罩。';
            this.get('copyButton').disabled = true;
            return;
        }
        const { plan, ipIndex } = split;
        const result = this.state.calculation;
        const requested = numberFormat.format(Number(this.get('splitValue').value));
        const keyOctet = Math.max(1, Math.ceil(plan.newPrefix / 8));
        const step = 2 ** (keyOctet * 8 - plan.newPrefix);
        const ipSubnet = `${IPv4.toString(result.network + ipIndex * plan.size)}/${plan.newPrefix}`;
        renderDefinitions(this.get('splitSummary'), [
            ['切割依據', this.splitMode() === 'count'
                ? `需要 ${requested} 個子網路，向主機位元借 ${plan.borrowed} 位元`
                : `每個子網路需 ${requested} 台主機，保留 ${32 - plan.newPrefix} 個主機位元`],
            ['新的子網路遮罩', `${IPv4.toString(IPv4.prefixToMask(plan.newPrefix))} (/${plan.newPrefix})`],
            ['子網路數量', `${numberFormat.format(plan.count)} 個，每個 ${numberFormat.format(plan.size)} 個位址 (可用主機 ${numberFormat.format(plan.usable)})`],
            ['網段增量', `第 ${keyOctet} 個八位元每次增加 ${numberFormat.format(step)}`],
            ['輸入的 IP 位於', `第 ${numberFormat.format(ipIndex + 1)} 個子網路 (${ipSubnet})`],
        ]);
        const query = this.get('splitSearch').value.trim();
        const rows = split.rows.filter(row => !query || [row.network, row.first, row.last, row.broadcast]
            .some(value => IPv4.toString(value).includes(query)));
        this.state.visibleRows = rows;
        body.replaceChildren(...rows.map(subnet => {
            const row = createElement('tr', subnet.index === ipIndex ? 'selected' : '');
            const values = [
                String(subnet.index + 1).padStart(4, '0'),
                `${IPv4.toString(subnet.network)} / ${plan.newPrefix}`,
                IPv4.toString(subnet.first), IPv4.toString(subnet.last), IPv4.toString(subnet.broadcast),
                numberFormat.format(subnet.usable), subnet.index === ipIndex ? '輸入 IP 所在' : '',
            ];
            row.append(...values.map(value => createElement('td', '', value)));
            return row;
        }));
        this.get('splitEmpty').hidden = rows.length > 0;
        this.get('splitEmpty').textContent = '沒有符合搜尋條件的子網路。';
        this.get('copyButton').disabled = rows.length === 0;
        this.get('splitCount').textContent = query
            ? `${rows.length} / ${numberFormat.format(plan.count)} 筆`
            : `${numberFormat.format(plan.count)} 個子網路`;
        if (plan.count > splitLimit) {
            this.get('splitNote').hidden = false;
            this.get('splitNote').textContent = `子網路共 ${numberFormat.format(plan.count)} 個，表格只列出前 ${numberFormat.format(splitLimit)} 個，搜尋與複製也僅限已列出的資料。`;
        }
    },

    buildClassTable() {
        this.get('classTable').tBodies[0].replaceChildren(...classTable.map(item => {
            const row = createElement('tr');
            row.dataset.cls = item.cls;
            row.append(...[`Class ${item.cls}`, item.bits, item.first, item.range, item.mask]
                .map(value => createElement('td', '', value)));
            return row;
        }));
    },

    buildReferenceTable() {
        const rows = Array.from({ length: 25 }, (_, hostBits) => {
            const prefix = 32 - hostBits;
            const mask = IPv4.prefixToMask(prefix);
            const total = 2 ** hostBits;
            const row = createElement('tr');
            row.dataset.prefix = String(prefix);
            row.tabIndex = 0;
            row.setAttribute('role', 'button');
            row.setAttribute('aria-label', `套用遮罩 /${prefix}`);
            row.append(...[hostBits, `2^${hostBits}`, numberFormat.format(total),
                numberFormat.format(prefix >= 31 ? total : total - 2), IPv4.toString(mask), Math.ceil(prefix / 8)]
                .map(value => createElement('td', '', String(value))));
            const binary = createElement('td');
            binary.append(binaryNode(mask, prefix));
            row.append(binary, createElement('td', '', `/${prefix}`));
            return row;
        });
        this.get('refTable').tBodies[0].replaceChildren(...rows);
    },

    highlightRows(tableId, matches) {
        this.get(tableId).tBodies[0].querySelectorAll('tr').forEach(row => {
            const selected = matches(row);
            row.classList.toggle('selected', selected);
            if (row.dataset.prefix) row.setAttribute('aria-pressed', String(selected));
        });
    },

    // 原生 dialog 提供焦點圈限與 Escape 關閉，外觀沿用 portal-card。
    openExamples() {
        const dialog = this.get('f2Modal');
        if (dialog.open) return;
        this.exampleOpener = document.activeElement;
        this.get('f2Search').value = '';
        this.renderExamples();
        dialog.showModal();
        this.get('f2Search').focus();
    },

    closeExamples() {
        this.get('f2Modal').close();
    },

    renderExamples() {
        const query = this.get('f2Search').value.trim().toLocaleLowerCase();
        const matches = examples.filter(example => `${example.ip} /${example.prefix} ${example.note}`.toLocaleLowerCase().includes(query));
        this.get('modalList').replaceChildren(...matches.map(example => {
            const button = createElement('button', 'btn second', `${example.ip} / ${example.prefix}｜${example.note}`);
            button.type = 'button';
            button.addEventListener('click', () => {
                this.get('ipInput').value = example.ip;
                this.applyPrefix(example.prefix);
                this.closeExamples();
                this.addLog('F2_AUTOFILL', `透過 F2 帶入範例：${example.ip} / ${example.prefix}（${example.note}）`);
            });
            return button;
        }));
        if (!matches.length) this.get('modalList').append(createElement('p', 'empty', '沒有符合的範例。'));
    },

    async copySplitTable() {
        const split = this.state.split;
        const rows = this.state.visibleRows.slice();
        if (!split?.plan || !rows.length) return this.addLog('COPY', '目前沒有可複製的子網路明細。');
        const lines = [
            ['序號', '網路位址', '遮罩', '第一個可用主機', '最後一個可用主機', '廣播位址', '可用主機數'],
            ...rows.map(row => [row.index + 1, IPv4.toString(row.network), `/${split.plan.newPrefix}`,
            IPv4.toString(row.first), IPv4.toString(row.last), IPv4.toString(row.broadcast), row.usable]),
        ];
        const text = lines.map(cells => cells.join('\t')).join('\n');
        try {
            await navigator.clipboard.writeText(text);
        } catch {
            if (!this.fallbackCopy(text)) {
                this.addLog('COPY', '瀏覽器不允許自動複製，請手動選取表格內容。');
                return;
            }
        }
        const button = this.get('copyButton');
        button.textContent = '已複製';
        clearTimeout(this.copyTimer);
        this.copyTimer = setTimeout(() => { button.textContent = '複製表格'; }, 1600);
        this.addLog('COPY', `已複製 ${rows.length} 筆子網路明細 (以定位字元分隔，可貼到 Excel)。`);
    },

    fallbackCopy(text) {
        const focused = document.activeElement;
        const textarea = createElement('textarea', 'sr-only');
        textarea.value = text;
        textarea.readOnly = true;
        this.root.append(textarea);
        textarea.select();
        let copied = false;
        try {
            copied = document.execCommand('copy');
        } catch {
            copied = false;
        } finally {
            textarea.remove();
            focused?.focus();
        }
        return copied;
    },

    addLog(type, details) {
        const box = this.get('logBox');
        const stamp = new Intl.DateTimeFormat('zh-TW', {
            dateStyle: 'short', timeStyle: 'medium', hour12: false,
        }).format(new Date());
        const lines = [...box.textContent.trim().split('\n'), `[${stamp}][${type}] ${details}`];
        box.textContent = lines.slice(-200).join('\n');
        box.scrollTop = box.scrollHeight;
    },
};
