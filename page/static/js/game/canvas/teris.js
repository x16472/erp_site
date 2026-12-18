import { TemplateView } from "../../api/template-view.js";
const view = new TemplateView();

import { CanvasSurface } from './setup.js';
import { Theme } from "../../theme.js";

class TetrisController {
    constructor() {
        this.initialized = false;
        this.createBoard = this.createBoard.bind(this);
        this.createPiece = this.createPiece.bind(this);
        this.randomType = this.randomType.bind(this);
        this.drawBlock = this.drawBlock.bind(this);
        this.drawBoard = this.drawBoard.bind(this);
        this.drawPiece = this.drawPiece.bind(this);
        this.drawGhost = this.drawGhost.bind(this);
        this.drawPreview = this.drawPreview.bind(this);
        this.drawNextPieces = this.drawNextPieces.bind(this);
        this.drawHoldPiece = this.drawHoldPiece.bind(this);
        this.holdPiece = this.holdPiece.bind(this);
        this.collide = this.collide.bind(this);
        this.merge = this.merge.bind(this);
        this.clearLines = this.clearLines.bind(this);
        this.updateUI = this.updateUI.bind(this);
        this.rotate = this.rotate.bind(this);
        this.rotatePiece = this.rotatePiece.bind(this);
        this.drop = this.drop.bind(this);
        this.hardDrop = this.hardDrop.bind(this);
        this.spawnPiece = this.spawnPiece.bind(this);
        this.endGame = this.endGame.bind(this);
        this.gameLoop = this.gameLoop.bind(this);
        this.startGame = this.startGame.bind(this);
        this.togglePause = this.togglePause.bind(this);
        this.handleKeydown = this.handleKeydown.bind(this);
    }

