import { TemplateView } from "./api/template-view.js";
const view = new TemplateView();

import { bindTabs } from './panel.js';
import { AdventureEditor } from "./mis/adventure-editor.js";

import { apiData, bindAdminAccess, bindImageFallbacks, formatNumber } from './api.js';

class MisController {
    constructor() {
        this.initialized = false;
        this.renderQuestionImages = this.renderQuestionImages.bind(this);
        this.showLogin = this.showLogin.bind(this);
        this.showAdmin = this.showAdmin.bind(this);
        this.loadAdmin = this.loadAdmin.bind(this);
        this.updatePreview = this.updatePreview.bind(this);
        this.renderCatalog = this.renderCatalog.bind(this);
        this.loadTable = this.loadTable.bind(this);
        this.renderQueue = this.renderQueue.bind(this);
        this.renderTrainingTaxonomy = this.renderTrainingTaxonomy.bind(this);
        this.renderQuestionChapters = this.renderQuestionChapters.bind(this);
        this.renderQuestionFilterChapters = this.renderQuestionFilterChapters.bind(this);
        this.renderBulkChapters = this.renderBulkChapters.bind(this);
        this.renderTrainingDocuments = this.renderTrainingDocuments.bind(this);
        this.currentQuestion = this.currentQuestion.bind(this);
        this.updateQuestionControls = this.updateQuestionControls.bind(this);
        this.runQuestionAction = this.runQuestionAction.bind(this);
        this.showQuestionSuccess = this.showQuestionSuccess.bind(this);
        this.resetQuestionEditor = this.resetQuestionEditor.bind(this);
        this.editQuestion = this.editQuestion.bind(this);
        this.reloadQuestions = this.reloadQuestions.bind(this);
        this.setQuestionType = this.setQuestionType.bind(this);
        this.renderQuestions = this.renderQuestions.bind(this);
        this.renderEssayAnswers = this.renderEssayAnswers.bind(this);
        this.loadUploadSettings = this.loadUploadSettings.bind(this);
    }

