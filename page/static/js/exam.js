import { TemplateView } from "./api/template-view.js";
const view = new TemplateView();

import { apiData, employeeLoginUrl, jsonRequest } from './api.js';
import { ManualReader } from "./exam/manuals.js";

class ExamController {
    constructor() {
        this.initialized = false;
        this.syncFloatingTools = this.syncFloatingTools.bind(this);
        this.showAcademic = this.showAcademic.bind(this);
        this.renderBlocks = this.renderBlocks.bind(this);
        this.renderCatalog = this.renderCatalog.bind(this);
        this.openSetup = this.openSetup.bind(this);
        this.sessionQuestion = this.sessionQuestion.bind(this);
        this.answerValues = this.answerValues.bind(this);
        this.renderAnswerArea = this.renderAnswerArea.bind(this);
        this.renderNavigator = this.renderNavigator.bind(this);
        this.renderQuestion = this.renderQuestion.bind(this);
        this.utcMilliseconds = this.utcMilliseconds.bind(this);
        this.startTimer = this.startTimer.bind(this);
        this.openSession = this.openSession.bind(this);
        this.saveCurrent = this.saveCurrent.bind(this);
        this.navigateQuestion = this.navigateQuestion.bind(this);
        this.submitSession = this.submitSession.bind(this);
        this.renderReviewQuestion = this.renderReviewQuestion.bind(this);
        this.renderResult = this.renderResult.bind(this);
        this.loadWrong = this.loadWrong.bind(this);
        this.loadPractical = this.loadPractical.bind(this);
        this.loadCatalog = this.loadCatalog.bind(this);
    }

