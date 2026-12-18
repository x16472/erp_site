import { TemplateView } from "./api/template-view.js";
const view = new TemplateView();

import {
    apiData, bindImageFallbacks, formatNumber
}
    from './api.js';
import { ContactForm } from "./index/contact-form.js";
import { loadPublicCatalog } from "./index/public-catalog.js";
import { PublicQuickMenu } from './index/quick-menu.js';
class IndexController {
    constructor() {
        this.initialized = false;
        this.overviewLoaded = false;
        this.closeMenu = this.closeMenu.bind(this);
        this.renderStaff = this.renderStaff.bind(this);
        this.loadStaff = this.loadStaff.bind(this);
    }

    init() {
        const controller = this;
        if (this.initialized) return;
        this.initialized = true;
        controller.menuButton = document.querySelector('#menuButton');
        controller.publicNav = document.querySelector('#publicNav');
        controller.heroTitle = document.querySelector('#heroTitle');
        controller.heroSubtitle = document.querySelector('#heroSubtitle');
        controller.announcement = document.querySelector('#announcement');
        controller.publicStats = document.querySelector('#campus');
        controller.staffGrid = document.querySelector('#staffGrid');
        controller.departmentFilter = document.querySelector('#departmentFilter');
        controller.teamCount = document.querySelector('#teamCount');
        controller.menuButton.onclick = () => {
            const open = controller.publicNav.classList.toggle('open');
            controller.menuButton.setAttribute('aria-expanded', String(open));
        };
        controller.publicNav.addEventListener('click', event => {
            if (event.target.closest('a')) controller.closeMenu();
        });
        document.addEventListener('keydown', event => {
            if (event.key === 'Escape' && controller.publicNav.classList.contains('open')) {
                controller.closeMenu();
                controller.menuButton.focus();
            }
        });
        controller.refreshOverview();
        ContactForm.init();
        loadPublicCatalog();
        apiData('/api/staff/departments').then(items => {
            controller.departmentFilter.replaceChildren(new Option('全部部門', ''));
            items.forEach(item => controller.departmentFilter.add(new Option(`${item.department}（${item.staff_count}）`, item.department)));
            controller.loadStaff()
        }).catch(error => {
            controller.departmentFilter.disabled = true;
            view.replace(controller.staffGrid, view.create('index-init', { "error-message": error.message }))
        });
        controller.departmentFilter.onchange = controller.loadStaff;
        new PublicQuickMenu(document.getElementById('publicQuickTools')).init();
        controller.startOverviewRefresh();
    }

    startOverviewRefresh() {
        const refresh = () => {
            if (!document.hidden) this.refreshOverview();
        };
        const start = () => {
            clearInterval(this.overviewTimer);
            this.overviewTimer = setInterval(refresh, 15000);
        };
        start();
        window.addEventListener('focus', refresh);
        document.addEventListener('visibilitychange', refresh);
        window.addEventListener('pagehide', () => clearInterval(this.overviewTimer));
        window.addEventListener('pageshow', event => {
            if (event.persisted) { start(); refresh(); }
        });
    }

    async refreshOverview() {
        if (this.overviewPending) return;
        this.overviewPending = true;
        try {
            const data = await apiData('/api/public', { cache: 'no-store' });
            this.renderOverview(data);
            this.overviewLoaded = true;
            this.publicStats.removeAttribute('data-stale');
            this.publicStats.title = '顯示目前公開的公告與商品，每 15 秒更新。';
        } catch (error) {
            if (!this.overviewLoaded) {
                this.announcement.textContent = error.message;
                view.replace(this.publicStats, view.create('index-init-2'));
            }
            this.publicStats.dataset.stale = 'true';
            this.publicStats.title = '統計更新失敗，保留上次資料並自動重試。';
        } finally { this.overviewPending = false; }
    }

    renderOverview(data) {
        document.body.dataset.theme = data.settings.theme;
        this.heroTitle.textContent = data.settings.hero_title;
        this.heroSubtitle.textContent = data.settings.hero_subtitle;
        this.announcement.textContent = data.settings.announcement;
        view.replace(this.publicStats, view.list(data.stats.map(item => view.create('index-init-3', {
            'item-value': formatNumber(item.value), 'item-label': item.label,
        }))));
    }

    closeMenu() {
        const controller = this;
        controller.publicNav.classList.remove('open');
        controller.menuButton.setAttribute('aria-expanded', 'false');
    }

    renderStaff(staff) {
        const controller = this;
        controller.teamCount.textContent = `共 ${staff.length} 位夥伴`;
        view.replace(controller.staffGrid, view.list(staff.map(item =>
            view.create('index-render-staff-2', {
                "src": (item.photo_file ?
                `static/staff/${encodeURIComponent(item.photo_file)}` : 'static/png/appicon.png'),
                "alt": (item.display_name),
                "item-department": item.department,
                "item-display_name": item.display_name,
                "item-position": item.position,
                "item-traits": item.traits || '以專業支援共同體營運',
            })), '') || view.create('index-render-staff'));
        bindImageFallbacks(controller.staffGrid)
    }

    async loadStaff() {
        const controller = this;
        view.replace(controller.staffGrid, view.create('index-load-staff-2'));
        try {
            controller.renderStaff(await apiData(`/api/staff/public?department=${encodeURIComponent(controller.departmentFilter.value)}`))
        } catch (error) {
            view.replace(controller.staffGrid, view.create('index-load-staff', { "error-message": error.message }))
        }
    }
}

export const IndexPage = new IndexController();
