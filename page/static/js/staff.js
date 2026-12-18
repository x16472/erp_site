import { TemplateView } from "./api/template-view.js";
const view = new TemplateView();

import { bindTabs } from './panel.js';
import { StaffReviewQueue } from './staff/review-queue.js';
import { apiData, bindAdminAccess, bindImageFallbacks } from './api.js';

class StaffController {
    constructor() {
        this.initialized = false;
        this.showLogin = this.showLogin.bind(this);
        this.photoUrl = this.photoUrl.bind(this);
        this.visibleStaff = this.visibleStaff.bind(this);
        this.renderOrganization = this.renderOrganization.bind(this);
        this.renderStaff = this.renderStaff.bind(this);
        this.loadStaff = this.loadStaff.bind(this);
        this.renderDepartments = this.renderDepartments.bind(this);
        this.loadDepartments = this.loadDepartments.bind(this);
        this.showConsole = this.showConsole.bind(this);
        this.loadAttendance = this.loadAttendance.bind(this);
        this.resetStaffForm = this.resetStaffForm.bind(this);
        this.selectStaff = this.selectStaff.bind(this);
        this.deactivateStaff = this.deactivateStaff.bind(this);
    }

    init() {
        const controller = this;
        if (this.initialized) return;
        this.initialized = true;
        controller.request = (path, options = {}) => apiData(path, options, '操作失敗');
        controller.apiState = document.querySelector('#apiState');
        controller.loginShell = document.querySelector('#loginShell');
        controller.staffConsole = document.querySelector('#staffConsole');
        controller.loginForm = document.querySelector('#loginForm');
        controller.loginStatus = document.querySelector('#loginStatus');
        controller.adminName = document.querySelector('#adminName');
        controller.logoutButton = document.querySelector('#logoutButton');
        controller.staffForm = document.querySelector('#staffForm');
        controller.staffList = document.querySelector('#staffList');
        controller.staffStatus = document.querySelector('#staffStatus');
        controller.staffPhoto = document.querySelector('#staffPhoto');
        controller.photoPreview = document.querySelector('#photoPreview');
        controller.resetStaff = document.querySelector('#resetStaff');
        controller.addStaff = document.querySelector('#addStaff');
        controller.disableCurrentStaff = document.querySelector('#disableCurrentStaff');
        controller.staffSearch = document.querySelector('#staffSearch');
        controller.staffDirectoryTitle = document.querySelector('#staffDirectoryTitle');
        controller.staffEditingLabel = document.querySelector('#staffEditingLabel');
        controller.organizationTree = document.querySelector('#organizationTree');
        controller.organizationSummary = document.querySelector('#organizationSummary');
        controller.includeInactiveStaff = document.querySelector('#includeInactiveStaff');
        controller.expandOrganization = document.querySelector('#expandOrganization');
        controller.collapseOrganization = document.querySelector('#collapseOrganization');
        controller.filterForm = document.querySelector('#filterForm');
        controller.employeeFilter = document.querySelector('#employeeFilter');
        controller.attendanceBody = document.querySelector('#attendanceBody');
        controller.recordCount = document.querySelector('#recordCount');
        controller.clockInCount = document.querySelector('#clockInCount');
        controller.clockOutCount = document.querySelector('#clockOutCount');
        controller.staffTabs = document.querySelector('#staffTabs');
        controller.staffDepartment = document.querySelector('#staffDepartment');
        controller.departmentForm = document.querySelector('#departmentForm');
        controller.departmentList = document.querySelector('#departmentList');
        controller.departmentStatus = document.querySelector('#departmentStatus');
        controller.resetDepartment = document.querySelector('#resetDepartment');
        controller.reviewQueue = new StaffReviewQueue();
        controller.csrf = '';
        controller.staffItems = [];
        controller.departmentItems = [];
        controller.previewUrl = '';
        controller.selectedEmployeeId = '';
        controller.selectedDepartment = '';
        controller.staffSearchTerm = '';
        controller.readPhoto = file => new Promise((resolve, reject) => {
            const reader = new FileReader(); reader.onload = () => resolve({
                name: file.name, type: file.type, data: reader.result
            });
            reader.onerror = () => reject(new Error('照片讀取失敗'));
            reader.readAsDataURL(file)
        });
        controller.focusingInvalid = false;
        controller.staffForm.addEventListener('invalid', event => {
            if (controller.focusingInvalid) return;
            controller.focusingInvalid = true;
            event.target.focus();
            controller.staffStatus.className = 'error-note';
            controller.staffStatus.textContent = `請完成必填欄位：${event.target.closest('.field')?.querySelector('span')?.textContent || '員工資料'}`;
            setTimeout(() => { controller.focusingInvalid = false }, 0)
        }, true);
        controller.staffPhoto.onchange = () => {
            if (controller.previewUrl) URL.revokeObjectURL(controller.previewUrl);
            const file = controller.staffPhoto.files[0];
            controller.previewUrl = file ? URL.createObjectURL(file) : '';
            controller.photoPreview.src = controller.previewUrl || 'static/png/appicon.png'
        };
        controller.staffList.onclick = event => {
            const row = event.target.closest('[data-select]');
            if (row) controller.selectStaff(row.dataset.select)
        };
        controller.staffList.onkeydown = event => {
            if (event.key !== 'Enter' && event.key !== ' ') return;
            const row = event.target.closest('[data-select]');
            if (row) { event.preventDefault(); controller.selectStaff(row.dataset.select) }
        };
        controller.organizationTree.onclick = event => {
            const node = event.target.closest('[data-department]');
            if (!node) return;
            controller.selectedDepartment = node.dataset.department;
            controller.renderStaff()
        };
        controller.staffSearch.oninput = () => {
            controller.staffSearchTerm = controller.staffSearch.value.trim();
            controller.renderStaff()
        };
        controller.includeInactiveStaff.onchange = controller.renderStaff;
        controller.expandOrganization.onclick = () => controller.organizationTree.classList.remove('collapsed');
        controller.collapseOrganization.onclick = () => controller.organizationTree.classList.add('collapsed');
        controller.addStaff.onclick = () => {
            controller.resetStaffForm();
            controller.staffForm.elements.employee_id.focus();
            controller.staffForm.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
        };
        controller.disableCurrentStaff.onclick = () => controller.deactivateStaff(controller.selectedEmployeeId);
        controller.staffForm.onsubmit = async event => {
            event.preventDefault();
            const submitter = event.submitter;
            submitter.disabled = true;
            controller.staffStatus.className = '';
            controller.staffStatus.textContent = '正在驗證並儲存…';
            try {
                const formData = new FormData(controller.staffForm),
                    file = formData.get('photo');
                formData.delete('photo');
                const payload = Object.fromEntries(formData);
                if (file && file.size) payload.photo = await controller.readPhoto(file);
                await controller.request('/api/admin/staff', {
                    method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': controller.csrf }, body: JSON.stringify(payload)
                });
                await controller.loadStaff();
                controller.resetStaffForm();
                controller.staffStatus.className = 'success-note';
                controller.staffStatus.textContent = '員工文字資料與照片已完成更新。'
            } catch (error) {
                controller.staffStatus.className = 'error-note';
                controller.staffStatus.textContent = error.message
            } finally { submitter.disabled = false }
        };
        bindTabs(controller.staffTabs);
        controller.departmentList.onclick = async event => {
            const edit = event.target.closest('[data-department-edit]'),
                disable = event.target.closest('[data-department-disable]');
            if (edit) {
                const item = controller.departmentItems.find(row => row.id === Number(edit.dataset.departmentEdit));
                if (item) {
                    controller.departmentForm.elements.id.value = item.id;
                    controller.departmentForm.elements.name.value = item.name;
                    controller.departmentForm.elements.name.focus()
                }
            }
            if (disable && confirm('確定停用此部門？')) {
                await controller.request('/api/admin/departments', {
                    method: 'DELETE',
                    headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': controller.csrf },
                    body: JSON.stringify({ id: Number(disable.dataset.departmentDisable) })
                }); await controller.loadDepartments()
            }
        };
        controller.departmentForm.onsubmit = async event => {
            event.preventDefault();
            controller.departmentStatus.textContent = '儲存中…';
            const payload = Object.fromEntries(new FormData(controller.departmentForm));
            payload.id = Number(payload.id || 0); try {
                await controller.request('/api/admin/departments', {
                    method: 'POST', headers: {
                        'Content-Type': 'application/json', 'X-CSRF-Token': controller.csrf
                    },
                    body: JSON.stringify(payload)
                }); controller.departmentForm.reset();
                await Promise.all([controller.loadDepartments(), controller.loadStaff()]);
                controller.departmentStatus.className = 'success-note';
                controller.departmentStatus.textContent = '部門資料已更新。'
            } catch (error) {
                controller.departmentStatus.className = 'error-note';
                controller.departmentStatus.textContent = error.message
            }
        };
        controller.resetDepartment.onclick = () => {
            controller.departmentForm.reset();
            controller.departmentStatus.textContent = '';
            controller.departmentForm.elements.name.focus()
        };
        controller.resetStaff.onclick = controller.resetStaffForm;
        controller.filterForm.onsubmit = event => {
            event.preventDefault();
            controller.loadAttendance()
        };
        bindAdminAccess({
            loginForm: controller.loginForm,
            loginStatus: controller.loginStatus,
            logoutButton: controller.logoutButton,
            onAuthenticated: controller.showConsole,
            onUnauthenticated: () => {
                controller.csrf = '';
                controller.showLogin();
            },
        });
    }