    init() {
        const controller = this;
        if (this.initialized) return;
        this.initialized = true;
        controller.manualPanel = document.querySelector('#sop_doc');
        controller.manuals = new ManualReader(controller.manualPanel);
        controller.manuals.init();
        controller.csrf = '';
        controller.catalog = {
            subjects: [], chapters: [], sources: []
        };
        controller.activeSubject = null;
        controller.activeSession = null;
        controller.questionIndex = 0;
        controller.timerHandle = null;
        controller.submissionPending = false;
        controller.pendingSave = Promise.resolve();
        controller.$ = selector => document.querySelector(selector);
        controller.request = (path, options = {}) => apiData(path, options, '題庫服務暫時無法使用');
        controller.writeRequest = (path, payload) => jsonRequest(path, payload, {
            csrf: controller.csrf, fallbackMessage: '題庫服務暫時無法使用'
        });
        controller.examPanel = controller.$('#examPanel');
        controller.academicPanel = controller.$('#academicPanel');
        controller.practicalPanel = controller.$('#practicalPanel');
        controller.academicHome = controller.$('#academicHome');
        controller.subjectGrid = controller.$('#subjectGrid');
        controller.setupView = controller.$('#setupView');
        controller.setupForm = controller.$('#setupForm');
        controller.setupStatus = controller.$('#setupStatus');
        controller.chapterChoices = controller.$('#chapterChoices');
        controller.sourceChoices = controller.$('#sourceChoices');
        controller.sessionView = controller.$('#sessionView');
        controller.resultView = controller.$('#resultView');
        controller.wrongView = controller.$('#wrongView');
        controller.questionNavigator = controller.$('#questionNavigator');
        controller.questionContent = controller.$('#questionContent');
        controller.answerArea = controller.$('#answerArea');
        controller.answerFeedback = controller.$('#answerFeedback');
        controller.sessionProgress = controller.$('#sessionProgress');
        controller.floatingTools = controller.$('#examFloatingTools');
        controller.sessionClock = controller.$('#sessionClock');
        controller.floatingViewport = matchMedia('(min-width: 680px)');
        controller.clockHome = document.createComment('計時器原始位置');
        controller.navigatorHome = document.createComment('題號導覽原始位置');
        controller.sessionClock.before(controller.clockHome);
        controller.questionNavigator.before(controller.navigatorHome);
        controller.floatingViewport.addEventListener('change', controller.syncFloatingTools);
        controller.syncFloatingTools();
        controller.answerArea.addEventListener('change', () => {
            if (controller.activeSession?.mode === 'mock' && !controller.activeSession.expired) {
                controller.saveCurrent(false).catch(error => { controller.answerFeedback.textContent = error.message; });
            }
        });
        controller.examPanel.onclick = event => {
            const button = event.target.closest('[data-panel]');
            if (!button) return;
            controller.examPanel.querySelectorAll('button').forEach(item => item.classList.toggle('active', item === button));
            const academic = button.dataset.panel === 'academic';
            controller.academicPanel.hidden = !academic;
            controller.practicalPanel.hidden = button.dataset.panel !== 'practical';
            controller.manualPanel.hidden = button.dataset.panel !== 'sop_doc';
            controller.syncFloatingTools();
            if (button.dataset.panel === 'practical') controller.loadPractical().catch(error => view.replace(controller.$('#practicalList'), view.create('exam-init-3', { "error-message": error.message })));
            if (!controller.manualPanel.hidden) controller.manuals.load();
        };
        controller.subjectGrid.onclick = event => {
            const button = event.target.closest('[data-subject]');
            if (button) controller.openSetup(button.dataset.subject)
        };
        controller.$('#cancelSetup').onclick = () => controller.showAcademic(controller.academicHome);
        controller.setupForm.onchange = event => {
            if (event.target.name === 'mode') controller.setupForm.elements.question_count.disabled = event.target.value === 'mock'
        };
        controller.setupForm.onsubmit = async event => {
            event.preventDefault();
            const values = new FormData(controller.setupForm);
            controller.setupStatus.textContent = '正在建立題組…';
            const startButton = controller.setupForm.querySelector('[type="submit"]');
            if (startButton.disabled) return;
            startButton.disabled = true;
            try {
                const requestStarted = performance.now();
                const session = await controller.writeRequest('/api/training/session/start', {
                    subject_id: Number(values.get('subject_id')),
                    mode: values.get('mode'),
                    question_count: Number(values.get('question_count')),
                    chapter_ids: values.getAll('chapter_id').map(Number),
                    source_ids: values.getAll('source_id').map(Number),
                    question_types: values.getAll('question_type')
                }); await controller.openSession(session, requestStarted)
            } catch (error) {
                controller.setupStatus.className = 'error-note';
                controller.setupStatus.textContent = error.message
            } finally { startButton.disabled = false; }
        };
        controller.questionNavigator.onclick = event => {
            const button = event.target.closest('[data-question-index]');
            if (button) controller.navigateQuestion(Number(button.dataset.questionIndex))
        };
        controller.$('#previousQuestion').onclick = () => {
            if (controller.questionIndex > 0) controller.navigateQuestion(controller.questionIndex - 1)
        };
        controller.$('#nextQuestion').onclick = () => {
            if (controller.questionIndex < controller.activeSession.questions.length - 1) controller.navigateQuestion(controller.questionIndex + 1)
        };
        controller.$('#flagQuestion').onclick = async () => {
            if (controller.activeSession.expired || controller.submissionPending) return;
            const question = controller.sessionQuestion();
            question.flagged = !question.flagged;
            await controller.saveCurrent(false);
            controller.renderQuestion()
        };
        controller.$('#saveAnswer').onclick = () => controller.saveCurrent().catch(error => controller.answerFeedback.textContent = error.message);
        controller.$('#submitSession').onclick = () => controller.submitSession(false);
        controller.$('#resumeSession').onclick = async () => {
            const started = performance.now();
            try { await controller.openSession(await controller.request(`/api/training/session?id=${encodeURIComponent(controller.catalog.resumable.id)}`), started); }
            catch (error) { controller.$('#apiState').textContent = error.message; }
        };
        controller.$('#openWrong').onclick = () => controller.loadWrong().catch(error => view.replace(controller.$('#wrongList'), view.create('exam-init-2', { "error-message": error.message })));
        controller.$('#closeWrong').onclick = () => controller.showAcademic(controller.academicHome);
        controller.$('#wrongList').onclick = async event => {
            const button = event.target.closest('[data-remove-wrong]');
            if (!button) return; await controller.writeRequest('/api/training/wrong/remove',
                { question_id: Number(button.dataset.removeWrong) });
            button.closest('[data-wrong-card]').remove();
            await controller.loadCatalog()
        };
        controller.$('#practicalList').onsubmit = async event => {
            const form = event.target.closest('[data-practical]');
            if (!form) return; event.preventDefault();
            const status = form.querySelector('p');
            status.textContent = '送出中…';
            try {
                await controller.writeRequest('/api/training/practical/answer',
                    {
                        question_id: Number(form.dataset.practical),
                        answers: [],
                        answer_text: form.elements.answer_text.value
                    }); status.className = 'success-note';
                status.textContent = '已送交人工審核。';
                form.elements.answer_text.disabled = true
            } catch (error) {
                status.className = 'error-note';
                status.textContent = error.message
            }
        };
        controller.request('/api/employee/session').then(session => {
            if (!session.authenticated) return location.replace(employeeLoginUrl);
            controller.csrf = session.csrf;
            return controller.loadCatalog()
        }).then(() => {
            controller.$('#apiState').textContent = '題庫資料已同步';
            controller.$('#apiState').classList.add('ok')
        }).catch(error => {
            controller.$('#apiState').textContent = '題庫服務未連線';
            view.replace(controller.subjectGrid, view.create('exam-init', { "error-message": error.message }))
        });
    }

