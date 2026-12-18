import { jsonRequest } from "../api.js";

export class RecordEditor {
    constructor(root, config) {
        this.root = root;
        this.config = config;
        this.key = root.dataset.recordKey;
        this.current = null;
        this.items = [];
        this.busy = false;
        this.page = 1;
        this.requestVersion = 0;
        this.selectionVersion = 0;
        this.previewUrl = '';
        this.bindElements();
        this.bindEvents();
        this.resetDetail();
    }

    bindElements() {
        const find = selector => this.root.querySelector(selector);
        this.form = find('.record-detail-pane');
        this.filters = find('.record-filters');
        this.fieldset = find('.record-fields');
        this.controls = [...this.fieldset.querySelectorAll('[name]')];
        this.rows = find('[data-records]');
        this.rowTemplate = find('[data-record-row]');
        this.emptyTemplate = find('[data-empty-row]');
        this.status = find('[data-status]');
        this.listStatus = find('[data-list-status]');
        this.mode = find('[data-mode]');
        this.keyControl = find('[data-key]');
        this.newButton = find('[data-new]');
        this.refreshButton = find('[data-refresh]');
        this.saveButton = find('[data-save]');
        this.deleteButton = find('[data-delete]');
        this.voidButton = find('[data-void]');
        this.previousButton = find('[data-prev]');
        this.nextButton = find('[data-next]');
        this.pager = find('[data-pager]');
        this.pageLabel = find('[data-page]');
        this.imageControl = this.form.elements.namedItem('image');
        this.imagePreview = find('.record-image');
    }

    bindEvents() {
        this.newButton.addEventListener('click', () => {
            if (this.busy) return;
            this.resetDetail();
            this.controls.find(control => control.type !== 'checkbox')?.focus();
        });
        this.refreshButton.addEventListener('click', () => this.reload());
        this.rows.addEventListener('click', event => {
            const button = event.target.closest('[data-open]');
            if (!button || this.busy) return;
            const item = this.items.find(item => String(item[this.key]) === button.dataset.open);
            if (item) this.selectRecord(item);
        });
        this.filters.addEventListener('submit', event => {
            event.preventDefault();
            if (this.busy) return;
            this.page = 1;
            this.reload();
        });
        this.filters.addEventListener('reset', () => setTimeout(() => {
            if (this.busy) return;
            this.page = 1;
            this.reload();
        }, 0));
        this.previousButton.addEventListener('click', () => this.changePage(-1));
        this.nextButton.addEventListener('click', () => this.changePage(1));
        this.form.addEventListener('submit', event => this.submit(event));
        this.deleteButton.addEventListener('click', () => this.deleteRecord());
        this.voidButton?.addEventListener('click', () => this.voidRecord());
        this.imageControl?.addEventListener('change', () => this.previewImage());
        window.addEventListener('pagehide', () => this.releasePreview());
    }

    allowed(name, fallback = false) {
        const permission = this.config[name] ?? fallback;
        return typeof permission === 'function' ? Boolean(permission(this.current)) : Boolean(permission);
    }

    canSave() {
        if (this.current?.is_void || this.current?.is_archived) return false;
        return this.current ? this.allowed('canEdit') : this.allowed('canCreate', true);
    }

    updatePermissions() {
        const readOnly = !this.canSave();
        this.fieldset.disabled = this.busy || readOnly;
        this.saveButton.hidden = readOnly;
        this.saveButton.disabled = this.busy;
        this.deleteButton.hidden = !this.current || this.current.is_archived || !this.config.remove || !this.allowed('canDelete', this.config.canEdit);
        this.deleteButton.disabled = this.busy;
        if (this.voidButton) {
            this.voidButton.hidden = !this.current || this.current.is_void || this.current.is_archived || !this.allowed('canVoid');
            this.voidButton.disabled = this.busy;
        }
        this.newButton.hidden = !this.allowed('canCreate', true);
        this.newButton.disabled = this.refreshButton.disabled = this.busy;
        this.filters.querySelectorAll('input, select, button').forEach(control => {
            control.disabled = this.busy;
        });
        this.previousButton.disabled = this.busy || this.page <= 1;
        this.nextButton.disabled = this.busy || !this.hasNextPage;
        this.rows.querySelectorAll('button').forEach(button => { button.disabled = this.busy; });
        this.saveButton.textContent = this.current ? '儲存修改' : '新增資料';
        this.mode.textContent = this.current?.is_archived ? '已永久封存' : this.current?.is_void ? '已作廢，等待管理員處置' : this.current ? (readOnly ? '唯讀明細' : '編輯資料') : readOnly ? '唯讀' : '新增資料';
        const author = this.root.querySelector('[data-record-author]');
        if (author) author.textContent = this.current ? `發表者：${this.current.created_by_name || this.current.submitted_by_name || this.current.created_by || this.current.submitted_by || '未記錄'}` : '';
    }

