import { apiData, jsonRequest, requireEmployee } from '../api.js';
import { RecordEditor, employeeRequest } from '../crm/record-editor.js';

export class MisCatalogMaintenance {
    constructor() {
        this.categoryNames = new Map();
    }

    async load(session) {
        this.session = session;
        if (!this.employeeSession) this.employeeSession = await requireEmployee();
        if (!this.announcements) this.createEditors();
        await Promise.all([this.announcements.reload(), this.categories.reload(), this.refreshCategories()]);
    }

    request(path, payload) {
        return jsonRequest(path, payload, { csrf: this.session.csrf });
    }

    createEditor(id, resource, extra = {}) {
        return new RecordEditor(document.getElementById(id), {
            canCreate: true,
            canEdit: true,
            canDelete: true,
            renderers: {
                is_active: item => item.is_archived ? '已永久封存' : item.is_void ? '作廢' : item.is_active ? '已發布／啟用' : '草稿／停用',
                created_by_name: item => item.created_by_name || item.created_by || '未記錄',
            },
            load: () => apiData(`/api/admin/maintenance?resource=${resource}`),
            save: payload => this.request('/api/admin/maintenance/save', { ...payload, resource }),
            remove: no => this.request('/api/admin/maintenance/delete', { resource, no, confirmed: true }),
            ...extra,
        });
    }

    createEditors() {
        this.announcements = this.createEditor('misAnnouncementEditor', 'announcements', {
            canDelete: item => Boolean(item?.is_void && !item.is_archived),
            canVoid: item => Boolean(item && (this.employeeSession.employee.department === '資訊部' || item.created_by === this.employeeSession.employee.employee_id)),
            void: record_no => employeeRequest(this.employeeSession, '/api/records/void', { resource: 'announcements', record_no }),
        });
        this.categories = this.createEditor('misCategoryEditor', 'categories', { onSaved: () => this.refreshCategories() });
        this.products = this.createEditor('misProductEditor', 'products', {
            renderers: {
                category_no: item => this.categoryNames.get(item.category_no) || item.category_no,
                is_active: item => item.is_active ? '已發布／啟用' : '草稿／停用',
            },
        });
    }

    async refreshCategories() {
        try {
            const items = await apiData('/api/admin/maintenance?resource=categories');
            this.categoryNames = new Map(items.map(item => [item.no, item.title]));
            this.products.updateOptions('category_no', items.map(item => ({ value: item.no, label: item.title + (item.is_active ? '' : '（停用）'), disabled: !item.is_active })));
            await this.products.reload();
        } catch (error) {
            this.products.listStatus.textContent = `商品分類載入失敗：${error.message}`;
        }
    }
}
