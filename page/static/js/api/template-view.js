export class TemplateView {
    constructor(root = document) {
        this.root = root;
    }

    create(id, values = {}) {
        const template = this.root.getElementById(id);
        if (!(template instanceof HTMLTemplateElement)) throw new Error(`找不到 HTML 範本：${id}`);
        const fragment = template.content.cloneNode(true);
        this.bindAttributes(fragment, values);
        this.bindSlots(fragment, values);
        const svg = fragment.querySelector('[data-template-svg]');
        if (svg) return this.group([...svg.childNodes]);
        return fragment;
    }

    bindAttributes(fragment, values) {
        const booleanProperties = {
            checked: 'checked', selected: 'selected', disabled: 'disabled', open: 'open',
            readonly: 'readOnly', multiple: 'multiple', required: 'required', hidden: 'hidden',
        };
        fragment.querySelectorAll('*').forEach(element => {
            [...element.attributes].filter(attribute => attribute.name.startsWith('data-bind-')).forEach(attribute => {
                const name = attribute.name.slice('data-bind-'.length);
                const value = values[attribute.value];
                if (booleanProperties[name]) {
                    element[booleanProperties[name]] = Boolean(value);
                    element.toggleAttribute(name, Boolean(value));
                } else {
                    element.setAttribute(name, String(value ?? ''));
                    if (name === 'value' && 'value' in element) {
                        element.value = value ?? '';
                        if (element instanceof HTMLTextAreaElement) element.textContent = value ?? '';
                    }
                }
                element.removeAttribute(attribute.name);
            });
        });
    }

    bindSlots(fragment, values) {
        const walker = document.createTreeWalker(fragment, NodeFilter.SHOW_COMMENT);
        const slots = [];
        while (walker.nextNode()) {
            const node = walker.currentNode;
            if (node.data.startsWith('slot:')) slots.push(node);
        }
        slots.forEach(slot => {
            const content = document.createDocumentFragment();
            this.append(content, values[slot.data.slice('slot:'.length)]);
            slot.replaceWith(content);
        });
    }

    append(target, value) {
        if (value === null || value === undefined || value === false) return;
        if (Array.isArray(value)) value.forEach(item => this.append(target, item));
        // 複製節點，讓同一組選項或片段可安全用於多個表單。
        else if (value instanceof Node) target.append(value.cloneNode(true));
        else target.append(document.createTextNode(String(value)));
    }

    list(values, separator = '') {
        if (!values.length) return null;
        const fragment = document.createDocumentFragment();
        values.forEach((value, index) => {
            if (index && separator) this.append(fragment, separator);
            this.append(fragment, value);
        });
        return fragment;
    }

    group(...values) {
        const fragment = document.createDocumentFragment();
        this.append(fragment, values);
        return fragment;
    }

    replace(target, value) {
        target.replaceChildren(this.group(value));
    }
}
