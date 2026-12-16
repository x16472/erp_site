import { jsonRequest, requireEmployee } from '../api.js';

const EXAMPLE = `CREATE TABLE IF NOT EXISTS Products (
    Id INTEGER PRIMARY KEY,
    ProductName TEXT NOT NULL,
    Price NUMERIC NOT NULL DEFAULT 0
);
INSERT INTO Products (ProductName, Price) VALUES ('練習商品', 120);
SELECT * FROM Products ORDER BY Id;`;

export const SQLPlayground = {
    initialized: false,
    async init() {
        if (this.initialized) return;
        const root = document.getElementById('sql_canvas');
        if (!root) return;
        this.initialized = true;
        const get = id => document.getElementById(id);
        const editor = get('sql-code'), output = get('sql-output'), results = get('sql-results');
        const state = get('sql-state'), command = get('sql-command'), tables = get('sql-tables');
        const run = get('sql-run'), send = get('sql-send'), refresh = get('sql-refresh');
        let csrf = '', busy = false, pending = '', connected = false, historyIndex = 0;
        const history = [];

        function controls(message) {
            state.textContent = message;
            root.setAttribute('aria-busy', String(busy));
            run.disabled = send.disabled = command.disabled = refresh.disabled = busy || !connected;
            if (document.querySelector('#staffTabs .active')?.dataset.panel === 'pl4') {
                get('playerState').textContent = `SQL Playground：${message}`;
            }
        }
        function message(text) {
            output.textContent = (output.textContent + text + '\n').slice(-100000);
            output.scrollTop = output.scrollHeight;
        }
        function renderResult(result) {
            const section = document.createElement('section'), title = document.createElement('h3');
            title.textContent = `結果 ${result.statement}：${result.columns.length ? `${result.rows.length} 列${result.truncated ? '（已截斷）' : ''}` : `影響 ${result.affected} 列`}`;
            section.append(title);
            if (result.columns.length) {
                const wrapper = document.createElement('div'); wrapper.className = 'sql-grid-scroll';
                const table = document.createElement('table'), head = table.createTHead().insertRow();
                for (const name of result.columns) {
                    const cell = document.createElement('th'); cell.scope = 'col'; cell.textContent = name; head.append(cell);
                }
                const body = table.createTBody();
                for (const row of result.rows) {
                    const tr = body.insertRow();
                    for (const value of row) tr.insertCell().textContent = value === null ? 'NULL' : String(value);
                }
                wrapper.append(table); section.append(wrapper);
            }
            results.append(section);
        }
        const query = sql => jsonRequest('/api/playground/sql', { sql }, { csrf });
        async function refreshTables() {
            const response = await query('.schema');
            tables.replaceChildren();
            for (const [name, definition] of response.results[0].rows) {
                const details = document.createElement('details'), summary = document.createElement('summary');
                summary.textContent = name;
                const schema = document.createElement('pre'); schema.textContent = definition;
                const select = document.createElement('button'); select.type = 'button'; select.className = 'btn second';
                select.textContent = '產生查詢';
                select.onclick = () => { editor.value = `SELECT * FROM "${name.replaceAll('"', '""')}" LIMIT 100;`; editor.focus(); };
                details.append(summary, schema);
                if (/^CREATE TABLE/i.test(definition)) details.append(select);
                tables.append(details);
            }
            if (!tables.childNodes.length) tables.textContent = '尚無資料表，請建立第一個練習資料表。';
        }
        async function execute(sql) {
            if (busy || !sql.trim()) return;
            if (!connected) { await connect(); if (!connected) return; }
            busy = true; controls('執行中…'); results.replaceChildren();
            try {
                const response = await query(sql);
                response.results.forEach(renderResult);
                message(`批次${response.committed ? '已提交' : '已回復（ROLLBACK）'}：${response.results.length} 個敘述，${response.elapsed_ms} ms。每個結果最多 ${response.row_limit} 列。`);
                try { await refreshTables(); }
                catch (error) { message(`執行成功；物件總管更新失敗：${error.message}`); }
            } catch (error) { message(error.message); }
            finally { busy = false; controls('就緒'); }
        }
        async function connect() {
            if (busy) return;
            busy = true; controls('連線中…');
            try { csrf = (await requireEmployee()).csrf; await refreshTables(); connected = true; }
            catch (error) { message(error.message); connected = false; }
            finally { busy = false; controls(connected ? '就緒' : '未連線，按執行重試'); run.disabled = false; }
        }
        run.onclick = () => execute(editor.value.substring(editor.selectionStart, editor.selectionEnd) || editor.value);
        editor.addEventListener('keydown', event => {
            if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') { event.preventDefault(); run.click(); }
            if (event.key === 'Tab') { event.preventDefault(); editor.setRangeText('    ', editor.selectionStart, editor.selectionEnd, 'end'); }
        });
        get('sql-clear').onclick = () => { output.textContent = ''; results.replaceChildren(); };
        get('sql-example').onclick = () => { editor.value = EXAMPLE; editor.focus(); };
        refresh.onclick = async () => {
            if (busy) return;
            busy = true; controls('更新物件總管…');
            try { await refreshTables(); } catch (error) { message(error.message); }
            finally { busy = false; controls('就緒'); }
        };
        get('sql-command-form').addEventListener('submit', async event => {
            event.preventDefault();
            const line = command.value.trim();
            if (!line || busy) return;
            history.push(line); historyIndex = history.length; command.value = '';
            if (line === 'clear') { output.textContent = ''; results.replaceChildren(); return; }
            if (line === '.exit') { pending = ''; connected = false; controls('已離線，按執行重新連線'); run.disabled = false; return; }
            if (line === '.help') { message('.tables、.schema、.exit、clear；SQL 以分號結尾送出，多行會累積。'); return; }
            message(`${pending ? '... ' : 'sql> '}${line}`);
            if (!pending && ['.tables', '.schema'].includes(line)) { await execute(line); return; }
            pending += line + '\n'; get('sql-prompt').textContent = '...';
            if (line.endsWith(';')) {
                const sql = pending; pending = ''; get('sql-prompt').textContent = 'sql>';
                await execute(sql);
            }
        });
        command.addEventListener('keydown', event => {
            if (event.key === 'Escape') { pending = ''; command.value = ''; get('sql-prompt').textContent = 'sql>'; }
            if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
                event.preventDefault(); historyIndex = Math.max(0, Math.min(history.length, historyIndex + (event.key === 'ArrowUp' ? -1 : 1)));
                command.value = history[historyIndex] || '';
            }
        });
        editor.value = EXAMPLE;
        message('SQLite 練習環境。所有員工共用 Playground.db；資料會保留，請使用自己的資料表名稱。');
        await connect();
    },
};
