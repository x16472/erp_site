export const SQLPlayground = {
    initialized: false,
    init() {
        if (this.initialized) return;
        this.initialized = true;
        const $ = id => document.getElementById(id);
        const status = $('playerState');
        const sendBtn = $('sql-send');
        const sqlInput = $('sql-input');
        const sqlResult = $('sql-result');
    }
};