    syncFloatingTools() {
        const controller = this;
        const floating = controller.floatingViewport.matches && !controller.sessionView.hidden && !controller.academicPanel.hidden;
        controller.floatingTools.hidden = !floating;
        document.body.classList.toggle('exam-has-floating-tools', floating);
        if (floating) {
            controller.floatingTools.append(controller.sessionClock, controller.questionNavigator);
        } else {
            controller.clockHome.after(controller.sessionClock);
            controller.navigatorHome.after(controller.questionNavigator);
        }
    }

    showAcademic(view) {
        const controller = this;
        [controller.academicHome, controller.setupView, controller.sessionView, controller.resultView, controller.wrongView].forEach(item => item.hidden = item !== view);
        controller.syncFloatingTools();
    }

    renderBlocks(blocks) {
        const controller = this;
        return view.list((blocks || []).map(block => {
            if (block.type === 'image') return view.create('exam-render-blocks-3', { "src": "/api/training/image?name=" + (encodeURIComponent(block.content)) });
            if (block.type === 'code') return view.create('exam-render-blocks-2', { "block-content": block.content });
            return view.create('exam-render-blocks', { "block-content": block.content });
        }), '');
    }

    renderCatalog() {
        const controller = this;
        const subjects = controller.catalog.subjects.filter(item => item.domain === 'academic');
        view.replace(controller.subjectGrid, subjects.length ? view.list(subjects.map(subject => {
            const chapters = controller.catalog.chapters.filter(item => item.subject_id === subject.id);
            return view.create('exam-render-catalog-4', {
                "data-subject": (subject.id),
                "subject-name": subject.name,
                "subject-question_count": subject.question_count,
                "subject-mock_question_count": subject.mock_question_count,
                "small-small": view.list(chapters.map(chapter => view.create('exam-render-catalog-3', {
                    "value": (Number(chapter.progress_percent) || 0),
                    "aria-label": (chapter.name) + "練習進度",
                    "chapter-name": chapter.name,
                    "chapter-attempted_count": chapter.attempted_count,
                    "chapter-question_count": chapter.question_count,
                })), '') || view.create('exam-render-catalog-2'),
            })
        }), '') : view.create('exam-render-catalog'));
    }

    openSetup(subjectId) {
        const controller = this;
        controller.activeSubject = controller.catalog.subjects.find(item => item.id === Number(subjectId));
        if (!controller.activeSubject) return;
        controller.setupForm.reset();
        controller.setupForm.elements.subject_id.value = controller.activeSubject.id;
        controller.$('#setupTitle').textContent = controller.activeSubject.name;
        controller.$('#setupMeta').textContent = `模擬考規則：${controller.activeSubject.mock_question_count} 題／${controller.activeSubject.mock_duration_minutes} 分鐘／${controller.activeSubject.mock_pass_score} 分及格`;
        controller.$('#mockRule').textContent = controller.$('#setupMeta').textContent.replace('模擬考規則：', '');
        const chapters = controller.catalog.chapters.filter(item => item.subject_id === controller.activeSubject.id);
        view.replace(controller.chapterChoices, view.list(chapters.map(item => view.create('exam-open-setup-4', {
            "value": (item.id),
            "item-code": item.code,
            "item-name": item.name,
            "item-question_count": item.question_count,
        })), '') || view.create('exam-open-setup-3')); const sources = controller.catalog.sources.filter(item => item.subject_id === controller.activeSubject.id);
        view.replace(controller.sourceChoices, view.list(sources.map(item => view.create('exam-open-setup-2', { "value": (item.id), "item-title": item.title })), '') || view.create('exam-open-setup'));
        controller.setupStatus.textContent = '';
        controller.showAcademic(controller.setupView)
    }