    showLogin() {
        const controller = this;
        controller.loginShell.hidden = false;
        controller.staffConsole.hidden = true;
        controller.apiState.textContent = '需要管理員登入';
        controller.apiState.classList.remove('ok')
    }

    photoUrl(item) {
        const controller = this;
        return item.photo_file ? `static/staff/${encodeURIComponent(item.photo_file)}` : 'static/png/appicon.png'
    }

    visibleStaff() {
        const controller = this;
        const keyword = controller.staffSearchTerm.toLocaleLowerCase('zh-TW');
        return controller.staffItems.filter(item => {
            if (!controller.includeInactiveStaff.checked && !item.is_active) return false;
            if (controller.selectedDepartment && item.department !== controller.selectedDepartment) return false;
            if (!keyword) return true;
            return [item.employee_id, item.display_name, item.department, item.position]
                .some(value => String(value || '').toLocaleLowerCase('zh-TW').includes(keyword))
        })
    }

    renderOrganization() {
        const controller = this;
        const companyStaff = controller.staffItems.filter(item => controller.includeInactiveStaff.checked || item.is_active);
        const departments = controller.departmentItems.filter(item => item.is_active || companyStaff.some(staff => staff.department === item.name));
        view.replace(controller.organizationTree, view.create('staff-render-organization-3', {
            "class": "organization-node root-node " + (controller.selectedDepartment ? '' : 'active'),
            "companystaff-length": companyStaff.length,
            "empty-div": view.list(departments.map(department => {
            const count = companyStaff.filter(item => item.department === department.name).length;
            return view.create('staff-render-organization-2', {
                    "class": "organization-node " + (controller.selectedDepartment === department.name ? 'active' : ''),
                    "data-department": (department.name),
                    "department-name": department.name,
                    "count": count,
                })
        }), '') || view.create('staff-render-organization'),
        }));
        const selectedCount = controller.selectedDepartment
            ? companyStaff.filter(item => item.department === controller.selectedDepartment).length
            : companyStaff.length;
        controller.organizationSummary.textContent = `${controller.selectedDepartment || '全公司'} · ${selectedCount} 位員工`
    }