    init({ onStatus = () => { } } = {}) {
        const controller = this;
        controller.onStatus = onStatus;
        if (this.initialized) return this.controller;
        controller.teris_canvas = document.getElementById('teris_canvas');
        if (!controller.teris_canvas) return;
        this.initialized = true;
        controller.ctx = new CanvasSurface(controller.teris_canvas).context;
        controller.nextCanvas = document.getElementById('teris-next-canvas');
        controller.nextCtx = new CanvasSurface(controller.nextCanvas).context;
        controller.holdCanvas = document.getElementById('teris-hold-canvas');
        controller.holdCtx = new CanvasSurface(controller.holdCanvas).context;
        controller.overlay = document.getElementById('teris-overlay');
        controller.terisPanel = controller.teris_canvas.closest('.panel');
        controller.COLS = 10;
        controller.ROWS = 20;
        controller.BLOCK = 30;
        controller.NEXT_COUNT = 5;
        controller.PREVIEW_HEIGHT = 90;
        controller.COLORS = [
            null,
            '#00d2ff', // I - 青
            '#ffd700', // O - 黃
            '#bf5fff', // T - 紫
            '#5fff7f', // S - 綠
            '#ff5f5f', // Z - 紅
            '#5f9fff', // J - 藍
            '#ff9f3f', // L - 橙
            // --- 擴充 8~15 (搭配高辨識度霓虹色系) ---
            '#adc000', // 8:  亮黃綠
            '#ff66c4', // 9:  亮粉紅
            '#38ef7d', // 10: 翡翠薄荷綠
            '#ff2a85', // 11: 桃紅/洋紅
            '#4deeea', // 12: 螢光水藍
            '#ffbe0b', // 13: 琥珀金
            '#8338ec', // 14: 電光靛紫
            '#fb5607', // 15: 烈焰橘紅
        ];
        controller.SHAPES = [
            null,
            [[0, 0, 0, 0], [1, 1, 1, 1], [0, 0, 0, 0], [0, 0, 0, 0]], // I
            [[2, 2], [2, 2]],                               // O
            [[0, 3, 0], [3, 3, 3], [0, 0, 0]],                   // T
            [[0, 4, 4], [4, 4, 0], [0, 0, 0]],                   // S
            [[5, 5, 0], [0, 5, 5], [0, 0, 0]],                   // Z
            [[6, 0, 0], [6, 6, 6], [0, 0, 0]],                   // J
            [[0, 0, 7], [7, 7, 7], [0, 0, 0]],                   // L
            // --- 擴充方塊 ---
            [[8]],                                                    // 8:單點1x1
            [[9, 9], [0, 0]],                                         // 9:雙格1x2
            [[0, 0, 0], [10, 10, 10], [0, 0, 0]],                     // 10:三格1x3
            [[11, 11, 11], [0, 11, 0], [0, 11, 0]],                   // 11:大T型(5格，壓平消行)
            [[12, 0], [12, 12]],                                      // 12:小L型 (3格，補缺角神器)
            [[13, 13, 0], [13, 13, 13], [0, 0, 0]],                   // 13:P型(5格，2x2旁邊多一格)
            [[0, 14, 14], [14, 14, 14], [0, 0, 0]],                   // 14:反P型 (5格，左凸階梯，與 12 號對稱)
            [[15, 15, 15], [15, 15, 15], [0, 0, 0]],                  // 15:寬矩形 (3x2，一次消兩行)
        ];
        controller.board = undefined;
        controller.piece = undefined;
        controller.nextPieces = undefined;
        controller.heldType = undefined;
        controller.holdUsed = undefined;
        controller.score = undefined;
        controller.highScore = undefined;
        controller.level = undefined;
        controller.lines = undefined;
        controller.animId = undefined;
        controller.lastTime = undefined;
        controller.dropCounter = undefined;
        controller.dropInterval = undefined;
        controller.gameOver = true;
        controller.paused = false;
        controller.highScore = parseInt(localStorage.getItem('tetrisHighScore')) || 0;
        document.getElementById('teris-high-score').textContent = controller.highScore;
        controller.startButton = document.getElementById('teris-start-btn');
        controller.pauseButton = document.getElementById('teris-pause-btn');
        controller.startButton.addEventListener('click', controller.startGame);
        controller.pauseButton.addEventListener('click', controller.togglePause);
        document.addEventListener('keydown', controller.handleKeydown);
        this.controller = {
            activate() {
                controller.onStatus('俄羅斯方塊');
            },
            deactivate() {
                if (!controller.gameOver && !controller.paused) controller.togglePause();
            },
            dispose() {
                controller.gameOver = true;
                cancelAnimationFrame(controller.animId);
                controller.startButton.removeEventListener('click', controller.startGame);
                controller.pauseButton.removeEventListener('click', controller.togglePause);
                document.removeEventListener('keydown', controller.handleKeydown);
            },
        };
        return this.controller;
    }

    createBoard() {
        const controller = this;
        return Array.from({ length: controller.ROWS }, () => Array(controller.COLS).fill(0));
    }

    createPiece(type) {
        const controller = this;
        return {
            type,
            shape: controller.SHAPES[type].map(row => [...row]),
            x: Math.floor(controller.COLS / 2) - Math.floor(controller.SHAPES[type][0].length / 2),
            y: 0
        };
    }

    randomType() {
        const controller = this;
        return Math.floor(Math.random() * (controller.SHAPES.length - 1)) + 1;
    }

    drawBlock(context, x, y, colorIndex, alpha = 1) {
        const controller = this;
        if (!colorIndex) return;
        const color = controller.COLORS[colorIndex];
        context.globalAlpha = alpha;
        context.fillStyle = color;
        context.fillRect(x * controller.BLOCK + 1, y * controller.BLOCK + 1, controller.BLOCK - 2, controller.BLOCK - 2);

        // 光澤效果
        context.fillStyle = 'rgba(143, 0, 124, 0.25)';
        context.fillRect(x * controller.BLOCK + 1, y * controller.BLOCK + 1, controller.BLOCK - 2, 6);
        context.fillRect(x * controller.BLOCK + 1, y * controller.BLOCK + 1, 6, controller.BLOCK - 2);

        // 陰影邊框
        context.strokeStyle = 'rgba(0,0,0,0.3)';
        context.lineWidth = 1;
        context.strokeRect(x * controller.BLOCK + 1.5, y * controller.BLOCK + 1.5, controller.BLOCK - 3, controller.BLOCK - 3);

        context.globalAlpha = 1;
    }