    createRequestId() {
        const bytes = crypto.getRandomValues(new Uint8Array(16));
        bytes[6] = (bytes[6] & 15) | 64;
        bytes[8] = (bytes[8] & 63) | 128;
        const hex = [...bytes].map(value => value.toString(16).padStart(2, '0')).join('');
        return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
    }

    resetDetail(item = null) {
        this.current = item;
        this.draftRequestId = this.createRequestId();
        this.form.reset();
        this.releasePreview();
        this.keyControl.value = item?.[this.key] || '';
        this.controls.forEach(control => {
            if (control.type === 'file') return;
            const fallback = this.config.defaults?.[control.name];
            const value = item?.[control.name] ?? (typeof fallback === 'function' ? fallback() : fallback);
            if (control.type === 'checkbox') control.checked = Boolean(value ?? control.defaultChecked);
            else if (value !== undefined) control.value = value;
        });
        this.showImage(this.currentImageUrl());
        this.status.textContent = '';
        this.config.onSelect?.(item, this);
        this.markSelection();
        this.updatePermissions();
    }

    updateOptions(name, options) {
        for (const target of [this.form, this.filters]) {
            const select = target.elements.namedItem(name);
            if (select?.tagName !== 'SELECT') continue;
            const selected = select.value;
            select.replaceChildren(new Option(target === this.filters ? '全部' : '請選擇', ''));
            options.forEach(option => {
                const entry = new Option(option.label ?? option, option.value ?? option);
                entry.disabled = Boolean(option.disabled && target === this.form);
                select.add(entry);
            });
            select.value = selected;
        }
    }

    filterValues() {
        return Object.fromEntries([...this.filters.elements].filter(control => control.name).map(control => [control.name, control.value]));
    }

    filterItems(values) {
        if (this.config.serverPaging) return this.items;
        const search = (values.search || '').trim().toLocaleLowerCase('zh-TW');
        const columns = [...this.rowTemplate.content.querySelectorAll('[data-column]')].map(cell => cell.dataset.column);
        return this.items.filter(item => {
            const text = [item[this.key], ...columns.map(name => this.columnValue(item, name)), item.note, item.body].join(' ').toLocaleLowerCase('zh-TW');
            if (search && !text.includes(search)) return false;
            return Object.entries(values).every(([name, value]) => {
                if (!value || name === 'search') return true;
                if (name === 'from') return item.date >= value;
                if (name === 'to') return item.date <= value;
                return String(item[name]) === value;
            });
        });
    }

    columnValue(item, name) {
        return this.config.renderers?.[name] ? this.config.renderers[name](item) : item[name];
    }

    renderRows(items) {
        const fragment = document.createDocumentFragment();
        items.forEach(item => {
            const row = this.rowTemplate.content.cloneNode(true);
            row.querySelector('tr').dataset.row = item[this.key];
            row.querySelectorAll('[data-column]').forEach(cell => {
                cell.textContent = this.columnValue(item, cell.dataset.column) ?? '';
            });
            row.querySelector('[data-open]').dataset.open = item[this.key];
            fragment.append(row);
        });
        if (!items.length) fragment.append(this.emptyTemplate.content.cloneNode(true));
        this.rows.replaceChildren(fragment);
        this.markSelection();
    }

    markSelection() {
        this.rows.querySelectorAll('[data-row]').forEach(row => {
            const selected = row.dataset.row === String(this.current?.[this.key]);
            row.classList.toggle('selected', selected);
            row.querySelector('[data-open]').setAttribute('aria-expanded', String(selected));
        });
    }

    async reload(selectedKey = this.current?.[this.key]) {
        const version = ++this.requestVersion;
        const values = this.filterValues();
        this.listStatus.textContent = '正在讀取…';
        this.rows.setAttribute('aria-busy', 'true');
        try {
            if (values.from && values.to && values.from > values.to) throw new Error('起始日期不得晚於結束日期');
            const response = await this.config.load({ ...values, page: this.page });
            if (version !== this.requestVersion) return false;
            this.items = Array.isArray(response) ? response : response.items;
            if (!Array.isArray(response) && !this.items.length && this.page > 1) {
                this.page -= 1;
                return await this.reload(selectedKey);
            }
            const shown = this.filterItems(values);
            this.renderRows(shown);
            this.listStatus.textContent = `共 ${response.total ?? shown.length} 筆；最後讀取 ${new Date().toLocaleTimeString('zh-TW')}`;
            this.pager.hidden = !this.config.serverPaging;
            this.pageLabel.textContent = `第 ${this.page} 頁`;
            this.hasNextPage = this.page * (response.page_size || 30) < response.total;
            this.updatePermissions();
            if (selectedKey) {
                const selected = this.items.find(item => item[this.key] === selectedKey);
                if (selected) await this.selectRecord(selected);
                else this.resetDetail();
            }
            return true;
        } catch (error) {
            if (version === this.requestVersion) this.listStatus.textContent = `讀取失敗：${error.message}；請按重新整理重試。`;
            return false;
        } finally {
            if (version === this.requestVersion) this.rows.setAttribute('aria-busy', 'false');
        }
    }

