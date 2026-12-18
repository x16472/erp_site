import { apiData } from "../api.js";
export class ImageCaptcha {
    constructor(imgSelector, options = {}) {
        this.imgElement = document.querySelector(imgSelector);
        this.width = options.width || 200;
        this.height = options.height || 40;
        this.token = ''; // 儲存後端回傳的token
        this.refreshPromise = null;
        this.onRefresh = options.onRefresh;
        this.onError = options.onError;

        this.init();
    }

    init() {
        if (!this.imgElement) return;
        this.imgElement.style.cursor = 'pointer';
        this.imgElement.addEventListener('click', () => {
            const result = this.onRefresh ? this.onRefresh() : this.refresh();
            Promise.resolve(result).catch(error => this.onError?.(error));
        });
    }

    async refresh() {
        if (!this.imgElement) throw new Error('找不到驗證碼圖片');
        if (this.refreshPromise) return this.refreshPromise;
        this.token = '';
        this.refreshPromise = this.loadImage();
        try { await this.refreshPromise; }
        finally { this.refreshPromise = null; }
    }

    async loadImage() {

        // 1. 向後端請求新題目與 token（對齊 contact-form.js 的 API）
        const data = await apiData('/api/contact/challenge');
        const textToDraw = String(data.code ?? data.question ?? '');
        if (!data.token || !/^[0-9]{4}$/.test(textToDraw)) throw new Error('驗證碼回應格式不正確');

        const canvas = document.createElement('canvas');
        canvas.width = this.width;
        canvas.height = this.height;
        const ctx = canvas.getContext('2d');

        // 2. 填充背景色 + 繪製干擾圖形（使用Canvas畫圖程式，帶進textToDraw）
        ctx.fillStyle = this.#randomColor(220, 250);
        ctx.fillRect(0, 0, this.width, this.height);

        // 3. 逐字繪製文字（注意 [...textToDraw] 要有三個點展開每個字元）
        [...textToDraw].forEach((char, i) => {
            const fontSize = Math.floor(this.height * 0.65);
            ctx.font = `bold ${fontSize}px sans-serif`;
            ctx.fillStyle = this.#randomColor(50, 160);
            ctx.textBaseline = 'middle';

            // 根據實際題目字數動態計算 X 軸間距
            const x = (this.width / (textToDraw.length + 1)) * (i + 0.8);
            const y = this.height / 2;
            const angle = (Math.random() - 0.5) * 0.4; // 隨機傾斜

            ctx.save();
            ctx.translate(x, y);
            ctx.rotate(angle);
            ctx.fillText(char, 0, 0);
            ctx.restore();
        });

        // 4. 繪製干擾線
        for (let i = 0; i < 4; i++) {
            ctx.strokeStyle = this.#randomColor(100, 200);
            ctx.beginPath();
            ctx.moveTo(Math.random() * this.width, Math.random() * this.height);
            ctx.lineTo(Math.random() * this.width, Math.random() * this.height);
            ctx.stroke();
        }

        // 5. 輸出成圖片塞入<img>
        this.imgElement.src = canvas.toDataURL('image/png');
        this.token = data.token;
    }

    // 私有方法：產生隨機 RGB 顏色
    #randomColor(min, max) {
        const r = Math.floor(Math.random() * (max - min) + min);
        const g = Math.floor(Math.random() * (max - min) + min);
        const b = Math.floor(Math.random() * (max - min) + min);
        return `rgb(${r},${g},${b})`;
    }
}
