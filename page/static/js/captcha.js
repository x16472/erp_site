export class ImageCaptcha {
    constructor(imgSelector, options = {}) {
        this.imgElement = document.querySelector(imgSelector);
        this.width = options.width || 200;
        this.height = options.height || 40;
        this.length = options.length || 4;
        this.code = '';

        this.init();
    }

    init() {
        if (!this.imgElement) return;
        this.imgElement.style.cursor = 'pointer';
        this.imgElement.addEventListener('click', () => this.refresh());
        this.refresh();
    }

    refresh() {
        const canvas = document.createElement('canvas');
        canvas.width = this.width;
        canvas.height = this.height;
        const ctx = canvas.getContext('2d');

        // 1. 填充背景色
        ctx.fillStyle = this.#randomColor(220, 250);
        ctx.fillRect(0, 0, this.width, this.height);

        // 2. 產生隨機驗證碼文字 (排除易混淆的 0, O, 1, I)
        const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
        this.code = Array.from({ length: this.length }, () =>
            chars[Math.floor(Math.random() * chars.length)]
        ).join('');

        // 3. 繪製文字（帶隨機旋轉角度）
        [...this.code].forEach((char, i) => {
            const fontSize = Math.floor(this.height * 0.65);
            ctx.font = `bold ${fontSize}px sans-serif`;
            ctx.fillStyle = this.#randomColor(50, 160);
            ctx.textBaseline = 'middle';

            const x = (this.width / (this.length + 1)) * (i + 0.8);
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
    }

    // 驗證輸入是否正確（不分大小寫）
    validate(userInput) {
        return userInput.trim().toUpperCase() === this.code;
    }

    // 私有方法：產生隨機 RGB 顏色
    #randomColor(min, max) {
        const r = Math.floor(Math.random() * (max - min) + min);
        const g = Math.floor(Math.random() * (max - min) + min);
        const b = Math.floor(Math.random() * (max - min) + min);
        return `rgb(${r},${g},${b})`;
    }
}