    sessionQuestion() {
        const controller = this;
        return controller.activeSession.questions[controller.questionIndex]
    }

    answerValues(question) {
        const controller = this;
        return [...controller.answerArea.querySelectorAll('[name="answer"]:checked')].map(input => Number(input.value))
    }

    renderAnswerArea(question) {
        const controller = this;
        const saved = question.response?.answers || [];
        const multiple = question.question_type === 'multiple_choice';
        view.replace(controller.answerArea, view.list((question.options || []).map((option, index) => view.create('exam-render-answer-area', {
            "type": (multiple ? 'checkbox' : 'radio'),
            "value": (index),
            "checked": Boolean(saved.includes(index) ? 'checked' : ''),
            "65-index": String.fromCharCode(65 + index),
            "option": option,
        })), ''))
    }

    renderNavigator() {
        const controller = this;
        view.replace(controller.questionNavigator, view.list(controller.activeSession.questions.map((question, index) => view.create('exam-render-navigator', {
            "class": (index === controller.questionIndex ? 'active' : '') + " " + (question.response?.answers?.length ? 'answered' : '') + " " + (question.flagged ? 'flagged' : ''),
            "data-question-index": (index),
            "index-1": index + 1,
        })), ''))
    }

    renderQuestion() {
        const controller = this;
        const question = controller.sessionQuestion();
        if (!question) return;
        controller.$('#sessionMode').textContent = controller.activeSession.mode === 'mock' ? '模擬考' : '分類練習';
        controller.$('#sessionTitle').textContent = `${question.subject}｜${question.chapter}`;
        controller.sessionProgress.value = (controller.questionIndex + 1) / controller.activeSession.questions.length * 100;
        view.replace(controller.questionContent, view.create('exam-render-question-2', {
            "questionindex-1": controller.questionIndex + 1,
            "questions-length": controller.activeSession.questions.length,
            "question-source": question.source || '人工建立',
            "question-source_locator": question.source_locator || '',
            "passage-article": question.passage ? view.create('exam-render-question', { "question-passage": question.passage }) : '',
            "question-content_blocks": controller.renderBlocks(question.content_blocks),
        }));
        controller.renderAnswerArea(question); controller.answerFeedback.textContent = '';
        controller.$('#previousQuestion').disabled = controller.questionIndex === 0;
        controller.$('#nextQuestion').disabled = controller.questionIndex === controller.activeSession.questions.length - 1;
        controller.$('#flagQuestion').classList.toggle('active', Boolean(question.flagged));
        controller.$('#submitSession').textContent = controller.activeSession.mode === 'mock' ? '交卷' : '完成練習';
        controller.renderNavigator()
    }

    utcMilliseconds(value) {
        const controller = this;
        if (!value) return NaN;
        const text = String(value);
        return Date.parse(/(?:Z|[+-]\d{2}:\d{2})$/i.test(text) ? text : `${text}Z`);
    }

