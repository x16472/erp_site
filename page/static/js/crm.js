import { requireEmployee } from './api.js';
export const CrmPage = {
    initialized: false,
    async init() {
        if (this.initialized) return;
        this.initialized = true;
        await syncStats();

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
                apiEmployeeid.textContent = `驗證成功：${id}`;
                state.classList.add('ok');
            }
        }
    }
};