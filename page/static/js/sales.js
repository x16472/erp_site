import { apiData, requireEmployee } from './api.js';
import { bindTabs } from './panel.js';
import { RecordEditor, employeeRequest } from "./crm/record-editor.js";

class SalesController {
    constructor() {
        this.initialized = false;
        this.branchNames = new Map();
        this.categoryNames = new Map();
        this.workDate = '';
    }

    async init() {
        if (this.initialized) return;
        this.initialized = true;
        bindTabs(document.getElementById('salesTabs'));
        this.session = await requireEmployee();
        this.employee = this.session.employee;
        this.canEdit = this.employee.department === '資訊部';
        this.canMaintainProducts = ['營運部', '資訊部'].includes(this.employee.department);
        this.campuses = this.allowedCampuses();
        this.renderSession();
        this.createDailyEditor();
        this.createCatalogEditors();
        this.bindReply();
        await this.loadDailyOptions();
        await Promise.all([this.daily.reload(), this.announcements.reload(), this.categories.reload(), this.refreshCategories()]);
    }

    request(path, payload) {
        return employeeRequest(this.session, path, payload);
    }

    renderSession() {
        const state = document.getElementById('apiState');
        state.textContent = `驗證成功，歡迎：${this.employee.display_name}`;
        state.classList.add('ok');
        document.getElementById('apiEmployeeid').textContent = `驗證成功：${this.employee.employee_id}`;
        document.getElementById('salesScope').textContent = this.canEdit
            ? '資訊部可查閱全部日報並更正；發表者與資訊部可作廢，管理員確認後才能永久刪除或封存。'
            : `日報限${this.campuses.length ? this.campuses.map(code => ({ MANOR: '羅瓦德莊園', SALON: '可可藝術沙龍', CRAFT: '聯合工匠街', MINE: '地下堅石礦場' })[code]).join('、') : '尚未授權據點'}；本人可作廢自己的日報。`;
    }

    allowedCampuses() {
        if (this.canEdit) return ['MANOR', 'SALON', 'CRAFT', 'MINE'];
        if (['管理部', '財務部', '人事部'].includes(this.employee.department)) return ['MANOR', 'SALON'];
        if (['營運部', '製造部', '研發部'].includes(this.employee.department)) return ['CRAFT', 'MINE'];
        return [];
    }

    canVoid(item) {
        return Boolean(item && (this.canEdit || (item.created_by || item.submitted_by) === this.employee.employee_id));
    }

    voidRecord(resource, record_no) {
        return this.request('/api/records/void', { resource, record_no });
    }

    createDailyEditor() {
        this.daily = new RecordEditor(document.getElementById('dailyEditor'), {
            canEdit: this.canEdit,
            canCreate: this.campuses.length > 0,
            canDelete: false,
            canVoid: item => this.canVoid(item),
            defaults: { date: () => this.workDate },
            renderers: { campus: item => this.branchNames.get(item.campus) || item.campus },
            load: () => apiData('/api/operations/records'),
            save: payload => this.request(payload.id ? '/api/operations/record' : '/api/operations/submit', { ...payload, count: Number(payload.count) }),
            void: id => this.voidRecord('operations', id),
            onSelect: item => this.renderOperationDetail(item),
        });
    }

    async loadDailyOptions() {
        try {
            const [branches, categories, time] = await Promise.all([
                apiData('/api/branches'), apiData('/api/operations/categories'), apiData('/api/time'),
            ]);
            this.branchNames = new Map(branches.map(branch => [branch.code, branch.name]));
            this.daily.updateOptions('campus', branches.filter(branch => this.campuses.includes(branch.code)).map(branch => ({ value: branch.code, label: branch.name })));
            this.daily.updateOptions('category', categories.map(category => ({ value: category.code, label: category.code })));
            this.workDate = time.work_date;
            if (!this.daily.current) this.daily.form.elements.date.value = this.workDate;
        } catch (error) {
            document.getElementById('salesScope').textContent = `日報選項載入失敗：${error.message}；請重新整理頁面。`;
        }
    }