    drawBoard() {
        const controller = this;
        // 背景格線
        controller.ctx.fillStyle = Theme.colors().background;
        controller.ctx.fillRect(0, 0, controller.teris_canvas.width, controller.teris_canvas.height);

        for (let r = 0; r < controller.ROWS; r++) {
            for (let c = 0; c < controller.COLS; c++) {
                if (controller.board[r][c]) {
                    controller.drawBlock(controller.ctx, c, r, controller.board[r][c]);
                } else {
                    controller.ctx.fillStyle = 'rgba(255,255,255,0.03)';
                    controller.ctx.fillRect(c * controller.BLOCK, r * controller.BLOCK, controller.BLOCK, controller.BLOCK);
                }
            }
        }
    }

    drawPiece(p, context = this.ctx, offsetX = 0, offsetY = 0, alpha = 1) {
        const controller = this;
        p.shape.forEach((row, r) => {
            row.forEach((val, c) => {
                if (val) {
                    controller.drawBlock(context, c + p.x + offsetX, r + p.y + offsetY, val, alpha);
                }
            });
        });
    }

    drawGhost() {
        const controller = this;
        let ghost = { shape: controller.piece.shape, x: controller.piece.x, y: controller.piece.y };
        while (!controller.collide(controller.board, { ...ghost, y: ghost.y + 1 })) ghost.y++;
        ghost.shape.forEach((row, r) => {
            row.forEach((val, c) => {
                if (val) {
                    controller.ctx.globalAlpha = 0.18;
                    controller.ctx.fillStyle = controller.COLORS[val];
                    controller.ctx.fillRect((c + ghost.x) * controller.BLOCK + 1, (r + ghost.y) * controller.BLOCK + 1, controller.BLOCK - 2, controller.BLOCK - 2);
                    controller.ctx.strokeStyle = controller.COLORS[val];
                    controller.ctx.lineWidth = 1;
                    controller.ctx.strokeRect((c + ghost.x) * controller.BLOCK + 1.5, (r + ghost.y) * controller.BLOCK + 1.5, controller.BLOCK - 3, controller.BLOCK - 3);
                    controller.ctx.globalAlpha = 1;
                }
            });
        });
    }

    drawPreview(type, context, canvas, offsetY = 0) {
        const controller = this;
        const shape = controller.SHAPES[type];
        const cells = [];
        shape.forEach((row, r) => row.forEach((value, c) => {
            if (value) cells.push({ x: c, y: r });
        }));
        const minX = Math.min(...cells.map(cell => cell.x));
        const maxX = Math.max(...cells.map(cell => cell.x));
        const minY = Math.min(...cells.map(cell => cell.y));
        const maxY = Math.max(...cells.map(cell => cell.y));
        const offX = (canvas.width / controller.BLOCK - (maxX - minX + 1)) / 2 - minX;
        const offY = (controller.PREVIEW_HEIGHT / controller.BLOCK - (maxY - minY + 1)) / 2 - minY;
        cells.forEach(cell => controller.drawBlock(context, cell.x + offX, cell.y + offY + offsetY / controller.BLOCK, type));
    }

    drawNextPieces() {
        const controller = this;
        controller.nextCtx.fillStyle = '#0d1b2a';
        controller.nextCtx.fillRect(0, 0, controller.nextCanvas.width, controller.nextCanvas.height);
        controller.nextPieces.forEach((type, index) => controller.drawPreview(type, controller.nextCtx, controller.nextCanvas, index * controller.PREVIEW_HEIGHT));
    }

    drawHoldPiece() {
        const controller = this;
        controller.holdCtx.fillStyle = '#0d1b2a';
        controller.holdCtx.fillRect(0, 0, controller.holdCanvas.width, controller.holdCanvas.height);
        if (controller.heldType !== null) controller.drawPreview(controller.heldType, controller.holdCtx, controller.holdCanvas);
        controller.holdCanvas.style.opacity = controller.holdUsed ? '0.45' : '1';
    }

    holdPiece() {
        const controller = this;
        if (controller.holdUsed) return;
        const outgoingType = controller.piece.type;
        if (controller.heldType === null) {
            controller.spawnPiece();
        } else {
            controller.piece = controller.createPiece(controller.heldType);
            if (controller.collide(controller.board, controller.piece)) controller.endGame();
        }
        controller.heldType = outgoingType;
        controller.holdUsed = true;
        controller.dropCounter = 0;
        controller.drawHoldPiece();
    }