    renderStaff() {
        const controller = this;
        const items = controller.visibleStaff();
        controller.staffDirectoryTitle.textContent = `${controller.selectedDepartment ? `[${controller.selectedDepartment}] ` : ''}員工清單（共 ${items.length} 人）`;
        view.replace(controller.staffList, view.list(items.map(item =>
            view.create('staff-render-staff-4', {
                "class": (controller.selectedEmployeeId === item.employee_id ? 'selected' : '') + " " + (item.is_active ? '' : 'inactive'),
                "data-select": (item.employee_id),
                "src": (controller.photoUrl(item)),
                "class-2": "employment-status " + (item.is_active ? 'active' : 'inactive'),
                "item-employee_id": item.employee_id,
                "item-display_name": item.display_name,
                "item-department": item.department,
                "item-position": item.position,
                "item-gender": item.gender,
                "item-age": item.age,
                "item-is_active": item.is_active ? '在職' : '已停用',
            })), '') || view.create('staff-render-staff-3'));
        view.replace(controller.employeeFilter, view.group(view.create('staff-render-staff'), view.list(controller.staffItems.filter(item => item.is_active).map(item =>
            view.create('staff-render-staff-2', {
                "value": (item.employee_id),
                "item-employee_id": item.employee_id,
                "item-display_name": item.display_name,
            })), '')));
        bindImageFallbacks(controller.staffList);
        controller.renderOrganization()
    }

    async loadStaff() {
        const controller = this;
        controller.staffItems = await controller.request('/api/admin/staff');
        controller.renderStaff()
    }