    renderOperationDetail(item) {
        const root = document.getElementById('dailyEditor');
        const detail = root.querySelector('[data-operation-detail]');
        const activities = root.querySelector('[data-activities]');
        const reply = root.querySelector('[data-reply]');
        detail.hidden = !item;
        reply.hidden = true;
        activities.replaceChildren();
        root.querySelector('[data-reply-message]').value = '';
        root.querySelector('[data-reply-status]').textContent = '';
        if (!item) return;
        root.querySelector('[data-operation-meta]').textContent = `${item.submitted_by_name || item.submitted_by || '未記錄'} · ${item.status}`;
        const actions = { SUBMITTED: '已送出', CHANGES_REQUESTED: '要求補件', APPROVED: '審核通過', REJECTED: '退回', EMPLOYEE_REPLY: '員工回覆', EDITED: '資訊部更正並重新送審', VOIDED: '已作廢' };
        const template = root.querySelector('[data-activity-row]');
        const fragment = document.createDocumentFragment();
        (item.activities || []).forEach(activity => {
            const row = template.content.cloneNode(true);
            row.querySelector('[data-action]').textContent = actions[activity.action_type] || activity.action_type;
            row.querySelector('[data-message]').textContent = activity.message || '';
            row.querySelector('[data-actor]').textContent = `${activity.actor_name || activity.actor_employee_id} · ${activity.created_at}`;
            fragment.append(row);
        });
        activities.append(fragment);
        reply.hidden = item.is_void || item.is_archived || item.submitted_by !== this.employee.employee_id || !['待審核', '要求補件', '員工已回覆'].includes(item.status);
    }

    bindReply() {
        document.querySelector('#dailyEditor [data-reply-submit]').addEventListener('click', () => this.submitReply());
    }

    async submitReply() {
        const root = document.getElementById('dailyEditor');
        const button = root.querySelector('[data-reply-submit]');
        const status = root.querySelector('[data-reply-status]');
        const message = root.querySelector('[data-reply-message]').value.trim();
        const item = this.daily.current;
        if (button.disabled || this.daily.busy || !item) return;
        if (!message) {
            status.textContent = '請填寫回覆內容。';
            return;
        }
        button.disabled = true;
        let saved = false;
        try {
            await this.request('/api/operations/reply', { id: item.id, message });
            saved = true;
        } catch (error) { status.textContent = error.message; }
        finally { button.disabled = false; }
        if (saved) {
            const refreshed = await this.daily.reload(item.id);
            status.textContent = refreshed ? '回覆已送出。' : '回覆已送出；紀錄更新失敗，請重新整理。';
        }
    }

    createCatalogEditor(id, resource, extra = {}) {
        return new RecordEditor(document.getElementById(id), {
            canCreate: this.canMaintainProducts,
            canEdit: this.canMaintainProducts,
            canDelete: false,
            renderers: {
                is_active: item => item.is_void ? '作廢' : item.is_active ? '已發布／啟用' : '草稿／停用',
                created_by_name: item => item.created_by_name || item.created_by || '未記錄',
            },
            load: () => apiData(`/api/catalog?resource=${resource}`),
            save: payload => this.request('/api/catalog/save', { ...payload, resource }),
            ...extra,
        });
    }

    createCatalogEditors() {
        this.announcements = this.createCatalogEditor('announcementEditor', 'announcements', {
            canCreate: true,
            canEdit: false,
            canVoid: item => this.canVoid(item),
            void: no => this.voidRecord('announcements', no),
        });
        this.products = this.createCatalogEditor('productEditor', 'products', {
            renderers: {
                category_no: item => this.categoryNames.get(item.category_no) || item.category_no,
                is_active: item => item.is_active ? '已發布／啟用' : '草稿／停用',
            },
        });
        this.categories = this.createCatalogEditor('categoryEditor', 'categories', {
            onSaved: () => this.refreshCategories(),
        });
    }

    async refreshCategories() {
        try {
            const items = await apiData('/api/catalog?resource=categories');
            this.categoryNames = new Map(items.map(item => [item.no, item.title]));
            this.products.updateOptions('category_no', items.map(item => ({
                value: item.no, label: item.title + (item.is_active ? '' : '（停用）'), disabled: !item.is_active,
            })));
            await this.products.reload();
        } catch (error) {
            this.products.listStatus.textContent = `商品分類載入失敗：${error.message}`;
        }
    }
}

export const SalesPage = new SalesController();
