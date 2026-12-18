import { apiData } from "../api.js";

class PublicCatalogController {
    constructor() {
        this.initialized = false;
        this.loading = false;
    }

    init() {
        if (this.initialized) return;
        this.initialized = true;
        this.directory = document.getElementById('announcementDirectory');
        this.article = document.getElementById('announcementArticle');
        this.grid = document.getElementById('productGrid');
        this.filter = document.getElementById('productCategoryFilter');
        this.status = document.getElementById('catalogStatus');
        this.retry = document.getElementById('catalogRetry');
        this.linkTemplate = document.getElementById('announcementLinkTemplate');
        this.productTemplate = document.getElementById('publicProductTemplate');
        this.emptyTemplate = document.getElementById('catalogEmptyTemplate');
        this.directory.addEventListener('click', event => {
            const button = event.target.closest('[data-no]');
            if (button) this.showAnnouncement(button.dataset.no);
        });
        this.filter.addEventListener('change', () => this.renderProducts());
        this.retry.addEventListener('click', () => this.load());
    }

    async load() {
        this.init();
        if (this.loading) return;
        this.loading = true;
        this.retry.disabled = true;
        this.status.textContent = '正在載入公告與商品…';
        try {
            this.data = await apiData('/api/catalog/public');
            this.renderAnnouncements();
            this.renderCategories();
            this.renderProducts();
            this.status.textContent = '';
            this.retry.hidden = true;
        } catch (error) {
            this.status.textContent = `公告與商品載入失敗：${error.message}`;
            this.retry.hidden = false;
        } finally {
            this.retry.disabled = false;
            this.loading = false;
        }
    }

    emptyState(message) {
        const empty = this.emptyTemplate.content.cloneNode(true);
        empty.querySelector('p').textContent = message;
        return empty;
    }

    renderAnnouncements() {
        const fragment = document.createDocumentFragment();
        this.data.announcements.forEach(item => {
            const link = this.linkTemplate.content.cloneNode(true);
            const button = link.querySelector('button');
            button.dataset.no = item.no;
            button.textContent = item.title;
            fragment.append(link);
        });
        if (!this.data.announcements.length) fragment.append(this.emptyState('尚無公告'));
        this.directory.replaceChildren(fragment);
        this.showAnnouncement(this.data.announcements[0]?.no);
    }

    showAnnouncement(no) {
        const item = this.data.announcements.find(item => item.no === no);
        this.directory.querySelectorAll('button').forEach(button => {
            button.setAttribute('aria-current', String(button.dataset.no === no));
        });
        this.article.querySelector('[data-announcement-title]').textContent = item?.title || '';
        this.article.querySelector('[data-announcement-body]').textContent = item?.body || '目前沒有已發布的公告。';
    }

    renderCategories() {
        const selected = this.filter.value;
        this.filter.replaceChildren(new Option('全部商品分類', ''));
        this.data.categories.forEach(category => this.filter.add(new Option(category.title, category.no)));
        this.filter.value = selected;
        this.categoryNames = new Map(this.data.categories.map(category => [category.no, category.title]));
    }

    renderProduct(item) {
        const card = this.productTemplate.content.cloneNode(true);
        const image = card.querySelector('[data-product-image]');
        const imageStatus = card.querySelector('[data-product-image-status]');
        image.hidden = !item.image_file;
        imageStatus.hidden = Boolean(item.image_file);
        if (item.image_file) {
            image.alt = item.title;
            image.src = `/api/catalog/image?name=${encodeURIComponent(item.image_file)}`;
            image.addEventListener('error', () => {
                image.hidden = true;
                imageStatus.hidden = false;
                imageStatus.textContent = '商品圖片暫時無法顯示';
            }, { once: true });
        }
        card.querySelector('[data-product-category]').textContent = this.categoryNames.get(item.category_no) || '';
        card.querySelector('[data-product-title]').textContent = item.title;
        card.querySelector('[data-product-body]').textContent = item.body;
        card.querySelector('[data-product-price]').textContent = `單價 ${new Intl.NumberFormat('zh-TW', { maximumFractionDigits: 4 }).format(item.price)} 元`;
        return card;
    }

    renderProducts() {
        const items = this.data.products.filter(item => !this.filter.value || item.category_no === this.filter.value);
        const fragment = document.createDocumentFragment();
        items.forEach(item => fragment.append(this.renderProduct(item)));
        if (!items.length) fragment.append(this.emptyState('目前沒有已發布的商品。'));
        this.grid.replaceChildren(fragment);
    }
}

const publicCatalog = new PublicCatalogController();

export function loadPublicCatalog() {
    return publicCatalog.load();
}