    collide(board, p) {
        const controller = this;
        return p.shape.some((row, r) =>
            row.some((val, c) => {
                if (!val) return false;
                const nx = p.x + c, ny = p.y + r;
                return nx < 0 || nx >= controller.COLS || ny >= controller.ROWS || (ny >= 0 && board[ny][nx]);
            })
        );
    }

    merge() {
        const controller = this;
        controller.piece.shape.forEach((row, r) => {
            row.forEach((val, c) => {
                if (val) controller.board[controller.piece.y + r][controller.piece.x + c] = val;
            });
        });
    }

    clearLines() {
        const controller = this;
        let cleared = 0;
        for (let r = controller.ROWS - 1; r >= 0; r--) {
            if (controller.board[r].every(v => v !== 0)) {
                controller.board.splice(r, 1);
                controller.board.unshift(Array(controller.COLS).fill(0));
                cleared++;
                r++;
            }
        }
        if (cleared > 0) {
            const pts = [0, 100, 300, 500, 800];
            controller.score += (pts[cleared] || 800) * controller.level;
            controller.lines += cleared;
            const newLevel = Math.floor(controller.lines / 10) + 1;
            if (newLevel !== controller.level) {
                controller.level = newLevel;
                controller.dropInterval = Math.max(100, 1000 - (controller.level - 1) * 90);
            }
            controller.updateUI();
        }
    }

    updateUI() {
        const controller = this;
        document.getElementById('teris-score').textContent = controller.score;
        document.getElementById('teris-level').textContent = controller.level;
        document.getElementById('teris-lines').textContent = controller.lines;
        const progress = (controller.lines % 10) / 10 * 100;
        document.getElementById('teris-level-bar').style.width = progress + '%';
        if (controller.score > controller.highScore) {
            controller.highScore = controller.score;
            localStorage.setItem('tetrisHighScore', controller.highScore);
            document.getElementById('teris-high-score').textContent = controller.highScore;
        }
    }

    rotate(shape) {
        const controller = this;
        const n = shape.length;
        const m = shape[0].length;
        const rotated = Array.from({ length: m }, () => Array(n).fill(0));
        for (let r = 0; r < n; r++)
            for (let c = 0; c < m; c++)
                rotated[c][n - 1 - r] = shape[r][c];
        return rotated;
    }

    rotatePiece() {
        const controller = this;
        const origShape = controller.piece.shape;
        const origX = controller.piece.x; // 1. 先記住原本的X座標
        controller.piece.shape = controller.rotate(controller.piece.shape);
        // 如果原地沒撞牆，直接完成旋轉
        if (!controller.collide(controller.board, controller.piece)) return;
        // 2. 壁踢試探：依序嘗試左右偏移一格
        // 壁踢Wall Kick
        // 用變數與函式包裝條件與三元計算，讓for迴圈更精簡
        const maxOffset = controller.piece.shape[0].length; // 旋轉後的方塊寬度
        const isWithinRange = (offset) => Math.abs(offset) <= maxOffset;
        const getNextOffset = (offset) => -(offset < 0 ? offset - 1 : offset + 1);
        for (let offset = 1; isWithinRange(offset); offset = getNextOffset(offset)) {
            controller.piece.x += offset;
            if (!controller.collide(controller.board, controller.piece)) return;
        }
        // 3. 如果所有偏移都失敗，還原方塊
        // 全部失敗：同時還原形狀與最初的X座標
        controller.piece.shape = origShape;
        controller.piece.x = origX;
    }

    drop() {
        const controller = this;
        controller.piece.y++;
        if (controller.collide(controller.board, controller.piece)) {
            controller.piece.y--;
            controller.merge();
            controller.clearLines();
            controller.spawnPiece();
        }
        controller.dropCounter = 0;
    }

    hardDrop() {
        const controller = this;
        while (!controller.collide(controller.board, { ...controller.piece, y: controller.piece.y + 1 })) controller.piece.y++;
        controller.merge();
        controller.clearLines();
        controller.spawnPiece();
        controller.dropCounter = 0;
    }