    async startTimer(requestStarted = performance.now()) {
        const controller = this;
        clearInterval(controller.timerHandle);
        controller.timerHandle = null;
        const session = controller.activeSession;
        controller.$('#sessionClock').hidden = session.mode !== 'mock';
        if (session.mode !== 'mock') return;
        controller.$('#countdown').textContent = '校時中…';
        const expiresAt = controller.utcMilliseconds(session.expires_at);
        if (!Number.isFinite(expiresAt)) throw new Error('模擬考缺少有效的到期時間，請重新讀取題組。');
        let deadline, lastSync = performance.now(), syncing = false;
        const initialTime = controller.utcMilliseconds(session.server_time);
        if (Number.isFinite(initialTime)) {
            deadline = performance.now() + expiresAt - initialTime - (performance.now() - requestStarted) / 2;
        } else {
            const started = performance.now();
            const time = await controller.request('/api/time', { cache: 'no-store' });
            if (!Number.isFinite(Number(time.unix_ms))) throw new Error('無法取得模擬考計時資料。');
            deadline = performance.now() + expiresAt - Number(time.unix_ms) - (performance.now() - started) / 2;
        }
        if (controller.activeSession !== session) return;
        const tick = () => {
            if (controller.activeSession !== session || session.status === 'submitted') return;
            const remaining = Math.max(0, Math.ceil((deadline - performance.now()) / 1000));
            controller.$('#countdown').textContent = `${String(Math.floor(remaining / 60)).padStart(2, '0')}:${String(remaining % 60).padStart(2, '0')}`;
            if (remaining === 0) {
                clearInterval(controller.timerHandle);
                controller.timerHandle = null;
                session.expired = true;
                controller.answerArea.querySelectorAll("input").forEach(input => { input.disabled = true; });
                controller.$("#saveAnswer").disabled = true;
                controller.$("#flagQuestion").disabled = true;
                controller.submitSession(true);
                return;
            }
            if (!syncing && performance.now() - lastSync >= 60000) {
                syncing = true;
                const started = performance.now();
                controller.request('/api/time', { cache: 'no-store' }).then(time => {
                    if (controller.activeSession === session && Number.isFinite(Number(time.unix_ms))) {
                        deadline = performance.now() + expiresAt - Number(time.unix_ms) - (performance.now() - started) / 2;
                    }
                }).catch(() => {
                    controller.answerFeedback.textContent = '暫時無法校時，持續依前次伺服器時間倒數。';
                }).finally(() => { syncing = false; lastSync = performance.now(); });
            }
        };
        controller.timerHandle = setInterval(tick, 1000);
        tick();
    }

    async openSession(session, requestStarted = performance.now()) {
        const controller = this;
        clearInterval(controller.timerHandle);
        controller.activeSession = session;
        controller.questionIndex = 0;
        controller.submissionPending = false;
        controller.pendingSave = Promise.resolve();
        if (session.status === 'submitted') return controller.renderResult(session);
        if (!session.questions?.length) throw new Error('此題組沒有可作答的題目。');
        controller.showAcademic(controller.sessionView);
        controller.renderQuestion();
        controller.$('#submitSession').disabled = false;
        controller.$('#saveAnswer').disabled = false;
        controller.$('#flagQuestion').disabled = false;
        try { await controller.startTimer(requestStarted); } catch (error) {
            controller.$('#countdown').textContent = '計時失敗';
            controller.answerFeedback.textContent = error.message;
            controller.answerFeedback.className = 'quiz-feedback error-note';
        }
    }

    async saveCurrent(showMessage = true) {
        const controller = this;
        const session = controller.activeSession, question = controller.sessionQuestion(), answers = controller.answerValues(question);
        const payload = { session_id: session.id, order: question.order, response: { answers }, flagged: Boolean(question.flagged) };
        question.response = { answers };
        const task = controller.pendingSave.catch(() => { }).then(() => controller.writeRequest('/api/training/session/answer', payload));
        controller.pendingSave = task;
        const result = await task;
        if (controller.activeSession !== session || session.status === 'submitted') return result;
        if (session.mode === 'practice') {
            controller.answerFeedback.textContent = `${result.correct ? '答對了。' : '答案不正確。'} ${result.explanation || '此題尚無解析。'}`;
            controller.answerFeedback.className = `quiz-feedback ${result.correct ? 'success-note' : 'error-note'}`;
        } else if (showMessage) controller.answerFeedback.textContent = '答案已儲存。';
        controller.renderNavigator();
        return result;
    }

    async navigateQuestion(index) {
        const controller = this;
        if (controller.activeSession.expired || controller.submissionPending) return;
        if (controller.activeSession.mode === 'mock') {
            try { await controller.saveCurrent(false) } catch (error) {
                controller.answerFeedback.textContent = error.message;
                return
            }
        } controller.questionIndex = index; controller.renderQuestion()
    }

    async submitSession(timeout = false) {
        const controller = this;
        if (controller.submissionPending || !controller.activeSession || controller.activeSession.status === 'submitted') return;
        timeout = timeout || Boolean(controller.activeSession.expired);
        if (!timeout && controller.activeSession.mode === 'mock') {
            const unanswered = controller.activeSession.questions.filter((question, index) => {
                const answers = index === controller.questionIndex ? controller.answerValues(question) : (question.response?.answers || []);
                return !answers.length;
            }).length;
            if (!confirm(`確定要交卷嗎？目前尚有 ${unanswered} 題未作答，仍會一併送出。`)) return;
        }
        controller.submissionPending = true;
        controller.$('#submitSession').disabled = true;
        try {
            if (timeout) await controller.pendingSave.catch(() => { });
            else await controller.saveCurrent(false);
            const result = await controller.writeRequest('/api/training/session/submit', { session_id: controller.activeSession.id });
            controller.renderResult(result);
        } catch (error) {
            controller.answerFeedback.textContent = `${error.message}${timeout ? ' 時間已到，請按交卷重試。' : ''}`;
            controller.answerFeedback.className = 'quiz-feedback error-note';
        } finally {
            controller.submissionPending = false;
            controller.$('#submitSession').disabled = false;
        }
    }