    init() {
        const controller = this;
        if (this.initialized) return;
        this.initialized = true;
        controller.csrf = '';
        controller.tables = [];
        controller.staffItems = [];
        controller.submissions = [];
        controller.selectedEmployee = '';
        controller.selectedCategory = '';
        controller.selectedTable = '';
        controller.currentPage = 1;
        controller.totalRows = 0;
        controller.pageSize = 20;
        controller.tableRequestVersion = 0;
        controller.loginShell = document.querySelector('#loginShell');
        controller.adminConsole = document.querySelector('#adminConsole');
        controller.apiState = document.querySelector('#apiState');
        controller.adminName = document.querySelector('#adminName');
        controller.settingsForm = document.querySelector('#settingsForm');
        controller.settingsPreview = document.querySelector('#settingsPreview');
        controller.toast = document.querySelector('#toast');
        controller.loginForm = document.querySelector('#loginForm');
        controller.loginStatus = document.querySelector('#loginStatus');
        controller.logoutButton = document.querySelector('#logoutButton');
        controller.adminTabs = document.querySelector('#adminTabs');
        controller.previewTitle = document.querySelector('#previewTitle');
        controller.previewSubtitle = document.querySelector('#previewSubtitle');
        controller.settingsStatus = document.querySelector('#settingsStatus');
        controller.catalogSearch = document.querySelector('#catalogSearch');
        controller.catalog = document.querySelector('#catalog');
        controller.dataTitle = document.querySelector('#dataTitle');
        controller.dataBody = document.querySelector('#dataBody');
        controller.dataMeta = document.querySelector('#dataMeta');
        controller.dataHead = document.querySelector('#dataHead');
        controller.pageInfo = document.querySelector('#pageInfo');
        controller.prevPage = document.querySelector('#prevPage');
        controller.nextPage = document.querySelector('#nextPage');
        controller.submissionList = document.querySelector('#submissionList');
        controller.staffList = document.querySelector('#staffList');
        controller.queueFilters = document.querySelector('#queueFilters');
        controller.queueTitle = document.querySelector('#queueTitle');
        controller.queueCount = document.querySelector('#queueCount');
        controller.syncTraining = document.querySelector('#syncTraining');
        controller.syncStatus = document.querySelector('#syncStatus');
        controller.number = formatNumber;
        controller.questionImage = document.querySelector('#questionImage');
        controller.questionImagePreview = document.querySelector('#questionImagePreview');
        controller.removeQuestionImage = document.querySelector('#removeQuestionImage');
        controller.questionImageBlocks = [];
        controller.questionCodeBlocks = [];
        controller.questionImagePreviewUrl = '';
        controller.questionImage.onchange = () => {
            const file = controller.questionImage.files[0];
            if (file && (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024)) {
                controller.questionImage.value = '';
                controller.questionStatus.className = 'error-note';
                controller.questionStatus.textContent = '附圖須為 JPEG、PNG 或 WebP，且不得超過 5 MB。';
            }
            controller.renderQuestionImages();
        };
        controller.removeQuestionImage.onclick = () => {
            controller.questionImage.value = '';
            controller.questionImageBlocks = [];
            controller.renderQuestionImages();
        };
        controller.readQuestionImage = file => new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve({ data: reader.result });
            reader.onerror = () => reject(new Error('題庫附圖讀取失敗'));
            reader.readAsDataURL(file);
        });
        controller.operationsManuals = [];
        controller.complianceQuestions = [];
        controller.essayAnswers = [];
        controller.trainingTaxonomy = { subjects: [], chapters: [] };
        controller.trainingDocumentList = document.querySelector('#trainingDocumentList');
        controller.subjectForm = document.querySelector('#subjectForm');
        controller.chapterForm = document.querySelector('#chapterForm');
        controller.chapterSubject = document.querySelector('#chapterSubject');
        controller.taxonomyList = document.querySelector('#taxonomyList');
        controller.questionForm = document.querySelector('#questionForm');
        controller.questionDocument = document.querySelector('#questionDocument');
        controller.questionDomain = document.querySelector('#questionDomain');
        controller.questionSubject = document.querySelector('#questionSubject');
        controller.questionChapter = document.querySelector('#questionChapter');
        controller.bulkSubject = document.querySelector('#bulkSubject');
        controller.bulkChapter = document.querySelector('#bulkChapter');
        controller.bulkStatus = document.querySelector('#bulkStatus');
        controller.questionSearch = document.querySelector('#questionSearch');
        controller.questionStatusFilter = document.querySelector('#questionStatusFilter');
        controller.questionSubjectFilter = document.querySelector('#questionSubjectFilter');
        controller.questionChapterFilter = document.querySelector('#questionChapterFilter');
        controller.questionList = document.querySelector('#questionList');
        controller.questionStatus = document.querySelector('#questionStatus');
        controller.resetQuestion = document.querySelector('#resetQuestion');
        controller.questionControls = document.querySelector('#questionControls');
        controller.selectAllQuestions = document.querySelector('#selectAllQuestions');
        controller.applyQuestionBulk = document.querySelector('#applyQuestionBulk');
        controller.questionTypeTabs = document.querySelector('#questionTypeTabs');
        controller.passageField = document.querySelector('#passageField');
        controller.optionsField = document.querySelector('#optionsField');
        controller.answersField = document.querySelector('#answersField');
        controller.explanationField = document.querySelector('#explanationField');
        controller.essayHint = document.querySelector('#essayHint');
        controller.essayAnswerList = document.querySelector('#essayAnswerList');
        controller.request = (url, options = {}) => apiData(url, options, '操作失敗');
        bindTabs(controller.adminTabs);
        controller.settingsForm.addEventListener('input', controller.updatePreview);
        controller.settingsForm.onsubmit = async event => {
            event.preventDefault(); controller.settingsStatus.className = '';
            controller.settingsStatus.textContent = '儲存中…'; try {
                await controller.request('/api/admin/settings', {
                    method: 'POST', headers: {
                        'Content-Type': 'application/json', 'X-CSRF-Token': controller.csrf
                    },
                    body: JSON.stringify(Object.fromEntries(new FormData(controller.settingsForm)))
                });
                controller.settingsStatus.className = 'success-note';
                controller.settingsStatus.textContent = '設定已寫入 SQL Server 並發布。'
            } catch (error) {
                controller.settingsStatus.className = 'error-note';
                controller.settingsStatus.textContent = error.message
            }
        };
        controller.catalogSearch.oninput = controller.renderCatalog;
        controller.catalog.onclick = event => {
            const button = event.target.closest('[data-table]'); if (button) controller.loadTable(button.dataset.table, 1)
        };
        controller.prevPage.onclick = () => controller.currentPage > 1 && controller.loadTable(controller.selectedTable, controller.currentPage - 1);
        controller.nextPage.onclick = () => controller.currentPage * controller.pageSize < controller.totalRows && controller.loadTable(controller.selectedTable, controller.currentPage + 1);
        controller.staffList.onclick = event => {
            const button = event.target.closest('[data-employee]');
            if (!button) return;
            controller.selectedEmployee = button.dataset.employee;
            controller.selectedCategory = '';
            controller.renderQueue()
        };
        controller.queueFilters.onclick = event => {
            const button = event.target.closest('[data-category]');
            if (!button) return;
            controller.selectedCategory = button.dataset.category;
            controller.renderQueue()
        };
        controller.submissionList.onsubmit = async event => {
            const form = event.target.closest('[data-review-id]');
            if (!form) return;
            event.preventDefault();
            const submitter = event.submitter;
            try {
                await controller.request('/api/admin/submission/review', {
                    method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': controller.csrf },
                    body: JSON.stringify({ id: form.dataset.reviewId, status: submitter.value, message: form.elements.message.value })
                });
                controller.submissions = await controller.request('/api/admin/submissions');
                controller.renderQueue()
            } catch (error) {
                alert(error.message)
            }
        };
        controller.questionSubject.onchange = controller.renderQuestionChapters;
        controller.questionSubjectFilter.onchange = () => {
            controller.renderQuestionFilterChapters();
            controller.renderQuestions();
        };
        controller.questionChapterFilter.onchange = controller.renderQuestions;
        controller.bulkSubject.onchange = controller.renderBulkChapters;
        controller.subjectForm.onsubmit = async event => {
            event.preventDefault(); const values = Object.fromEntries(new FormData(controller.subjectForm));
            await controller.request('/api/admin/training/subject', {
                method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': controller.csrf },
                body: JSON.stringify({ ...values, id: Number(values.id || 0), mock_question_count: Number(values.mock_question_count), mock_duration_minutes: Number(values.mock_duration_minutes), mock_pass_score: Number(values.mock_pass_score), is_active: controller.subjectForm.elements.is_active.checked })
            });
            controller.trainingTaxonomy = await controller.request('/api/admin/training/taxonomy'); controller.renderTrainingTaxonomy(); controller.subjectForm.reset()
        };
        controller.chapterForm.onsubmit = async event => {
            event.preventDefault(); const values = Object.fromEntries(new FormData(controller.chapterForm));
            await controller.request('/api/admin/training/chapter', {
                method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': controller.csrf },
                body: JSON.stringify({ ...values, id: Number(values.id || 0), subject_id: Number(values.subject_id), display_order: Number(values.display_order || 0), is_active: controller.chapterForm.elements.is_active.checked })
            });
            controller.trainingTaxonomy = await controller.request('/api/admin/training/taxonomy'); controller.renderTrainingTaxonomy(); controller.chapterForm.reset()
        };
        document.querySelector('#resetSubject').onclick = () => controller.subjectForm.reset();
        document.querySelector('#resetChapter').onclick = () => controller.chapterForm.reset();
        controller.taxonomyList.onclick = event => {
            const button = event.target.closest('[data-subject-edit]'), chapterButton = event.target.closest('[data-chapter-edit]');
            if (button) {
                const item = controller.trainingTaxonomy.subjects.find(row => row.id === Number(button.dataset.subjectEdit)); if (!item) return;
                Object.entries({ id: item.id, domain: item.domain, name: item.name, mock_question_count: item.mock_question_count, mock_duration_minutes: item.mock_duration_minutes, mock_pass_score: item.mock_pass_score }).forEach(([name, value]) => controller.subjectForm.elements[name].value = value);
                controller.subjectForm.elements.is_active.checked = item.is_active
            }
            if (chapterButton) {
                const item = controller.trainingTaxonomy.chapters.find(row => row.id === Number(chapterButton.dataset.chapterEdit)); if (!item) return;
                Object.entries({ id: item.id, subject_id: item.subject_id, code: item.code, name: item.name, display_order: item.display_order }).forEach(([name, value]) => controller.chapterForm.elements[name].value = value);
                controller.chapterForm.elements.is_active.checked = item.is_active
            }
        };
        controller.questionTypeNames = {
            single_choice: '單選題', multiple_choice: '多選題', reading: '閱讀測驗', essay: '申論題'
        };
        controller.questionStatusNames = { draft: '草稿', published: '已發布', disabled: '已停用' };
        controller.selectedQuestionIds = new Set();
        controller.questionBusy = false;
        controller.questionTypeTabs.onclick = event => {
            const button = event.target.closest('[data-question-type]');
            if (button) controller.setQuestionType(button.dataset.questionType)
        };
        controller.questionForm.elements.status.onchange = () => {
            controller.questionForm.elements.explanation.required = controller.questionForm.elements.question_type.value !== 'essay'
                && controller.questionForm.elements.status.value === 'published';
        };
        controller.questionSearch.oninput = controller.renderQuestions;
        controller.questionStatusFilter.onchange = controller.renderQuestions;
        controller.trainingDocumentList.onclick = async event => {
            const button = event.target.closest('[data-document-state]');
            if (!button) return; await controller.request('/api/admin/manuals/document', {
                method: 'POST', headers: {
                    'Content-Type': 'application/json', 'X-CSRF-Token': controller.csrf
                }, body: JSON.stringify({
                    id: Number(button.dataset.documentState),
                    is_active: button.dataset.active === 'true'
                })
            });
            //重新載入並渲染文件
            controller.operationsManuals = await controller.request('/api/admin/manuals/documents');
            controller.renderTrainingDocuments()
        };
        controller.questionList.onclick = event => {
            if (controller.questionBusy || event.target.closest('[data-question-select]')) return;
            const row = event.target.closest('[data-question-row]');
            const item = controller.complianceQuestions.find(item => item.id === Number(row?.dataset.questionRow));
            if (item) controller.editQuestion(item);
        };
        controller.questionList.onchange = event => {
            const input = event.target.closest('[data-question-select]');
            if (!input || controller.questionBusy) return;
            const id = Number(input.dataset.questionSelect);
            if (input.checked) controller.selectedQuestionIds.add(id);
            else controller.selectedQuestionIds.delete(id);
            controller.updateQuestionControls();
        };
        controller.selectAllQuestions.onchange = () => {
            controller.questionList.querySelectorAll('[data-question-select]').forEach(input => {
                input.checked = controller.selectAllQuestions.checked;
                const id = Number(input.dataset.questionSelect);
                if (input.checked) controller.selectedQuestionIds.add(id);
                else controller.selectedQuestionIds.delete(id);
            });
            controller.updateQuestionControls();
        };
        document.querySelector('#refreshQuestions').onclick = () => controller.runQuestionAction(async () => {
            await controller.reloadQuestions();
            controller.showQuestionSuccess('題庫已重新讀取。');
        });
        document.querySelector('#deleteQuestion').onclick = () => {
            const item = controller.currentQuestion();
            if (!item || !confirm(`確定刪除此題目？\n\n${item.question}\n\n刪除後將從題庫移除，既有作答紀錄會保留。`)) return;
            controller.runQuestionAction(async () => {
                await controller.request('/api/admin/compliance/question', {
                    method: 'DELETE', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': controller.csrf },
                    body: JSON.stringify({ id: item.id })
                });
                controller.complianceQuestions = controller.complianceQuestions.filter(row => row.id !== item.id);
                controller.resetQuestionEditor();
                controller.showQuestionSuccess('題目已刪除。');
            });
        };
        for (const [buttonId, status] of [['publishQuestion', 'published'], ['draftQuestion', 'draft'], ['disableQuestion', 'disabled']]) {
            document.getElementById(buttonId).onclick = () => {
                const item = controller.currentQuestion();
                if (!item || (status === 'disabled' && !confirm('確定停用此題目？'))) return;
                controller.runQuestionAction(async () => {
                    await controller.request('/api/admin/training/question/status', {
                        method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': controller.csrf },
                        body: JSON.stringify({ id: item.id, status })
                    });
                    await controller.reloadQuestions();
                    controller.showQuestionSuccess(`題目已變更為${controller.questionStatusNames[status]}。`);
                });
            };
        }
        document.querySelector('#reimportQuestion').onclick = () => {
            const item = controller.currentQuestion();
            if (!item?.source || !confirm('此操作會解除管理員保護，並重新解析來源。\n\n將覆寫：題幹、選項、正解、解析、分類、來源位置與解析警告。\n\n確定繼續？')) return;
            controller.runQuestionAction(async () => {
                await controller.request('/api/admin/training/question/reimport', {
                    method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': controller.csrf },
                    body: JSON.stringify({ question_id: item.id })
                });
                await controller.reloadQuestions();
                controller.showQuestionSuccess('題目已從來源重新匯入。');
            });
        };
        controller.questionForm.onsubmit = async event => {
            event.preventDefault();
            const values = Object.fromEntries(new FormData(controller.questionForm));
            const essay = values.question_type === 'essay';
            const payload = {
                ...values, id: Number(values.id || 0),
                document_id: Number(values.document_id || 0) || null,
                subject_id: Number(values.subject_id), chapter_id: Number(values.chapter_id),
                chapter_name: controller.questionChapter.selectedOptions[0]?.textContent || '',
                options: essay ? [] : values.options.split(/\r?\n/).map(value => value.trim()).filter(Boolean),
                answers: essay ? [] : values.answers.split(/[,，、\s]+/).filter(Boolean).map(value => Number(value) - 1),
                content_blocks: [{ type: 'text', content: values.question }, ...controller.questionCodeBlocks, ...controller.questionImageBlocks],
                passage: values.passage || '',
                explanation: essay ? '' : values.explanation
            };
            await controller.runQuestionAction(async () => {
                const file = controller.questionImage.files[0];
                if (file) payload.image = await controller.readQuestionImage(file);
                await controller.request('/api/admin/compliance/question', {
                    method: 'POST', headers: {
                        'Content-Type': 'application/json', 'X-CSRF-Token': controller.csrf
                    },
                    body: JSON.stringify(payload)
                });
                controller.complianceQuestions = await controller.request('/api/admin/compliance/questions');
                controller.resetQuestionEditor();
                controller.showQuestionSuccess('題目已儲存。');
            });
        };
        controller.resetQuestion.onclick = () => {
            controller.resetQuestionEditor();
            controller.questionForm.elements.question.focus()
        };
        controller.applyQuestionBulk.onclick = async () => {
            const ids = [...controller.selectedQuestionIds];
            if (!ids.length) return alert('請先勾選題目。');
            if (controller.bulkSubject.value && !controller.bulkChapter.value) return alert('變更分類時請同時選擇章節。');
            if (!controller.bulkSubject.value && !controller.bulkChapter.value && !controller.bulkStatus.value) return alert('請選擇要變更的科目章節或狀態。');
            const payload = {
                ids, subject_id: Number(controller.bulkSubject.value || 0) || null,
                chapter_id: Number(controller.bulkChapter.value || 0) || null, status: controller.bulkStatus.value
            };
            await controller.runQuestionAction(async () => {
                await controller.request('/api/admin/training/questions/bulk', {
                    method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': controller.csrf },
                    body: JSON.stringify(payload)
                });
                await controller.reloadQuestions();
                controller.showQuestionSuccess(`已套用至 ${ids.length} 題。`);
            });
        };
        controller.essayAnswerList.onsubmit = async event => {
            const form = event.target.closest('[data-essay-review]');
            if (!form) return;
            event.preventDefault();
            try {
                await controller.request('/api/admin/compliance/answer/review', {
                    method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': controller.csrf },
                    body: JSON.stringify({ id: Number(form.dataset.essayReview), status: event.submitter.value, feedback: form.elements.feedback.value })
                });
                controller.essayAnswers = await controller.request('/api/admin/compliance/answers');
                controller.renderEssayAnswers()
            } catch (error) {
                alert(error.message)
            }
        };
        controller.setQuestionType('single_choice');
        controller.sopUploadForm = document.querySelector('#sopUploadForm');
        controller.sopUploadSettings = undefined;
        controller.sopUploadForm.addEventListener('submit', async event => {
            event.preventDefault();
            const status = document.querySelector('#sopUploadStatus');
            const button = controller.sopUploadForm.querySelector('[type="submit"]');
            const input = document.querySelector('#SopDoc');
            const file = input.files[0];
            if (!file || button.disabled || !controller.sopUploadSettings) return;
            const extension = '.' + file.name.split('.').pop().toLowerCase();
            if (!controller.sopUploadSettings.extensions.includes(extension) || file.size === 0 || file.size > controller.sopUploadSettings.max_bytes) {
                status.textContent = `請依上傳設定選擇檔案；檔案不可空白且最多 ${controller.sopUploadSettings.max_bytes / 1024 / 1024} MB。`;
                return;
            }
            button.disabled = true;
            status.textContent = '上傳中…';
            try {
                const content = await new Promise((resolve, reject) => {
                    const reader = new FileReader();
                    reader.onload = () => resolve(String(reader.result).split(',')[1]);
                    reader.onerror = () => reject(new Error('文件讀取失敗'));
                    reader.readAsDataURL(file);
                });
                const result = await controller.request('/api/admin/manuals/upload', {
                    method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': controller.csrf },
                    body: JSON.stringify({ file_name: file.name, content_base64: content }),
                });
                input.value = '';
                status.textContent = `${result.file_name} 已保存。請按「同步文件與題目草稿」匯入。`;
            } catch (error) { status.textContent = error.message; }
            finally { button.disabled = false; }
        });
        controller.syncTraining.onclick = async () => {
            controller.syncTraining.disabled = true;
            controller.syncStatus.textContent = '正在解析並同步 Word、Excel 與 PDF 文件…';
            try {
                const result = await controller.request('/api/admin/manuals/sync', {
                    method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': controller.csrf }, body: '{}'
                });
                controller.operationsManuals = await controller.request('/api/admin/manuals/documents');
                controller.renderTrainingDocuments();
                controller.syncStatus.className = 'success-note';
                controller.complianceQuestions = await controller.request('/api/admin/compliance/questions');
                controller.trainingTaxonomy = await controller.request('/api/admin/training/taxonomy');
                controller.renderTrainingTaxonomy(); controller.renderQuestions();
                const failures = result.failures || [], warnings = result.warnings || [];
                controller.syncStatus.textContent = `已同步 ${result.documents} 份文件；解析 ${result.parsed} 題、待校對 ${result.pending_review}、警告 ${warnings.length}、重複 ${result.duplicates}、失敗 ${failures.length}、管理員保護 ${result.locked}。` +
                    (failures.length ? ` 失敗明細：${failures.map(item => `${item.source}：${item.message}`).join('；')}` : '');
            } catch (error) {
                controller.syncStatus.className = 'error-note';
                controller.syncStatus.textContent = error.message
            } finally {
                controller.syncTraining.disabled = false
            }
        };
        bindAdminAccess({
            loginForm: controller.loginForm,
            loginStatus: controller.loginStatus,
            logoutButton: controller.logoutButton,
            onAuthenticated: controller.showAdmin,
            onUnauthenticated: () => {
                controller.csrf = '';
                controller.showLogin();
            },
        });
        AdventureEditor.init();
    }

    renderQuestionImages() {
        const controller = this;
        if (controller.questionImagePreviewUrl) URL.revokeObjectURL(controller.questionImagePreviewUrl);
        const file = controller.questionImage.files[0];
        controller.questionImagePreviewUrl = file ? URL.createObjectURL(file) : '';
        const urls = file ? [controller.questionImagePreviewUrl] : controller.questionImageBlocks.map(block =>
            `/api/training/image?name=${encodeURIComponent(block.content)}`);
        view.replace(controller.questionImagePreview, view.list(urls.map(url => view.create('mis-render-question-images', { "src": (url) })), ''));
        controller.removeQuestionImage.hidden = !urls.length;
    }

    showLogin() {
        const controller = this;
        controller.loginShell.hidden = false;
        controller.adminConsole.hidden = true;
        controller.apiState.textContent = '需要管理員登入'
    }

    showAdmin(session) {
        const controller = this;
        controller.loginShell.hidden = true;
        controller.adminConsole.hidden = false;
        controller.adminName.textContent = session.username;
        controller.csrf = session.csrf;
        controller.apiState.textContent = '管理員已登入';
        controller.apiState.classList.add('ok');
        controller.loadAdmin()
        controller.loadUploadSettings().catch(error => { document.querySelector('#sopUploadStatus').textContent = error.message; });
    }

    async loadAdmin() {
        const controller = this;
        try {
            const [settings, catalogData, submissionData, staff, documents, questionItems, answerItems, taxonomy] =
                await Promise.all([controller.request('/api/admin/settings'), controller.request('/api/admin/catalog'),
                controller.request('/api/admin/submissions'),
                controller.request('/api/admin/staff'),
                controller.request('/api/admin/manuals/documents'),
                controller.request('/api/admin/compliance/questions'),
                controller.request('/api/admin/compliance/answers'),
                controller.request('/api/admin/training/taxonomy')]);
            controller.settingsForm.theme.value = settings.theme;
            controller.settingsForm.hero_title.value = settings.hero_title;
            controller.settingsForm.hero_subtitle.value = settings.hero_subtitle;
            controller.settingsForm.announcement.value = settings.announcement || '';
            controller.updatePreview(); controller.tables = catalogData; controller.staffItems = staff;
            controller.submissions = submissionData; controller.operationsManuals = documents;
            controller.complianceQuestions = questionItems;
            controller.essayAnswers = answerItems;
            controller.trainingTaxonomy = taxonomy;
            controller.renderCatalog();
            controller.renderQueue();
            controller.renderTrainingDocuments();
            controller.renderTrainingTaxonomy();
            controller.renderQuestions();
            controller.renderEssayAnswers()
        } catch (error) { controller.toast.textContent = error.message; controller.toast.classList.add('show') }
    }

    updatePreview() {
        const controller = this;
        controller.settingsPreview.className = `settings-preview ${controller.settingsForm.theme.value}`;
        controller.previewTitle.textContent = controller.settingsForm.hero_title.value || '首頁標題';
        controller.previewSubtitle.textContent = controller.settingsForm.hero_subtitle.value || '首頁說明'
    }

    renderCatalog() {
        const controller = this;
        const q = controller.catalogSearch.value.trim().toLowerCase(),
            items = controller.tables.filter(item => `${item.name} ${item.display_name || ''}`.toLowerCase().includes(q));
        view.replace(controller.catalog, view.list(items.map(item =>
            view.create('mis-render-catalog-2', {
                "class": "catalog-item " + (item.name === controller.selectedTable ? 'active' : ''),
                "data-table": (item.name),
                "item-name": item.display_name || item.name,
                "item-row_count": controller.number(item.row_count),
            })), '') || view.create('mis-render-catalog'))
    }

    async loadTable(name, page) {
        const controller = this;
        const requestVersion = ++controller.tableRequestVersion;
        controller.selectedTable = name; controller.currentPage = page; controller.renderCatalog();
        const catalogItem = controller.tables.find(item => item.name === name);
        controller.dataTitle.textContent = catalogItem?.display_name || name;//維持現狀的三元判斷式
        view.replace(controller.dataBody, view.create('mis-load-table-7'));
        view.replace(controller.dataHead, '');
        controller.dataMeta.textContent = '';
        controller.pageInfo.textContent = '';
        controller.prevPage.disabled = true;
        controller.nextPage.disabled = true;
        try {
            const result = await controller.request(`/api/admin/table?name=${encodeURIComponent(name)}&page=${page}&page_size=${controller.pageSize}`);
            if (requestVersion !== controller.tableRequestVersion) return;
            controller.totalRows = result.total;
            controller.dataMeta.textContent = `${result.columns.length} 欄 · ${controller.number(result.total)} 筆 · 唯讀遮罩`;
            view.replace(controller.dataHead, view.create('mis-load-table-6', {
                "th-join": view.list(result.columns.map(column => view.create('mis-load-table-5', { "column-name": column.name, "column-type": column.type })), ''),
            }));
            view.replace(controller.dataBody, result.rows.length ? view.list(result.rows.map(row => view.create('mis-load-table-4', {
                "td-join": view.list(result.columns.map(column =>
                view.create('mis-load-table-3', {
                        "class": (column.classification),
                        "column-name": row[column.name] === null ? 'NULL' : row[column.name],
                    })), ''),
            })), '') :
                view.create('mis-load-table-2', { "colspan": (result.columns.length) }));
            const totalPages = Math.max(1, Math.ceil(result.total / result.page_size));
            controller.pageInfo.textContent = `第 ${page} / ${totalPages} 頁`;
            controller.prevPage.disabled = page <= 1;
            controller.nextPage.disabled = page >= totalPages
        } catch (error) {
            if (requestVersion !== controller.tableRequestVersion) return;
            view.replace(controller.dataBody, view.create('mis-load-table', { "error-message": error.message }));
        }
    }

    renderQueue() {
        const controller = this;
        const counts = new Map(); controller.submissions.forEach(item => {
            if (item.submitted_by) counts.set(item.submitted_by,
                (counts.get(item.submitted_by) || 0) + 1)
        });
        view.replace(controller.staffList, view.group(view.create('mis-render-queue-7', {
            "class": "review-person " + (controller.selectedEmployee === '' ? 'active' : ''),
            "submissions-length": controller.number(controller.submissions.length),
        }), view.list(controller.staffItems.map(item => view.create('mis-render-queue-8', {
            "class": "review-person " + (controller.selectedEmployee === item.employee_id ? 'active' : ''),
            "data-employee": (item.employee_id),
            "src": (item.photo_file ? `static/staff/${encodeURIComponent(item.photo_file)}` : 'static/png/appicon.png'),
            "item-employee_id": item.employee_id,
            "item-display_name": item.display_name,
            "item-department": item.department,
            "item-position": item.position,
            "employee_id-0": controller.number(counts.get(item.employee_id) || 0),
        })), '')));
        bindImageFallbacks(controller.staffList);
        const categories = [...new Set(controller.submissions.map(item => item.category))];
        view.replace(controller.queueFilters, view.group(view.create('mis-render-queue-5', { "class": (controller.selectedCategory === '' ? 'active' : '') }), view.list(categories.map(category => view.create('mis-render-queue-6', {
            "class": (controller.selectedCategory === category ? 'active' : ''),
            "data-category": (category),
            "category": category,
        })), '')));
        const employee = controller.staffItems.find(item => item.employee_id === controller.selectedEmployee);
        const items = controller.submissions.filter(item => (!controller.selectedEmployee || item.submitted_by === controller.selectedEmployee) && (!controller.selectedCategory || item.category === controller.selectedCategory));
        controller.queueTitle.textContent = `${employee ? `${employee.display_name}的` : ''}${controller.selectedCategory || '全部'}申請事件`;
        controller.queueCount.textContent = `${controller.number(items.length)} 筆`;
        view.replace(controller.submissionList, items.length ? view.list(items.map(item => view.create('mis-render-queue-4', {
            "data-review-id": (item.id),
            "item-category": item.category,
            "item-campus": item.campus,
            "item-status": item.status,
            "item-date": item.date,
            "item-count": controller.number(item.count),
            "item-note": item.note || '無備註',
            "item-submitted_by": item.submitted_by || '未記錄',
            "item-submitted_by_name": item.submitted_by_name || '未記錄建立者',
            "item-submitted_at": item.submitted_at,
            "div-join": view.list(item.activities.map(activity => view.create('mis-render-queue-3', {
                "actor_role-admin": activity.actor_role === 'admin' ? '管理員' : '員工',
                "message-p": activity.message ? view.create('mis-render-queue-2', { "activity-message": activity.message }) : '',
                "activity-created_at": activity.created_at,
            })), ''),
        })), '') : view.create('mis-render-queue'))
    }

    renderTrainingTaxonomy() {
        const controller = this;
        const subjectOptions = view.list(controller.trainingTaxonomy.subjects.map(item =>
            view.create('mis-render-training-taxonomy-6', {
                "value": (item.id),
                "data-panel": (item.domain),
                "domain-academic": item.domain === 'academic' ? '學科' : '術科',
                "item-name": item.name,
            })), '');
        view.replace(controller.chapterSubject, subjectOptions);
        view.replace(controller.questionSubject, subjectOptions);
        view.replace(controller.bulkSubject, view.group(view.create('mis-render-training-taxonomy-5'), subjectOptions));
        controller.renderQuestionChapters();
        controller.renderBulkChapters();
        const selectedSubject = controller.questionSubjectFilter.value;
        view.replace(controller.questionSubjectFilter, view.group(view.create('mis-render-training-taxonomy-4'), subjectOptions));
        if (controller.trainingTaxonomy.subjects.some(item => String(item.id) === selectedSubject)) {
            controller.questionSubjectFilter.value = selectedSubject;
        }
        controller.renderQuestionFilterChapters(true);
        view.replace(controller.taxonomyList, view.list(controller.trainingTaxonomy.subjects.map(subject => {
            const chapters = controller.trainingTaxonomy.chapters.filter(item => item.subject_id === subject.id);
            return view.create('mis-render-training-taxonomy-3', {
                "data-subject-edit": (subject.id),
                "domain-academic": subject.domain === 'academic' ? '學科' : '術科',
                "subject-name": subject.name,
                "subject-mock_pass_score": subject.domain === 'academic' ? `${subject.mock_question_count} 題／${subject.mock_duration_minutes} 分鐘／${subject.mock_pass_score} 分及格` : '人工審核',
                "subject-is_active": subject.is_active ? '啟用' : '停用',
                "button-join": view.list(chapters.map(item => view.create('mis-render-training-taxonomy-2', { "data-chapter-edit": (item.id), "item-code": item.code, "item-name": item.name })), ' ') || '尚無章節',
            })
        }), '') || view.create('mis-render-training-taxonomy'))
    }

    renderQuestionChapters() {
        const controller = this;
        const subjectId = Number(controller.questionSubject.value || controller.trainingTaxonomy.subjects[0]?.id || 0);
        const chapters = controller.trainingTaxonomy.chapters.filter(item => item.subject_id === subjectId);
        view.replace(controller.questionChapter, view.list(chapters.map(item => view.create('mis-render-question-chapters', { "value": (item.id), "item-code": item.code, "item-name": item.name })), ''));
        const subject = controller.trainingTaxonomy.subjects.find(item => item.id === subjectId);
        if (subject) controller.questionDomain.value = subject.domain
    }

    renderQuestionFilterChapters(preserveSelection = false) {
        const controller = this;
        const selectedChapter = preserveSelection ? controller.questionChapterFilter.value : '';
        const subjectId = controller.questionSubjectFilter.value;
        const chapters = controller.trainingTaxonomy.chapters.filter(item => String(item.subject_id) === subjectId);
        view.replace(controller.questionChapterFilter, view.group(view.create('mis-render-question-filter-chapters', { "subjectid": subjectId ? '全部章節' : '請先選擇科目' }), view.list(chapters.map(item => view.create('mis-render-question-filter-chapters-2', { "value": (item.id), "item-code": item.code, "item-name": item.name })), '')));
        controller.questionChapterFilter.disabled = !subjectId || controller.questionBusy;
        if (chapters.some(item => String(item.id) === selectedChapter)) {
            controller.questionChapterFilter.value = selectedChapter;
        }
    }

    renderBulkChapters() {
        const controller = this;
        const subjectId = Number(controller.bulkSubject.value || 0);
        view.replace(controller.bulkChapter, view.group(view.create('mis-render-bulk-chapters'), view.list(controller.trainingTaxonomy.chapters.filter(item => item.subject_id === subjectId)
            .map(item => view.create('mis-render-bulk-chapters-2', { "value": (item.id), "item-code": item.code, "item-name": item.name })), '')))
    }

    renderTrainingDocuments() {
        const controller = this;
        //將每筆文件轉成一張卡片（article）
        //is_active 為 false 時，卡片加上 inactive class（樣式變灰/降低顯示優先度）
        //顯示標題、分類、段落數、原始檔名，並在停用時附加「已停用」文字
        //按鈕依目前啟用狀態顯示「停用」或「啟用」，並透過 data-* 屬性
        //傳遞文件id與「點擊後應該切換成的目標狀態」(data-active)
        view.replace(controller.trainingDocumentList, view.list(controller.operationsManuals.map(item => view.create('mis-render-training-documents-5', {
            "class": "staff-admin-card training-document-card " + (item.is_active ? '' : 'inactive'),
            "data-document-state": (item.id),
            "data-active": (item.is_active ? 'false' : 'true'),
            "item-title": item.title,
            "item-category": item.category,
            "item-section_count": item.section_count,
            "item-file_name": item.file_name,
            "source_kind-manual": item.source_kind || 'manual',
            "item-parse_status": item.parse_status ? ` · ${item.parse_status}` : '',
            "item-is_active": item.is_active ? '' : ' · 已停用',
            "parse_message-small": item.parse_message ? view.create('mis-render-training-documents-4', { "item-parse_message": item.parse_message }) : '',
            "item-is_active-2": item.is_active ? '停用' : '啟用',
        })), '') || view.create('mis-render-training-documents-3'));
        view.replace(controller.questionDocument, view.group(view.create('mis-render-training-documents'), view.list(controller.operationsManuals.map(item =>
                view.create('mis-render-training-documents-2', { "value": (item.id), "item-title": item.title })
            ), '')));
    }

    currentQuestion() {
        const controller = this;
        return controller.complianceQuestions.find(item => item.id === Number(controller.questionForm.elements.id.value));
    }

    updateQuestionControls() {
        const controller = this;
        const item = controller.currentQuestion();
        document.querySelector('#questionEditingLabel').textContent = item ? '編輯題目' : '新增題目';
        document.querySelector('#questionControlSummary').textContent = item
            ? `目前編輯：${item.question}（${controller.questionStatusNames[item.status] || item.status}）。上方操作僅作用於此題。`
            : '目前為新增題目；請從右側清單選取要編輯的題目。';
        controller.questionControls.querySelectorAll('button').forEach(button => {
            button.disabled = controller.questionBusy;
        });
        document.querySelector('#deleteQuestion').disabled = controller.questionBusy || !item;
        document.querySelector('#publishQuestion').disabled = controller.questionBusy || !item || item.status === 'published' || !Object.hasOwn(controller.questionTypeNames, item.question_type);
        document.querySelector('#draftQuestion').disabled = controller.questionBusy || !item || item.status === 'draft';
        document.querySelector('#disableQuestion').disabled = controller.questionBusy || !item || item.status === 'disabled';
        document.querySelector('#reimportQuestion').disabled = controller.questionBusy || !item?.source;
        controller.applyQuestionBulk.disabled = controller.questionBusy || !controller.selectedQuestionIds.size;
        document.querySelector('#questionSelectionSummary').textContent = `已勾選 ${controller.selectedQuestionIds.size} 題`;
        const checkboxes = [...controller.questionList.querySelectorAll('[data-question-select]')];
        const checkedCount = checkboxes.filter(input => input.checked).length;
        controller.selectAllQuestions.checked = checkboxes.length > 0 && checkedCount === checkboxes.length;
        controller.selectAllQuestions.indeterminate = checkedCount > 0 && checkedCount < checkboxes.length;
        controller.selectAllQuestions.disabled = controller.questionBusy || !checkboxes.length;
        [controller.questionSearch, controller.questionStatusFilter, controller.questionSubjectFilter, controller.questionChapterFilter, controller.bulkSubject, controller.bulkChapter, controller.bulkStatus,
            ...controller.questionForm.querySelectorAll('input, select, textarea, button'), ...checkboxes].forEach(input => {
                input.disabled = controller.questionBusy;
            });
        controller.questionChapterFilter.disabled = controller.questionBusy || !controller.questionSubjectFilter.value;
    }

    async runQuestionAction(action) {
        const controller = this;
        if (controller.questionBusy) return;
        controller.questionBusy = true;
        controller.questionStatus.className = '';
        controller.questionStatus.textContent = '處理中…';
        controller.updateQuestionControls();
        try {
            await action();
        } catch (error) {
            controller.questionStatus.className = 'error-note';
            controller.questionStatus.textContent = error.message;
        } finally {
            controller.questionBusy = false;
            controller.updateQuestionControls();
        }
    }

    showQuestionSuccess(message) {
        const controller = this;
        controller.questionStatus.className = 'success-note';
        controller.questionStatus.textContent = message;
    }

    resetQuestionEditor() {
        const controller = this;
        controller.questionForm.reset();
        controller.questionImageBlocks = [];
        controller.questionCodeBlocks = [];
        controller.renderQuestionImages();
        controller.questionForm.elements.id.value = '';
        controller.renderQuestionChapters();
        controller.setQuestionType('single_choice');
        controller.questionStatus.className = '';
        controller.questionStatus.textContent = '';
        controller.renderQuestions();
    }

    editQuestion(item) {
        const controller = this;
        controller.questionImage.value = '';
        controller.questionImageBlocks = (item.content_blocks || []).filter(block => block.type === 'image');
        controller.questionCodeBlocks = (item.content_blocks || []).filter(block => block.type === 'code');
        controller.renderQuestionImages();
        const values = {
            id: item.id, document_id: item.document_id || '', subject_id: item.subject_id || '',
            status: item.status, question: item.question, passage: item.passage || '',
            options: item.options.join('\n'), explanation: item.explanation || ''
        };
        Object.entries(values).forEach(([name, value]) => controller.questionForm.elements[name].value = value);
        controller.renderQuestionChapters();
        controller.questionForm.elements.chapter_id.value = item.chapter_id || '';
        controller.setQuestionType(item.question_type);
        controller.questionDomain.value = item.domain;
        const supported = Object.hasOwn(controller.questionTypeNames, item.question_type);
        controller.questionForm.elements.answers.value = supported ? item.answers.map(value => value + 1).join(',') : '';
        controller.questionStatus.className = supported ? '' : 'error-note';
        controller.questionStatus.textContent = supported ? '' : '原題型已停用，請重新設定題型、選項與正確答案後儲存。';
        controller.renderQuestions();
    }

    async reloadQuestions() {
        const controller = this;
        const editingId = Number(controller.questionForm.elements.id.value);
        controller.complianceQuestions = await controller.request('/api/admin/compliance/questions');
        const item = controller.complianceQuestions.find(row => row.id === editingId);
        if (item) controller.editQuestion(item);
        else if (editingId) controller.resetQuestionEditor();
        else controller.renderQuestions();
    }

    setQuestionType(type) {
        const controller = this;
        type = Object.hasOwn(controller.questionTypeNames, type) ? type : 'single_choice';
        controller.questionForm.elements.question_type.value = type;
        controller.questionTypeTabs.querySelectorAll('[data-question-type]').forEach(button =>
            button.classList.toggle('active', button.dataset.questionType === type));
        const essay = type === 'essay', reading = type === 'reading';
        controller.passageField.hidden = !reading;
        controller.optionsField.hidden = essay;
        controller.answersField.hidden = essay;
        controller.explanationField.hidden = essay;
        controller.essayHint.hidden = !essay;
        controller.questionDomain.value = essay ? 'practical' : 'academic';
        controller.questionForm.elements.passage.required = reading;
        controller.questionForm.elements.options.required = !essay;
        controller.questionForm.elements.answers.required = !essay;
        controller.questionForm.elements.explanation.required = !essay && controller.questionForm.elements.status.value === 'published'
    }

    renderQuestions() {
        const controller = this;
        const keyword = controller.questionSearch.value.trim().toLowerCase(), statusFilter = controller.questionStatusFilter.value,
            visibleQuestions = controller.complianceQuestions.filter(item => (!statusFilter || item.status === statusFilter) &&
                (!controller.questionSubjectFilter.value || String(item.subject_id) === controller.questionSubjectFilter.value) &&
                (!controller.questionChapterFilter.value || String(item.chapter_id) === controller.questionChapterFilter.value) &&
                (!keyword || `${item.subject} ${item.chapter} ${item.question}`.toLowerCase().includes(keyword)))
                .sort((left, right) => Number(left.id) - Number(right.id));
        const visibleIds = new Set(visibleQuestions.map(item => item.id));
        // 批次操作只保留畫面可見的勾選項目，避免搜尋後誤改隱藏題目。
        controller.selectedQuestionIds.forEach(id => {
            if (!visibleIds.has(id)) controller.selectedQuestionIds.delete(id);
        });
        const editingId = Number(controller.questionForm.elements.id.value);
        view.replace(controller.questionList, view.list(visibleQuestions.map(item => view.create('mis-render-questions-2', {
            "data-question-row": (item.id),
            "class": (item.status === 'published' ? '' : 'inactive') + " " + (item.id === editingId ? 'selected' : ''),
            "aria-selected": (item.id === editingId),
            "data-question-select": (item.id),
            "aria-label": "勾選題目：" + (item.question),
            "checked": Boolean(controller.selectedQuestionIds.has(item.id) ? 'checked' : ''),
            "data-question-edit": (item.id),
            "class-2": "employment-status " + (item.status === 'published' ? 'active' : 'inactive'),
            "item-question": item.question,
            "domain-practical": item.domain === 'practical' ? '術科' : '學科',
            "item-admin_locked": item.admin_locked ? ' · 管理員保護' : '',
            "parse_warnings-length": item.parse_warnings?.length ? ` · ${item.parse_warnings.length} 項解析警告` : '',
            "item-subject": item.subject || '未分類',
            "item-category": item.chapter || item.category || '未分類',
            "item-question_type": controller.questionTypeNames[item.question_type] || '已停用題型',
            "item-status": controller.questionStatusNames[item.status] || item.status,
        })), '') || view.create('mis-render-questions'));
        document.querySelector('#questionCount').textContent = `${visibleQuestions.length} / ${controller.complianceQuestions.length} 題`;
        controller.updateQuestionControls();
    }

    renderEssayAnswers() {
        const controller = this;
        view.replace(controller.essayAnswerList, controller.essayAnswers.length ? view.list(controller.essayAnswers.map(item => view.create('mis-render-essay-answers-3', {
            "data-essay-review": (item.id),
            "value": (item.feedback || ''),
            "item-category": item.category,
            "item-question": item.question,
            "item-status": item.status,
            "item-employee_id": item.employee_id,
            "item-employee_name": item.employee_name,
            "item-answer_text": item.answer_text,
            "feedback-p": item.feedback ? view.create('mis-render-essay-answers-2', { "item-feedback": item.feedback }) : '',
        })), '') : view.create('mis-render-essay-answers'))
    }

    async loadUploadSettings() {
        const controller = this;
        controller.sopUploadSettings = await controller.request('/api/admin/manuals/upload-settings');
        document.querySelector('#SopDoc').accept = controller.sopUploadSettings.extensions.join(',');
        document.querySelector('#sopUploadHelp').textContent = `儲存至 ${controller.sopUploadSettings.directory}；每份最多 ${controller.sopUploadSettings.max_bytes / 1024 / 1024} MB。上傳後請按同步匯入，同名文件不會覆寫。`;
        controller.sopUploadForm.querySelector('[type="submit"]').disabled = false;
    }
}

export const MisPage = new MisController();
