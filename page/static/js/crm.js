import { apiData, requireEmployee, escapeHtml } from './api.js';

export const CrmPage = {
    initialized: false,
    async init() {
        if (this.initialized) return;
        this.initialized = true;
        const get = id => document.getElementById(id), esc = escapeHtml;
        const filters = get('crmFilters'), list = get('crmList');
        const session = await syncStats();
        if (!session) return;
        let options, current, page = 1, total = 0, requestVersion = 0, detailVersion = 0;
        let refreshing = false;
        const localTime = value => value ? new Date(value.endsWith('Z') || /[+-]\d\d:\d\d$/.test(value) ? value : value + 'Z').toLocaleString('zh-TW') : '—';

        function bindOptions() {
            const topic = filters.elements.topic, selected = topic.value;
            topic.replaceChildren(new Option('全部類別', ''));
            options.topics.forEach(name => topic.add(new Option(name, name)));
            topic.value = selected;
            get('crmScope').textContent = '全體員工可查看全部諮詢，請依電話或郵件另行聯繫客戶。';
        }
        function markSelected() {
            list.querySelectorAll('[data-sheet]').forEach(button => {
                const selected = button.dataset.sheet === current?.sheet_no;
                button.setAttribute('aria-expanded', String(selected));
                button.textContent = selected ? '目前檢視' : '開啟明細';
            });
        }
        async function syncStats() {
            // 1. 抓畫面上顯示「目前狀態」的元件（對應 script.js 的共用 ID）
            const state = document.querySelector('#apiState, #playerState, #loginStatus');
            let disposed = false;
            // 2. 監聽離開頁面事件，避免非同步完成後操作已離開的畫面
            window.addEventListener('pagehide', () => {
                disposed = true;
            });
            // 3. 驗證員工身分
            if (state) state.textContent = '正在確認員工身分…';
            const session = await requireEmployee();
            if (disposed || !session) return;

            // 4. 驗證通過，更新狀態文字
            if (state) {
                const name = session.employee?.display_name || session.display_name || '員工';
                const id = session.employee?.employee_id || session.employee_id || '員編';
                state.textContent = `驗證成功，歡迎：${name}`;
                get('apiEmployeeid').textContent = `驗證成功：${id}`;
                state.classList.add('ok');
                state.style.border = 'none';
                state.style.boxShadow = 'none';
            }
            return session;
        }
        async function loadList() {
            if (!options) return;
            const version = ++requestVersion, requestedPage = page;
            const values = new FormData(filters);
            list.setAttribute('aria-busy', 'true');
            get('crmPrev').disabled = get('crmNext').disabled = true;
            get('crmRetry').hidden = true;
            get('crmListStatus').textContent = '正在讀取諮詢…';
            try {
                const response = await apiData(`/api/crm/inquiries?${new URLSearchParams({ page: requestedPage, search: values.get('search'), topic: values.get('topic') })}`);
                if (version !== requestVersion) return;
                total = response.total;
                const renderCard = item => `<article class="submission-card">
                    <header><h3>${esc(item.contact_name)}${item.company ? ` · ${esc(item.company)}` : ''}</h3><span class="tag">${esc(item.topic)}</span></header>
                    <small>${esc(item.sheet_no)} · ${esc(localTime(item.created_at))}</small>
                    <button type="button" class="btn second" data-sheet="${esc(item.sheet_no)}" aria-controls="crmDetail" aria-expanded="false">開啟明細</button>
                </article>`;
                const topics = [...new Set([...options.topics, ...response.items.map(item => item.topic)])];
                list.innerHTML = response.items.length ? topics.map(topic => {
                    const items = response.items.filter(item => item.topic === topic);
                    return items.length ? `<section><h3>${esc(topic)}（本頁 ${items.length} 筆）</h3>${items.map(renderCard).join('')}</section>` : '';
                }).join('') : '<div class="empty">目前沒有符合條件的諮詢。</div>';
                markSelected();
                get('crmPage').textContent = `第 ${requestedPage} 頁`;
                get('crmPrev').disabled = requestedPage <= 1;
                get('crmNext').disabled = requestedPage * 30 >= total;
                get('crmListStatus').textContent = `共 ${total} 筆，第 ${requestedPage} 頁`;
                get('crmReceivedAt').textContent = `最後成功讀取：${new Date().toLocaleString('zh-TW')}`;
            } catch (error) {
                if (version !== requestVersion) return;
                get('crmListStatus').textContent = `接收失敗：${error.message}。請重試。`;
                get('crmRetry').hidden = false;
            } finally {
                if (version === requestVersion) list.setAttribute('aria-busy', 'false');
            }
        }
        async function loadDetail(sheetNo) {
            const version = ++detailVersion;
            get('crmDetailStatus').textContent = '正在讀取明細…';
            try {
                const item = await apiData(`/api/crm/inquiry?sheet_no=${encodeURIComponent(sheetNo)}`);
                if (version !== detailVersion) return;
                current = item;
                get('crmDetail').hidden = false;
                get('crmDetailEmpty').hidden = true;
                get('crmDetailTitle').textContent = `${item.contact_name} · ${item.topic}`;
                get('crmDetailMeta').textContent = `${item.sheet_no} · ${localTime(item.created_at)}`;
                const info = [['公司', item.company], ['電話', item.phone], ['電子郵件', item.email], ['稱謂', item.salutation],
                ['其他聯絡', [item.social_platform, item.social_account].filter(Boolean).join('：')],
                ['聯繫時段', item.contact_period], ['區域', item.region]];
                get('crmContactInfo').innerHTML = `<dl class="form-grid">${info.map(([label, value]) => `<div><dt>${esc(label)}</dt><dd>${esc(value || '—')}</dd></div>`).join('')}</dl>`;
                get('crmMessage').textContent = item.message;
                get('crmContactDepartments').textContent = `建議聯繫部門：${item.contact_departments.join('、') || '全體'}`;
                const actions = get('crmContactActions');
                actions.replaceChildren();
                for (const [label, href] of [
                    ['電話聯繫', item.phone ? `tel:${encodeURIComponent(item.phone.replace(/[^0-9+]/g, ''))}` : ''],
                    ['郵件聯繫', item.email ? `mailto:${encodeURIComponent(item.email)}` : ''],
                ]) {
                    if (!href) continue;
                    const link = document.createElement('a');
                    link.className = 'btn second';
                    link.textContent = label;
                    link.href = href;
                    actions.append(link);
                }
                markSelected(); get('crmDetailStatus').textContent = `目前檢視：${item.sheet_no}`;
            } catch (error) {
                if (version === detailVersion) get('crmDetailStatus').textContent = `明細讀取失敗：${error.message}`;
            }
        }
        list.onclick = event => {
            const button = event.target.closest('[data-sheet]');
            if (button) loadDetail(button.dataset.sheet);
        };
        get('crmReloadDetail').onclick = () => {
            if (current) loadDetail(current.sheet_no);
        };
        filters.onsubmit = event => {
            event.preventDefault();
            page = 1; loadList();
        };
        filters.onreset = () => {
            setTimeout(() => {
                page = 1;
                loadList();
            }, 0);
        };
        get('crmPrev').onclick = () => {
            page = Math.max(1, page - 1);
            loadList();
        };
        get('crmNext').onclick = () => { page += 1; loadList(); };
        async function refreshInbox() {
            if (refreshing) return;
            refreshing = true;
            get('crmRefresh').disabled = get('crmRetry').disabled = true;
            try {
                options = await apiData('/api/crm/options');
                bindOptions();
                await loadList();
            }
            catch (error) {
                get('crmListStatus').textContent = error.message;
                get('crmRetry').hidden = false;
            }
            finally {
                refreshing = false;
                get('crmRefresh').disabled = get('crmRetry').disabled = false;
            }
        }
        get('crmRefresh').onclick = get('crmRetry').onclick = refreshInbox;
        await refreshInbox();
    },
};
