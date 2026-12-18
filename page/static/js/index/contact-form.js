import { jsonRequest } from "../api.js";
import { ImageCaptcha } from './captcha.js';

export const ContactForm = {
    initialized: false,
    init() {
        if (this.initialized) return;
        const form = document.querySelector('#submitForm');
        if (!form) return;
        this.initialized = true;
        const button = document.querySelector('#submit_btn'), refresh = document.querySelector('#contactRefresh');
        const status = document.querySelector('#contactStatus'), answer = form.elements.verification;

        // 初始化圖形驗證碼（綁定到原本的 #contactQuestion 圖片元素）
        let pending, busy = false, requestId = '';
        let refreshing = false;
        const captcha = new ImageCaptcha('#contactQuestion', {
            width: 180, height: 42,
            onRefresh: () => loadChallenge(),
            onError: error => { status.textContent = error.message; },
        });
        const lockFields = locked => form.querySelectorAll('input:not([name="verification"]), select, textarea').forEach(input => { input.disabled = locked; });

        async function loadChallenge() {
            if (refreshing || busy) return;
            refreshing = true;
            refresh.disabled = true; button.disabled = true;
            try {
                await captcha.refresh();
                answer.value = '';
                button.disabled = false;
            } catch (error) { status.textContent = error.message; }
            finally { refreshing = false; refresh.disabled = false; }
        }
        refresh.onclick = loadChallenge;

        form.addEventListener('submit', async event => {
            event.preventDefault();
            if (busy || !captcha.token) return;
            busy = true; button.disabled = refresh.disabled = true;
            status.textContent = pending ? '正在確認上一筆諮詢結果…' : '送出中…';
            const values = new FormData(form);
            if (!requestId) {
                const bytes = crypto.getRandomValues(new Uint8Array(16));
                bytes[6] = (bytes[6] & 0x0f) | 0x40;
                bytes[8] = (bytes[8] & 0x3f) | 0x80;
                const hex = [...bytes].map(value => value.toString(16).padStart(2, '0')).join('');
                requestId = `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
            }
            const payload = pending || {
                request_id: requestId, contact_name: values.get('cm_name'), company: values.get('cm_company'),
                salutation: values.get('cm_sex') === '1' ? '先生' : '女士', phone: values.get('cm_tel'), email: values.get('cm_mail'),
                social_platform: values.get('cm_chat'), social_account: values.get('cm_id'),
                contact_period: values.get('cm_time'), region: values.get('cm_area'), topic: values.get('cm_service'),
                message: values.get('cm_message'), consent: values.get('consent') === 'on', website: values.get('website'),
            };
            // 帶入從 captcha 取得的後端 token 與使用者輸入的答案
            payload.token = captcha.token;
            payload.answer = answer.value;
            pending = payload;
            try {
                const result = await jsonRequest('/api/contact/submit', payload);
                pending = null; requestId = ''; lockFields(false); form.reset();
                status.textContent = `已受理，編號 ${result.sheet_no}。營運團隊將依您提供的方式聯繫；此表單不會自動寄送電子郵件。`;
                button.textContent = '送出諮詢';
            } catch (error) {
                if (error.status && error.status < 500) { pending = null; lockFields(false); }
                else { lockFields(true); button.textContent = '確認上一筆諮詢'; }
                status.textContent = error.message + (pending ? '；已保留原請求，請使用同一按鈕確認結果。必要時可更新驗證題目。' : '');
            } finally { busy = false; button.disabled = !captcha.token; refresh.disabled = false; }
            if (!pending && !requestId) await loadChallenge();
        });
        loadChallenge();
    },
};