    renderDepartments() {
        const controller = this;
        view.replace(controller.staffDepartment, view.group(view.create('staff-render-departments-4'), view.list(controller.departmentItems.filter(item => item.is_active).map(item => view.create('staff-render-departments-5', { "value": (item.name), "item-name": item.name })), ''))); view.replace(controller.departmentList, view.list(controller.departmentItems.map(item => view.create('staff-render-departments-3', {
            "class": "staff-admin-card " + (item.is_active ? '' : 'inactive'),
            "data-department-edit": (item.id),
            "item-name": item.name,
            "item-staff_count": item.staff_count,
            "item-is_active": item.is_active ? '' : ' · 已停用',
            "id-button": item.is_active ? view.create('staff-render-departments-2', { "data-department-disable": (item.id) }) : '',
        })), '') || view.create('staff-render-departments'));
        controller.renderOrganization()
    }

    async loadDepartments() {
        const controller = this;
        controller.departmentItems = await controller.request('/api/admin/departments'); controller.renderDepartments()
    }

    async showConsole(session) {
        const controller = this;
        controller.loginShell.hidden = true; controller.staffConsole.hidden = false;
        controller.csrf = session.csrf; controller.adminName.textContent = session.username;
        controller.apiState.textContent = '管理員已登入'; controller.apiState.classList.add('ok');
        await Promise.all([controller.loadDepartments(), controller.loadStaff(), controller.loadAttendance(), controller.reviewQueue.load(session)])
    }

    async loadAttendance() {
        const controller = this;
        view.replace(controller.attendanceBody, view.create('staff-load-attendance-4'));
        try {
            const values = new FormData(controller.filterForm), query = new URLSearchParams();
            for (const [key, value] of values)
                if (value) query.set(key, value);
            const items = await controller.request(`/api/admin/attendance?${query}`);
            controller.recordCount.textContent = items.length; controller.clockInCount.textContent = items.filter(item => item.action === 'CLOCK_IN').length;
            controller.clockOutCount.textContent = items.filter(item => item.action === 'CLOCK_OUT').length; view.replace(controller.attendanceBody, items.length ? view.list(items.map(item => view.create('staff-load-attendance-3', {
                "zh-tw": new Date(item.clocked_at).toLocaleString('zh-TW'),
                "item-employee_id": item.employee_id,
                "item-display_name": item.display_name,
                "item-department": item.department,
                "item-position": item.position,
                "action-clock_in": item.action === 'CLOCK_IN' ? '上班' : '下班',
            })), '') : view.create('staff-load-attendance-2'))
        } catch (error) { view.replace(controller.attendanceBody, view.create('staff-load-attendance', { "error-message": error.message })) }
    }

    resetStaffForm() {
        const controller = this;
        controller.staffForm.reset();
        controller.selectedEmployeeId = '';
        controller.staffForm.elements.employee_id.readOnly = false;
        controller.staffForm.elements.employee_id.closest('.primary-key-field').classList.remove('locked');
        controller.photoPreview.src = 'static/png/appicon.png';
        controller.staffEditingLabel.textContent = '新增員工';
        controller.disableCurrentStaff.disabled = true;
        controller.staffStatus.textContent = '';
        if (controller.previewUrl) { URL.revokeObjectURL(controller.previewUrl); controller.previewUrl = '' }
        controller.renderStaff()
    }

    selectStaff(employeeId) {
        const controller = this;
        const item = controller.staffItems.find(row => row.employee_id === employeeId);
        if (!item) return;
        controller.selectedEmployeeId = item.employee_id;
        for (const name of ['employee_id', 'display_name', 'gender', 'age', 'department', 'position', 'traits', 'biography']) {
            controller.staffForm.elements[name].value = item[name] ?? ''
        }
        controller.staffForm.elements.employee_id.readOnly = true;
        controller.staffForm.elements.employee_id.closest('.primary-key-field').classList.add('locked');
        controller.photoPreview.src = controller.photoUrl(item);
        controller.staffEditingLabel.textContent = `正在編輯：[${item.employee_id}] ${item.display_name}`;
        controller.disableCurrentStaff.disabled = !item.is_active;
        controller.staffStatus.textContent = '';
        controller.renderStaff()
    }

    async deactivateStaff(employeeId) {
        const controller = this;
        if (!employeeId || !confirm(`確定停用員工 ${employeeId}？`)) return;
        await controller.request('/api/admin/staff', {
            method: 'DELETE', headers: {
                'Content-Type': 'application/json', 'X-CSRF-Token': controller.csrf
            }, body: JSON.stringify({ employee_id: employeeId })
        });
        controller.resetStaffForm();
        await Promise.all([controller.loadStaff(), controller.loadAttendance()])
    }
}

export const StaffPage = new StaffController();
