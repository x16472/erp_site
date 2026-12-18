import { TemplateView } from "../api/template-view.js";
const view = new TemplateView();

import { apiData } from "../api.js";

export class ManualReader {
    constructor(root, request = apiData) {
        this.root = root;
        this.request = request;
        this.documents = [];
        this.loaded = false;
        this.requestVersion = 0;
        this.list = root.querySelector('[data-manual-list]');
        this.reader = root.querySelector('[data-manual-reader]');
        this.search = root.querySelector('[data-manual-search]');
        this.category = root.querySelector('[data-manual-category]');
        this.status = root.querySelector('[data-manual-status]');
        this.sections = root.querySelector('[data-manual-sections]');
        this.toc = root.querySelector('[data-manual-toc]');
    }

    init() {
        this.search.addEventListener('input', () => this.renderList());
        this.category.addEventListener('change', () => this.renderList());
        this.root.querySelector('[data-manual-refresh]').addEventListener('click', () => this.load(true));
        this.root.querySelector('[data-manual-back]').addEventListener('click', () => this.showList());
        this.list.addEventListener('click', event => {
            const button = event.target.closest('[data-manual-id]');
            if (button) this.open(button.dataset.manualId);
        });
        this.toc.addEventListener('click', event => {
            const button = event.target.closest('[data-manual-section]');
            if (!button) return;
            const section = this.sections.children[Number(button.dataset.manualSection)];
            if (!section) return;
            section.open = true;
            section.scrollIntoView({ block: 'start', behavior: 'smooth' });
            section.querySelector('summary').focus();
        });
    }

    async load(force = false) {
        if (this.loaded && !force) return;
        const version = ++this.requestVersion;
        this.showList(false);
        this.status.textContent = '正在讀取 SOP 文件…';
        try {
            const documents = await this.request('/api/manuals');
            if (version !== this.requestVersion) return;
            this.documents = documents;
            this.loaded = true;
            const selectedCategory = this.category.value;
            this.category.replaceChildren(new Option('全部分類', ''));
            [...new Set(documents.map(item => item.category).filter(Boolean))].forEach(category => {
                this.category.add(new Option(category, category));
            });
            if ([...this.category.options].some(option => option.value === selectedCategory)) {
                this.category.value = selectedCategory;
            }
            this.status.textContent = `已載入 ${documents.length} 份 SOP 文件。`;
            this.renderList();
        } catch (error) {
            if (version !== this.requestVersion) return;
            this.status.textContent = `讀取失敗：${error.message}；可按「重新讀取」重試。`;
            if (!this.loaded) view.replace(this.list, view.create('manual-load'));
        }
    }

    renderList() {
        const keyword = this.search.value.trim().toLocaleLowerCase('zh-TW');
        const documents = this.documents.filter(item =>
            (!this.category.value || item.category === this.category.value)
            && (!keyword || `${item.title} ${item.category} ${item.file_name}`.toLocaleLowerCase('zh-TW').includes(keyword)));
        view.replace(this.list, view.list(documents.map(item => view.create('manual-render-list-2', {
            "data-manual-id": (item.id),
            "item-category": item.category || '未分類',
            "item-title": item.title,
            "section_count-0": Number(item.section_count) || 0,
            "item-file_name": item.file_name,
        })), '') || view.create('manual-render-list'));
    }

    showList(cancelRequest = true) {
        if (cancelRequest) this.requestVersion += 1;
        this.reader.hidden = true;
        this.list.hidden = false;
    }

    async open(id) {
        const version = ++this.requestVersion;
        this.reader.hidden = false;
        this.list.hidden = true;
        this.root.querySelector('[data-manual-title]').textContent = '正在讀取文件…';
        this.root.querySelector('[data-manual-meta]').textContent = '';
        this.toc.replaceChildren();
        this.sections.textContent = '';
        try {
            const document = await this.request(`/api/manuals/document?id=${encodeURIComponent(id)}`);
            if (version !== this.requestVersion) return;
            this.root.querySelector('[data-manual-title]').textContent = document.title;
            this.root.querySelector('[data-manual-meta]').textContent = `${document.category || '未分類'} · ${document.file_name}`;
            const sections = document.sections || [];
            view.replace(this.toc, view.list(sections.map((section, index) =>
                view.create('manual-open-3', { "data-manual-section": (index), "index-1": section.heading || `章節 ${index + 1}` })), ''));
            view.replace(this.sections, view.list(sections.map((section, index) => view.create('manual-open-2', {
                "open": Boolean(index === 0 ? 'open' : ''),
                "index-1": section.heading || `章節 ${index + 1}`,
                "section-content": section.content,
            })), '') || view.create('manual-open'));
        } catch (error) {
            if (version !== this.requestVersion) return;
            this.root.querySelector('[data-manual-title]').textContent = '文件讀取失敗';
            this.sections.textContent = `${error.message}；請返回目錄後重試。`;
        }
    }
}
