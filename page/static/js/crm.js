import { apiData, requireEmployee } from './api.js';
import { RecordEditor, employeeRequest } from "./crm/record-editor.js";

class CrmController {
    constructor() {
        this.initialized = false;
    }

    async init() {
        if (this.initialized) return;
        this.initialized = true;
        this.session = await requireEmployee();
        this.canEdit = this.session.employee.department === '資訊部';
        this.renderSession();
        this.createEditor();
        await this.loadOptions();
        await this.editor.reload();
    }

    renderSession() {
        const state = document.getElementById('apiState');
        state.textContent = `驗證成功，歡迎：${this.session.employee.display_name}`;
        state.classList.add('ok');
        document.getElementById('apiEmployeeid').textContent = `驗證成功：${this.session.employee.employee_id}`;
        document.getElementById('crmScope').textContent = this.canEdit
            ? '資訊部可新增、查閱、更正及作廢諮詢；永久刪除或封存須由管理員確認。'
            : '可新增及查閱全部諮詢，並作廢本人建立的資料；資訊部可更正與作廢。';
    }

    createEditor() {
        this.editor = new RecordEditor(document.getElementById('crmEditor'), {
            canEdit: this.canEdit,
            canDelete: false,
            canVoid: item => Boolean(item && (this.canEdit || item.created_by === this.session.employee.employee_id)),
            serverPaging: true,
            renderers: { created_at: item => this.localTime(item.created_at), record_status: item => item.is_void ? '作廢' : '已受理' },
            load: values => apiData(`/api/crm/inquiries?${new URLSearchParams(values)}`),
            detail: no => apiData(`/api/crm/inquiry?sheet_no=${encodeURIComponent(no)}`).then(item => ({ ...item, consent: true })),
            save: payload => employeeRequest(this.session, '/api/crm/inquiry', payload),
            void: record_no => employeeRequest(this.session, '/api/records/void', { resource: 'inquiries', record_no }),
            onSelect: item => this.renderContact(item),
        });
    }

    localTime(value) {
        if (!value) return '—';
        const timezone = /Z$|[+-]\d\d:\d\d$/.test(value) ? '' : 'Z';
        return new Date(value + timezone).toLocaleString('zh-TW');
    }

    async loadOptions() {
        try {
            const options = await apiData('/api/crm/options');
            this.editor.updateOptions('topic', options.topics);
        } catch (error) {
            document.getElementById('crmScope').textContent = `問題類別載入失敗：${error.message}；請重新整理頁面。`;
        }
    }

    renderContact(item) {
        const root = document.getElementById('crmEditor');
        root.querySelector('[data-contact-detail]').hidden = !item;
        const phone = root.querySelector('[data-contact-phone]');
        const email = root.querySelector('[data-contact-email]');
        phone.removeAttribute('href');
        email.removeAttribute('href');
        if (!item) return;
        root.querySelector('[data-contact-departments]').textContent = `建議聯繫部門：${item.contact_departments?.join('、') || '全體'}`;
        phone.hidden = !item.phone;
        email.hidden = !item.email;
        if (item.phone) phone.href = `tel:${encodeURIComponent(item.phone.replace(/[^0-9+]/g, ''))}`;
        if (item.email) email.href = `mailto:${encodeURIComponent(item.email)}`;
    }
}

export const CrmPage = new CrmController();
