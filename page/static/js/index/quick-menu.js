export class PublicQuickMenu {
    constructor(root) {
        this.root = root;
        this.toggle = root.querySelector('#publicQuickToggle');
        this.menu = root.querySelector('#publicQuickMenu');
    }

    init() {
        this.toggle.addEventListener('click', () => this.setOpen(this.menu.hidden));
        this.root.querySelector('[data-public-top]').addEventListener('click', () => {
            this.setOpen(false);
            window.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
        });
        this.menu.addEventListener('click', event => {
            if (event.target.closest('a')) this.setOpen(false);
        });
        document.addEventListener('click', event => {
            if (!this.root.contains(event.target)) this.setOpen(false);
        });
        document.addEventListener('keydown', event => {
            if (event.key === 'Escape' && !this.menu.hidden) {
                this.setOpen(false);
                this.toggle.focus();
            }
        });
    }

    setOpen(open) {
        this.menu.hidden = !open;
        this.toggle.setAttribute('aria-expanded', String(open));
    }
}
