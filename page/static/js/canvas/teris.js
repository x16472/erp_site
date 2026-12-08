import { CanvasSurface } from './setup.js';
import { Theme } from '../theme.js';

export const TetrisGame = {
    initialized: false,
    init({ onStatus = () => { } } = {}) {
        if (this.initialized) return this.controller;
        const teris_canvas = document.getElementById('teris_canvas');
        if (!teris_canvas) return;
        this.initialized = true;
        const ctx = new CanvasSurface(teris_canvas).context;
        const nextCanvas = document.getElementById('teris-next-canvas');
        const nextCtx = new CanvasSurface(nextCanvas).context;
        const holdCanvas = document.getElementById('teris-hold-canvas');
        const holdCtx = new CanvasSurface(holdCanvas).context;
        const overlay = document.getElementById('teris-overlay');
        const terisPanel = teris_canvas.closest('.panel');

        const COLS = 10;
        const ROWS = 20;
        const BLOCK = 30;
        const NEXT_COUNT = 5;
        const PREVIEW_HEIGHT = 90;
        // 方塊顏色
        const COLORS = [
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
        // 方塊形狀:二維陣列排列對應形狀，內含數字對應顏色
        const SHAPES = [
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
        let board, piece, nextPieces, heldType, holdUsed, score, highScore, level, lines, animId, lastTime, dropCounter, dropInterval;
        let gameOver = true;
        let paused = false;
        // 初始化遊戲狀態
        highScore = parseInt(localStorage.getItem('tetrisHighScore')) || 0;
        document.getElementById('teris-high-score').textContent = highScore;

        // 初始化遊戲板
        function createBoard() {
            return Array.from({ length: ROWS }, () => Array(COLS).fill(0));
        }
        // 創建新的方塊
        function createPiece(type) {
            return {
                type,
                shape: SHAPES[type].map(row => [...row]),
                x: Math.floor(COLS / 2) - Math.floor(SHAPES[type][0].length / 2),
                y: 0
            };
        }
        // 隨機生成方塊類型
        function randomType() {
            return Math.floor(Math.random() * (SHAPES.length - 1)) + 1;
        }
        // 繪製單個方塊
        function drawBlock(context, x, y, colorIndex, alpha = 1) {
            if (!colorIndex) return;
            const color = COLORS[colorIndex];
            context.globalAlpha = alpha;
            context.fillStyle = color;
            context.fillRect(x * BLOCK + 1, y * BLOCK + 1, BLOCK - 2, BLOCK - 2);

            // 光澤效果
            context.fillStyle = 'rgba(143, 0, 124, 0.25)';
            context.fillRect(x * BLOCK + 1, y * BLOCK + 1, BLOCK - 2, 6);
            context.fillRect(x * BLOCK + 1, y * BLOCK + 1, 6, BLOCK - 2);

            // 陰影邊框
            context.strokeStyle = 'rgba(0,0,0,0.3)';
            context.lineWidth = 1;
            context.strokeRect(x * BLOCK + 1.5, y * BLOCK + 1.5, BLOCK - 3, BLOCK - 3);

            context.globalAlpha = 1;
        }

        function drawBoard() {
            // 背景格線
            ctx.fillStyle = Theme.colors().background;
            ctx.fillRect(0, 0, teris_canvas.width, teris_canvas.height);

            for (let r = 0; r < ROWS; r++) {
                for (let c = 0; c < COLS; c++) {
                    if (board[r][c]) {
                        drawBlock(ctx, c, r, board[r][c]);
                    } else {
                        ctx.fillStyle = 'rgba(255,255,255,0.03)';
                        ctx.fillRect(c * BLOCK, r * BLOCK, BLOCK, BLOCK);
                    }
                }
            }
        }

        function drawPiece(p, context = ctx, offsetX = 0, offsetY = 0, alpha = 1) {
            p.shape.forEach((row, r) => {
                row.forEach((val, c) => {
                    if (val) {
                        drawBlock(context, c + p.x + offsetX, r + p.y + offsetY, val, alpha);
                    }
                });
            });
        }
        // 方塊預覽
        function drawGhost() {
            let ghost = { shape: piece.shape, x: piece.x, y: piece.y };
            while (!collide(board, { ...ghost, y: ghost.y + 1 })) ghost.y++;
            ghost.shape.forEach((row, r) => {
                row.forEach((val, c) => {
                    if (val) {
                        ctx.globalAlpha = 0.18;
                        ctx.fillStyle = COLORS[val];
                        ctx.fillRect((c + ghost.x) * BLOCK + 1, (r + ghost.y) * BLOCK + 1, BLOCK - 2, BLOCK - 2);
                        ctx.strokeStyle = COLORS[val];
                        ctx.lineWidth = 1;
                        ctx.strokeRect((c + ghost.x) * BLOCK + 1.5, (r + ghost.y) * BLOCK + 1.5, BLOCK - 3, BLOCK - 3);
                        ctx.globalAlpha = 1;
                    }
                });
            });
        }
        // 繪製預覽
        function drawPreview(type, context, canvas, offsetY = 0) {
            const shape = SHAPES[type];
            const cells = [];
            shape.forEach((row, r) => row.forEach((value, c) => {
                if (value) cells.push({ x: c, y: r });
            }));
            const minX = Math.min(...cells.map(cell => cell.x));
            const maxX = Math.max(...cells.map(cell => cell.x));
            const minY = Math.min(...cells.map(cell => cell.y));
            const maxY = Math.max(...cells.map(cell => cell.y));
            const offX = (canvas.width / BLOCK - (maxX - minX + 1)) / 2 - minX;
            const offY = (PREVIEW_HEIGHT / BLOCK - (maxY - minY + 1)) / 2 - minY;
            cells.forEach(cell => drawBlock(context, cell.x + offX, cell.y + offY + offsetY / BLOCK, type));
        }
        // 繪製下一個方塊
        function drawNextPieces() {
            nextCtx.fillStyle = '#0d1b2a';
            nextCtx.fillRect(0, 0, nextCanvas.width, nextCanvas.height);
            nextPieces.forEach((type, index) => drawPreview(type, nextCtx, nextCanvas, index * PREVIEW_HEIGHT));
        }
        // 繪製持有方塊
        function drawHoldPiece() {
            holdCtx.fillStyle = '#0d1b2a';
            holdCtx.fillRect(0, 0, holdCanvas.width, holdCanvas.height);
            if (heldType !== null) drawPreview(heldType, holdCtx, holdCanvas);
            holdCanvas.style.opacity = holdUsed ? '0.45' : '1';
        }
        // 持有方塊
        function holdPiece() {
            if (holdUsed) return;
            const outgoingType = piece.type;
            if (heldType === null) {
                spawnPiece();
            } else {
                piece = createPiece(heldType);
                if (collide(board, piece)) endGame();
            }
            heldType = outgoingType;
            holdUsed = true;
            dropCounter = 0;
            drawHoldPiece();
        }
        // 檢查碰撞
        function collide(board, p) {
            return p.shape.some((row, r) =>
                row.some((val, c) => {
                    if (!val) return false;
                    const nx = p.x + c, ny = p.y + r;
                    return nx < 0 || nx >= COLS || ny >= ROWS || (ny >= 0 && board[ny][nx]);
                })
            );
        }
        // 合併方塊
        function merge() {
            piece.shape.forEach((row, r) => {
                row.forEach((val, c) => {
                    if (val) board[piece.y + r][piece.x + c] = val;
                });
            });
        }
        // 清除已填滿的行
        function clearLines() {
            let cleared = 0;
            for (let r = ROWS - 1; r >= 0; r--) {
                if (board[r].every(v => v !== 0)) {
                    board.splice(r, 1);
                    board.unshift(Array(COLS).fill(0));
                    cleared++;
                    r++;
                }
            }
            if (cleared > 0) {
                const pts = [0, 100, 300, 500, 800];
                score += (pts[cleared] || 800) * level;
                lines += cleared;
                const newLevel = Math.floor(lines / 10) + 1;
                if (newLevel !== level) {
                    level = newLevel;
                    dropInterval = Math.max(100, 1000 - (level - 1) * 90);
                }
                updateUI();
            }
        }
        // 更新 UI
        function updateUI() {
            document.getElementById('teris-score').textContent = score;
            document.getElementById('teris-level').textContent = level;
            document.getElementById('teris-lines').textContent = lines;
            const progress = (lines % 10) / 10 * 100;
            document.getElementById('teris-level-bar').style.width = progress + '%';
            if (score > highScore) {
                highScore = score;
                localStorage.setItem('tetrisHighScore', highScore);
                document.getElementById('teris-high-score').textContent = highScore;
            }
        }
        // 旋轉方塊
        function rotate(shape) {
            const n = shape.length;
            const m = shape[0].length;
            const rotated = Array.from({ length: m }, () => Array(n).fill(0));
            for (let r = 0; r < n; r++)
                for (let c = 0; c < m; c++)
                    rotated[c][n - 1 - r] = shape[r][c];
            return rotated;
        }
        // 旋轉方塊並檢查碰撞
        function rotatePiece() {
            const origShape = piece.shape;
            const origX = piece.x; // 1. 先記住原本的X座標
            piece.shape = rotate(piece.shape);
            // 如果原地沒撞牆，直接完成旋轉
            if (!collide(board, piece)) return;
            // 2. 壁踢試探：依序嘗試左右偏移一格
            // 壁踢Wall Kick
            // 用變數與函式包裝條件與三元計算，讓for迴圈更精簡
            const maxOffset = piece.shape[0].length; // 旋轉後的方塊寬度
            const isWithinRange = (offset) => Math.abs(offset) <= maxOffset;
            const getNextOffset = (offset) => -(offset < 0 ? offset - 1 : offset + 1);
            for (let offset = 1; isWithinRange(offset); offset = getNextOffset(offset)) {
                piece.x += offset;
                if (!collide(board, piece)) return;
            }
            // 3. 如果所有偏移都失敗，還原方塊
            // 全部失敗：同時還原形狀與最初的X座標
            piece.shape = origShape;
            piece.x = origX;
        }

        // 按下放置
        function drop() {
            piece.y++;
            if (collide(board, piece)) {
                piece.y--;
                merge();
                clearLines();
                spawnPiece();
            }
            dropCounter = 0;
        }
        // 按空格直落
        function hardDrop() {
            while (!collide(board, { ...piece, y: piece.y + 1 })) piece.y++;
            merge();
            clearLines();
            spawnPiece();
            dropCounter = 0;
        }
        // 生成新方塊
        function spawnPiece() {
            piece = createPiece(nextPieces.shift());
            nextPieces.push(randomType());
            holdUsed = false;
            drawNextPieces();
            drawHoldPiece();
            if (collide(board, piece)) {
                endGame();
            }
        }
        // 結算
        function endGame() {
            gameOver = true;
            cancelAnimationFrame(animId);
            overlay.style.display = 'flex';
            overlay.innerHTML = `<div>💥&nbsp;遊戲結束</div><div class="sub">分數：${score}</div><div class="sub">按「開始遊戲」重試</div>`;
            document.getElementById('teris-pause-btn').disabled = true;
        }
        // 遊戲主迴圈
        function gameLoop(timestamp) {
            if (gameOver || paused) return;
            const delta = timestamp - lastTime;
            lastTime = timestamp;
            dropCounter += delta;
            if (dropCounter >= dropInterval) drop();
            drawBoard();
            drawGhost();
            drawPiece(piece);
            animId = requestAnimationFrame(gameLoop);
        }
        // 開始遊戲
        function startGame() {
            cancelAnimationFrame(animId);
            board = createBoard();
            score = 0;
            level = 1;
            lines = 0;
            dropInterval = 1000;
            dropCounter = 0;
            lastTime = 0;
            gameOver = false;
            paused = false;
            heldType = null;
            holdUsed = false;
            nextPieces = Array.from({ length: NEXT_COUNT }, randomType);
            spawnPiece();
            overlay.style.display = 'none';
            document.getElementById('teris-pause-btn').disabled = false;
            document.getElementById('teris-pause-btn').textContent = '暫停';
            updateUI();
            teris_canvas.focus({ preventScroll: true });
            animId = requestAnimationFrame(gameLoop);
        }
        // 暫停
        function togglePause() {
            if (gameOver) return;
            paused = !paused;
            document.getElementById('teris-pause-btn').textContent = paused ? '繼續' : '暫停';
            if (paused) {
                overlay.style.display = 'flex';
                overlay.innerHTML = `<div>⏸&nbsp;已暫停</div><div class="sub">按「繼續」或&nbsp;P&nbsp;繼續遊戲</div>`;
                cancelAnimationFrame(animId);
            } else {
                overlay.style.display = 'none';
                lastTime = performance.now();
                teris_canvas.focus({ preventScroll: true });
                animId = requestAnimationFrame(gameLoop);
            }
        }
        // 鍵盤操作
        function handleKeydown(e) {
            if (gameOver || !terisPanel.classList.contains('active') || e.isComposing ||
                e.target.closest('input, textarea, select, button, [contenteditable="true"]')) return;
            switch (e.code) {
                case 'ArrowLeft':
                case 'KeyA':
                    e.preventDefault();
                    if (!paused) { piece.x--; if (collide(board, piece)) piece.x++; }
                    break;
                case 'ArrowRight':
                case 'KeyD':
                    e.preventDefault();
                    if (!paused) { piece.x++; if (collide(board, piece)) piece.x--; }
                    break;
                case 'ArrowDown':
                case 'KeyS':
                    e.preventDefault();
                    if (!paused) drop();
                    break;
                case 'ArrowUp':
                case 'KeyW':
                    e.preventDefault();
                    if (!paused) rotatePiece();
                    break;
                case 'Space':
                    e.preventDefault();
                    if (!paused) hardDrop();
                    break;
                case 'Pause':
                case 'KeyP':
                    togglePause();
                    break;
                case 'KeyC':
                case 'KeyR':
                    e.preventDefault();
                    if (!paused && !e.repeat) holdPiece();
                    break;
            }
        }
        // 事件綁定
        const startButton = document.getElementById('teris-start-btn');
        const pauseButton = document.getElementById('teris-pause-btn');
        startButton.addEventListener('click', startGame);
        pauseButton.addEventListener('click', togglePause);
        document.addEventListener('keydown', handleKeydown);

        this.controller = {
            activate() {
                onStatus('俄羅斯方塊');
            },
            deactivate() {
                if (!gameOver && !paused) togglePause();
            },
            dispose() {
                gameOver = true;
                cancelAnimationFrame(animId);
                startButton.removeEventListener('click', startGame);
                pauseButton.removeEventListener('click', togglePause);
                document.removeEventListener('keydown', handleKeydown);
            },
        };
        return this.controller;
    },
};