    renderReviewQuestion(question) {
        const controller = this;
        const answerText = (question.answers || []).map(value => typeof value === 'number' ? String.fromCharCode(65 + value) : value).join('、') || '由人工審核'; return view.create('exam-render-review-question', {
            "class": "review-question " + (question.correct ? 'correct' : 'wrong'),
            "question-order": question.order,
            "question-correct": question.correct ? '答對' : '答錯或未作答',
            "question-content_blocks": controller.renderBlocks(question.content_blocks),
            "answertext": answerText,
            "question-explanation": question.explanation || '此題尚無解析。',
        })
    }

    renderResult(session) {
        const controller = this;
        clearInterval(controller.timerHandle);
        controller.activeSession = session;
        controller.showAcademic(controller.resultView);
        const passScore = session.config?.pass_score,
            passed = passScore == null || Number(session.score) >= Number(passScore),
            chapterMap = {};
        session.questions.forEach(question => {
            const name = question.chapter || '未分類';
            chapterMap[name] ??= { total: 0, correct: 0 };
            chapterMap[name].total++;
            chapterMap[name].correct += question.correct ? 1 : 0
        });
        const chapterStats = view.list(Object.entries(chapterMap).map(([name, value]) =>
            view.create('exam-render-result-3', {
                "name": name,
                "value-total": Math.round(value.correct * 100 / value.total),
                "value-correct": value.correct,
                "value-total-2": value.total,
            })), '');
        view.replace(controller.resultView, view.create('exam-render-result-2', {
            "passed": passed ? '已完成本次題組' : '本次尚未達及格標準',
            "tofixed-1": Number(session.score || 0).toFixed(1),
            "passscore-p": passScore != null ? view.create('exam-render-result', { "passscore": passScore }) : '',
            "chapterstats": chapterStats,
            "renderreviewquestion-join": view.list(session.questions.map(controller.renderReviewQuestion)),
        }));
        controller.resultView.querySelector('#backToSubjects').onclick = async () => {
            await controller.loadCatalog();
            controller.showAcademic(controller.academicHome)
        }
    }

    async loadWrong() {
        const controller = this;
        controller.showAcademic(controller.wrongView);
        const items = await controller.request('/api/training/wrong');
        view.replace(controller.$('#wrongList'), items.length ? view.list(items.map(item => view.create('exam-load-wrong-2', {
            "data-wrong-card": (item.id),
            "data-remove-wrong": (item.id),
            "item-subject": item.subject,
            "item-chapter": item.chapter,
            "item-content_blocks": controller.renderBlocks(item.content_blocks),
            "value-join": (item.answers || []).map(value => typeof value === 'number' ? String.fromCharCode(65 + value) : value).join('、'),
            "item-explanation": item.explanation || '此題尚無解析。',
        })), '') : view.create('exam-load-wrong'))
    }

    async loadPractical() {
        const controller = this;
        const items = await controller.request('/api/training/practical');
        view.replace(controller.$('#practicalList'), items.length ? view.list(items.map(item => view.create('exam-load-practical-3', {
            "data-practical": (item.id),
            "item-subject": item.subject,
            "item-chapter": item.chapter || '未分類',
            "item-answer_status": item.answer_status || '尚未作答',
            "item-content_blocks": controller.renderBlocks(item.content_blocks),
            "feedback-p": item.feedback ? view.create('exam-load-practical-2', { "item-feedback": item.feedback }) : '',
        })), '') : view.create('exam-load-practical'))
    }

    async loadCatalog() {
        const controller = this;
        controller.catalog = await controller.request('/api/training/catalog');
        controller.$('#resumeSession').hidden = !controller.catalog.resumable;
        controller.$('#wrongCount').textContent = String(controller.catalog.wrong_count || 0);
        controller.renderCatalog()
    }
}

export const ExamPage = new ExamController();