    spawnPiece() {
        const controller = this;
        controller.piece = controller.createPiece(controller.nextPieces.shift());
        controller.nextPieces.push(controller.randomType());
        controller.holdUsed = false;
        controller.drawNextPieces();
        controller.drawHoldPiece();
        if (controller.collide(controller.board, controller.piece)) {
            controller.endGame();
        }
    }

    endGame() {
        const controller = this;
        controller.gameOver = true;
        cancelAnimationFrame(controller.animId);
        controller.overlay.style.display = 'flex';
        view.replace(controller.overlay, view.create('tetris-end-game', { "score": controller.score }));
        document.getElementById('teris-pause-btn').disabled = true;
    }

    gameLoop(timestamp) {
        const controller = this;
        if (controller.gameOver || controller.paused) return;
        const delta = timestamp - controller.lastTime;
        controller.lastTime = timestamp;
        controller.dropCounter += delta;
        if (controller.dropCounter >= controller.dropInterval) controller.drop();
        controller.drawBoard();
        controller.drawGhost();
        controller.drawPiece(controller.piece);
        controller.animId = requestAnimationFrame(controller.gameLoop);
    }

    startGame() {
        const controller = this;
        cancelAnimationFrame(controller.animId);
        controller.board = controller.createBoard();
        controller.score = 0;
        controller.level = 1;
        controller.lines = 0;
        controller.dropInterval = 1000;
        controller.dropCounter = 0;
        controller.lastTime = 0;
        controller.gameOver = false;
        controller.paused = false;
        controller.heldType = null;
        controller.holdUsed = false;
        controller.nextPieces = Array.from({ length: controller.NEXT_COUNT }, controller.randomType);
        controller.spawnPiece();
        controller.overlay.style.display = 'none';
        document.getElementById('teris-pause-btn').disabled = false;
        document.getElementById('teris-pause-btn').textContent = '暫停';
        controller.updateUI();
        controller.teris_canvas.focus({ preventScroll: true });
        controller.animId = requestAnimationFrame(controller.gameLoop);
    }

    togglePause() {
        const controller = this;
        if (controller.gameOver) return;
        controller.paused = !controller.paused;
        document.getElementById('teris-pause-btn').textContent = controller.paused ? '繼續' : '暫停';
        if (controller.paused) {
            controller.overlay.style.display = 'flex';
            view.replace(controller.overlay, view.create('tetris-toggle-pause'));
            cancelAnimationFrame(controller.animId);
        } else {
            controller.overlay.style.display = 'none';
            controller.lastTime = performance.now();
            controller.teris_canvas.focus({ preventScroll: true });
            controller.animId = requestAnimationFrame(controller.gameLoop);
        }
    }

    handleKeydown(e) {
        const controller = this;
        if (controller.gameOver || !controller.terisPanel.classList.contains('active') || e.isComposing ||
            e.target.closest('input, textarea, select, button, [contenteditable="true"]')) return;
        switch (e.code) {
            case 'ArrowLeft':
            case 'KeyA':
                e.preventDefault();
                if (!controller.paused) { controller.piece.x--; if (controller.collide(controller.board, controller.piece)) controller.piece.x++; }
                break;
            case 'ArrowRight':
            case 'KeyD':
                e.preventDefault();
                if (!controller.paused) { controller.piece.x++; if (controller.collide(controller.board, controller.piece)) controller.piece.x--; }
                break;
            case 'ArrowDown':
            case 'KeyS':
                e.preventDefault();
                if (!controller.paused) controller.drop();
                break;
            case 'ArrowUp':
            case 'KeyW':
                e.preventDefault();
                if (!controller.paused) controller.rotatePiece();
                break;
            case 'Space':
                e.preventDefault();
                if (!controller.paused) controller.hardDrop();
                break;
            case 'Pause':
            case 'KeyP':
                controller.togglePause();
                break;
            case 'KeyC':
            case 'KeyR':
                e.preventDefault();
                if (!controller.paused && !e.repeat) controller.holdPiece();
                break;
        }
    }
}

export const TetrisGame = new TetrisController();
