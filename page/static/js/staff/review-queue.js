import { TemplateView } from '../api/template-view.js';
import { apiData, bindImageFallbacks, jsonRequest } from '../api.js';

export class StaffReviewQueue {
    constructor() {
        this.view = new TemplateView();
        this.selectedEmployee = '';
        this.selectedCategory = '';
        this.items = [];
        this.people = document.getElementById('staffReviewPeople');
        this.filters = document.getElementById('staffReviewFilters');
        this.list = document.getElementById('staffReviewItems');
        this.status = document.getElementById('staffReviewStatus');
        this.bindEvents();
    }

    bindEvents() {
        this.people.addEventListener('click', event => {
            const button = event.target.closest('[data-employee]');
            if (!button || this.busy) return;
            this.selectedEmployee = button.dataset.employee;
            this.selectedCategory = '';
            this.render();
        });
        this.filters.addEventListener('click', event => {
            const button = event.target.closest('[data-category]');
            if (!button || this.busy) return;
            this.selectedCategory = button.dataset.category;
            this.render();
        });
        this.list.addEventListener('submit', event => this.review(event));
        this.list.addEventListener('click', event => {
            const button = event.target.closest('[data-finalize]');
            if (button) this.finalize(button);
        });
        document.getElementById('refreshStaffReview').addEventListener('click', () => this.load(this.session));
    }

    async load(session) {
        if (this.busy || !session) return;
        this.session = session;
        const version = this.version = (this.version || 0) + 1;
        this.status.textContent = '正在讀取待審事項…';
        try {
            const [items, staff] = await Promise.all([apiData('/api/admin/review-queue'), apiData('/api/admin/staff')]);
            if (version !== this.version) return false;
            this.items = items;
            this.staff = staff;
            this.render();
            this.status.textContent = `已讀取 ${items.length} 筆待審事項。`;
            return true;
        } catch (error) {
            if (version === this.version) this.status.textContent = `待審事項讀取失敗：${error.message}`;
            return false;
        }
    }

    request(path, payload) {
        return jsonRequest(path, payload, { csrf: this.session.csrf });
    }

    render() {
        this.renderPeople();
        this.renderFilters();
        const items = this.items.filter(item => (!this.selectedEmployee || item.submitted_by === this.selectedEmployee) && (!this.selectedCategory || item.category === this.selectedCategory));
        document.getElementById('staffReviewTitle').textContent = this.selectedCategory || '全部待審事項';
        document.getElementById('staffReviewCount').textContent = `${items.length} 筆`;
        this.list.replaceChildren();
        if (!items.length) this.list.append(this.view.create('staff-review'));
        for (const item of items) this.list.append(this.renderEvent(item));
    }

    renderPeople() {
        const counts = new Map();
        this.items.forEach(item => counts.set(item.submitted_by, (counts.get(item.submitted_by) || 0) + 1));
        this.view.replace(this.people, this.view.group(
            this.view.create('staff-review-7', { class: `staff-review-person ${this.selectedEmployee ? '' : 'active'}`, 'submissions-length': this.items.length }),
            this.view.list(this.staff.map(item => this.view.create('staff-review-8', {
                class: `staff-review-person ${this.selectedEmployee === item.employee_id ? 'active' : ''}`,
                'data-employee': item.employee_id,
                src: item.photo_file ? `static/staff/${encodeURIComponent(item.photo_file)}` : 'static/png/appicon.png',
                'item-employee_id': item.employee_id, 'item-display_name': item.display_name,
                'item-department': item.department, 'item-position': item.position,
                'employee_id-0': counts.get(item.employee_id) || 0,
            }))),
        ));
        bindImageFallbacks(this.people);
    }

    renderFilters() {
        const categories = [...new Set(this.items.map(item => item.category))];
        this.view.replace(this.filters, this.view.group(
            this.view.create('staff-review-5', { class: this.selectedCategory ? '' : 'active' }),
            this.view.list(categories.map(category => this.view.create('staff-review-6', { class: this.selectedCategory === category ? 'active' : '', 'data-category': category, category }))),
        ));
    }

    renderEvent(item) {
        const row = this.view.create('staff-review-event').firstElementChild;
        row.dataset.resource = item.resource;
        row.dataset.recordNo = item.record_no;
        row.querySelector('[data-review-title]').textContent = item.title;
        row.querySelector('[data-review-state]').textContent = item.status;
        row.querySelector('[data-review-number]').textContent = item.record_no;
        row.querySelector('[data-review-body]').textContent = item.body;
        row.querySelector('[data-review-author]').textContent = `發表者：${item.submitted_by_name || item.submitted_by || '未記錄／官網訪客'}`;
        row.querySelector('[data-review-time]').textContent = item.voided_at ? `作廢時間：${item.voided_at}` : item.submitted_at || '';
        row.querySelector('[data-review-form]').hidden = Boolean(item.is_void || item.resource !== 'operations');
        row.querySelector('[data-finalize-controls]').hidden = !item.is_void;
        const history = row.querySelector('[data-review-history]');
        this.view.replace(history, this.view.list((item.activities || []).map(activity => this.view.create('staff-review-3', {
            'actor_role-admin': activity.actor_role === 'admin' ? '管理員' : '員工',
            'message-p': activity.message ? this.view.create('staff-review-2', { 'activity-message': activity.message }) : '',
            'activity-created_at': activity.created_at,
        }))));
        return row;
    }

    setBusy(busy) {
        this.busy = busy;
        if (busy) this.version = (this.version || 0) + 1;
        document.getElementById('staffReviewPanel').querySelectorAll('button,textarea').forEach(control => { control.disabled = busy; });
    }

    async review(event) {
        const form = event.target.closest('[data-review-form]');
        if (!form || this.busy) return;
        event.preventDefault();
        const card = form.closest('[data-record-no]');
        await this.perform(card, () => this.request('/api/admin/submission/review', { id: card.dataset.recordNo, status: event.submitter.value, message: form.elements.message.value }), '日報審核已儲存');
    }

    async finalize(button) {
        if (this.busy) return;
        const card = button.closest('[data-record-no]');
        const action = button.dataset.finalize;
        const title = action === 'delete' ? '永久刪除' : '永久封存';
        if (!confirm(`確認${title} ${card.dataset.recordNo}？此操作不可逆，封存後也不能再編輯、刪除或還原。`)) return;
        await this.perform(card, () => this.request('/api/admin/records/finalize', { resource: card.dataset.resource, record_no: card.dataset.recordNo, action, confirmed: true }), `${title}已完成`);
    }

    async perform(card, action, message) {
        this.setBusy(true);
        let saved = false;
        try { await action(); saved = true; }
        catch (error) { card.querySelector('[data-review-result]').textContent = error.message; }
        finally { this.setBusy(false); }
        if (saved) {
            const refreshed = await this.load(this.session);
            this.status.textContent = refreshed ? `${message}。` : `${message}；清單讀取失敗，請重新整理確認。`;
        }
    }
}