    async selectRecord(item) {
        if (this.busy) return;
        if (!this.config.detail) {
            this.resetDetail(item);
            return;
        }
        const selection = ++this.selectionVersion;
        const request = this.requestVersion;
        this.busy = true;
        this.updatePermissions();
        try {
            const detail = await this.config.detail(item[this.key]);
            if (selection === this.selectionVersion && request === this.requestVersion) this.resetDetail(detail);
        } catch (error) {
            if (selection === this.selectionVersion && request === this.requestVersion) {
                this.resetDetail();
                this.status.textContent = `明細讀取失敗：${error.message}`;
            }
        } finally {
            this.busy = false;
            this.updatePermissions();
        }
    }

    changePage(change) {
        if (this.busy) return;
        this.page = Math.max(1, this.page + change);
        this.reload();
    }

    releasePreview() {
        if (this.previewUrl) URL.revokeObjectURL(this.previewUrl);
        this.previewUrl = '';
    }

    currentImageUrl() {
        return this.current?.image_file ? `/api/catalog/image?name=${encodeURIComponent(this.current.image_file)}` : '';
    }

    showImage(url) {
        if (!this.imagePreview) return;
        this.imagePreview.hidden = !url;
        if (url) this.imagePreview.src = url;
        else this.imagePreview.removeAttribute('src');
    }

    previewImage() {
        const file = this.imageControl.files[0];
        this.releasePreview();
        if (file && (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024)) {
            this.status.textContent = '圖片只接受 JPEG、PNG、WebP，最大 5 MB。';
            this.imageControl.value = '';
        } else if (file) this.previewUrl = URL.createObjectURL(file);
        this.showImage(this.previewUrl || this.currentImageUrl());
    }

    readImage(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve({ data: reader.result });
            reader.onerror = () => reject(new Error('圖片讀取失敗'));
            reader.readAsDataURL(file);
        });
    }

    async serialize() {
        const payload = Object.fromEntries(this.controls.filter(control => control.type !== 'file').map(control => [control.name, control.type === 'checkbox' ? control.checked : control.value]));
        payload[this.key] = this.current?.[this.key] || '';
        if (!this.current) payload.request_id = this.draftRequestId;
        const image = this.imageControl?.files[0];
        if (image) payload.image = await this.readImage(image);
        return payload;
    }

    async submit(event) {
        event.preventDefault();
        if (this.busy || !this.canSave()) return;
        this.busy = true;
        this.updatePermissions();
        this.status.textContent = '儲存中…';
        let saved;
        try { saved = await this.config.save(await this.serialize()); }
        catch (error) { this.status.textContent = `儲存失敗：${error.message}`; }
        finally {
            this.busy = false;
            this.updatePermissions();
        }
        if (saved) await this.afterWrite(saved[this.key], '資料已儲存');
    }

    async deleteRecord() {
        if (this.busy || !this.current || this.current.is_archived || !this.config.remove || !this.allowed('canDelete', this.config.canEdit)) return;
        if (!confirm(`確定刪除 ${this.current[this.key]}？刪除後無法復原。`)) return;
        this.busy = true;
        this.updatePermissions();
        let deleted = false;
        try {
            await this.config.remove(this.current[this.key]);
            deleted = true;
        } catch (error) { this.status.textContent = `刪除失敗：${error.message}`; }
        finally {
            this.busy = false;
            this.updatePermissions();
        }
        if (deleted) await this.afterWrite(undefined, '資料已刪除');
    }

    async voidRecord() {
        if (this.busy || !this.current || this.current.is_void || this.current.is_archived || !this.allowed('canVoid')) return;
        const key = this.current[this.key];
        if (!confirm(`確定作廢 ${key}？內容將鎖定並送交管理員決定永久刪除或封存。`)) return;
        this.busy = true;
        this.updatePermissions();
        let saved = false;
        try {
            await this.config.void(key);
            saved = true;
        } catch (error) { this.status.textContent = `作廢失敗：${error.message}`; }
        finally {
            this.busy = false;
            this.updatePermissions();
        }
        if (saved) await this.afterWrite(key, '資料已作廢，等待管理員處置');
    }

    async afterWrite(selectedKey, message) {
        // 寫入成功後，清單刷新失敗不能改報為寫入失敗。
        this.resetDetail();
        const refreshed = await this.reload(selectedKey);
        this.status.textContent = refreshed ? `${message}。` : `${message}；清單更新失敗，請重新整理確認。`;
        try { await this.config.onSaved?.(); }
        catch (error) { this.status.textContent = `${message}；關聯清單更新失敗：${error.message}`; }
    }
}

export function employeeRequest(session, path, payload) {
    return jsonRequest(path, payload, { csrf: session.csrf });
}
