import { TemplateView } from "../../api/template-view.js";
const view = new TemplateView();

import { CanvasSurface } from './setup.js';

class PacmanController {
    constructor() {
        this.initialized = false;
        this.deepCopyMap = this.deepCopyMap.bind(this);
        this.initGame = this.initGame.bind(this);
        this.spawnPacman = this.spawnPacman.bind(this);
        this.spawnGhosts = this.spawnGhosts.bind(this);
        this.updateUI = this.updateUI.bind(this);
        this.setMessage = this.setMessage.bind(this);
        this.drawMap = this.drawMap.bind(this);
        this.drawPacman = this.drawPacman.bind(this);
        this.drawGhost = this.drawGhost.bind(this);
        this.canMove = this.canMove.bind(this);
        this.wrapX = this.wrapX.bind(this);
        this.updatePacman = this.updatePacman.bind(this);
        this.eatCell = this.eatCell.bind(this);
        this.checkWin = this.checkWin.bind(this);
        this.nextLevel = this.nextLevel.bind(this);
        this.updateGhosts = this.updateGhosts.bind(this);
        this.checkCollision = this.checkCollision.bind(this);
        this.loseLife = this.loseLife.bind(this);
        this.draw = this.draw.bind(this);
        this.update = this.update.bind(this);
        this.gameLoop = this.gameLoop.bind(this);
        this.startGame = this.startGame.bind(this);
        this.togglePause = this.togglePause.bind(this);
        this.handleKeydown = this.handleKeydown.bind(this);
        this.handleCanvasClick = this.handleCanvasClick.bind(this);
    }

    init({ onStatus = () => { }, isActive } = {}) {
        const controller = this;
        controller.onStatus = onStatus;
        controller.isActive = isActive;
        if (this.initialized) return this.controller;
        controller.canvas = document.getElementById('pacman_canvas');
        if (!controller.canvas) return;
        controller.ctx = new CanvasSurface(controller.canvas).context;
        controller.panel = controller.canvas.closest('.panel');
        controller.isActive = controller.isActive || (() => controller.panel.classList.contains('active'));
        controller.overlay = document.getElementById('pacman-overlay');
        controller.startButton = document.getElementById('pacman-start-btn');
        controller.pauseButton = document.getElementById('pacman-pause-btn');
        this.initialized = true;
        controller.TILE = 20;
        controller.MAP_COLS = 21;
        controller.MAP_ROWS = 23;
        controller.BASE_MAP = [
            [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
            [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 3, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1],
            [1, 3, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 3, 1],
            [1, 0, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 0, 1],
            [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1],
            [1, 0, 1, 1, 0, 1, 0, 1, 1, 1, 1, 1, 1, 1, 0, 1, 0, 1, 1, 0, 1],
            [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 3, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1],
            [1, 1, 1, 1, 0, 1, 2, 1, 1, 1, 1, 1, 1, 1, 2, 1, 0, 1, 1, 1, 1],
            [2, 2, 2, 2, 0, 1, 2, 2, 2, 2, 2, 2, 2, 2, 2, 1, 2, 2, 2, 2, 2],
            [1, 1, 1, 1, 0, 1, 2, 1, 1, 4, 4, 4, 1, 1, 2, 1, 0, 1, 1, 1, 1],
            [2, 2, 2, 2, 0, 1, 2, 1, 2, 2, 2, 2, 2, 1, 2, 1, 2, 2, 2, 2, 2],
            [1, 1, 1, 1, 0, 1, 2, 1, 1, 1, 1, 1, 1, 1, 2, 1, 0, 1, 1, 1, 1],
            [2, 2, 2, 2, 0, 1, 2, 2, 2, 2, 2, 2, 2, 2, 2, 1, 2, 2, 2, 2, 2],
            [1, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 1],
            [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 3, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1],
            [1, 0, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 0, 1],
            [1, 3, 0, 1, 0, 0, 0, 0, 0, 0, 2, 0, 0, 0, 0, 0, 0, 1, 0, 3, 1],
            [1, 1, 0, 1, 0, 1, 0, 1, 1, 1, 1, 1, 1, 1, 0, 1, 0, 1, 0, 1, 1],
            [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 3, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1],
            [1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1],
            [1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1],
            [1, 3, 0, 0, 0, 0, 0, 0, 0, 0, 3, 0, 0, 0, 0, 0, 0, 0, 0, 3, 1],
            [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
        ];
        controller.map = undefined;
        controller.score = undefined;
        controller.highScore = undefined;
        controller.lives = undefined;
        controller.level = undefined;
        controller.gameOver = undefined;
        controller.paused = undefined;
        controller.pacman = undefined;
        controller.ghosts = undefined;
        controller.powerTimer = undefined;
        controller.blinkTimer = undefined;
        controller.GHOST_COLORS = ['#FF0000', '#FFB8FF', '#00FFFF', '#FFB852'];
        controller.GHOST_NAMES = ['小紅', '小粉', '小藍', '小橘'];
        controller.lastTime = 0;
        controller.animId = undefined;
        controller.transition = null;
        controller.startButton.addEventListener('click', controller.startGame);
        controller.pauseButton.addEventListener('click', controller.togglePause);
        document.addEventListener('keydown', controller.handleKeydown);
        controller.canvas.addEventListener('click', controller.handleCanvasClick);
        controller.highScore = parseInt(localStorage.getItem('pacmanHighScore'), 10) || 0;
        controller.initGame();
        controller.gameOver = true;
        controller.draw();
        this.controller = {
            activate() {
                controller.onStatus('小精靈');
            },
            deactivate() {
                if (!controller.gameOver && !controller.paused) controller.togglePause();
            },
            dispose() {
                controller.gameOver = true;
                controller.transition = null;
                cancelAnimationFrame(controller.animId);
                controller.startButton.removeEventListener('click', controller.startGame);
                controller.pauseButton.removeEventListener('click', controller.togglePause);
                document.removeEventListener('keydown', controller.handleKeydown);
                controller.canvas.removeEventListener('click', controller.handleCanvasClick);
            },
        };
        return this.controller;
    }

    deepCopyMap(src) {
        const controller = this;
        return src.map(r => [...r]);
    }

    initGame() {
        const controller = this;
        controller.map = controller.deepCopyMap(controller.BASE_MAP);
        controller.score = 0;
        controller.lives = 3;
        controller.level = 1;
        controller.gameOver = false;
        controller.paused = false;
        controller.powerTimer = 0;
        controller.blinkTimer = 0;
        controller.spawnPacman();
        controller.spawnGhosts();
        controller.updateUI();
    }

    spawnPacman() {
        const controller = this;
        controller.pacman = {
            x: 10, y: 16,
            dx: 0, dy: 0,
            nextDx: 0, nextDy: 0,
            mouthOpen: 0,
            mouthDir: 1,
            moving: false,
            speed: 1,
            timer: 0
        };
    }

    spawnGhosts() {
        const controller = this;
        const starts = [{ x: 9, y: 10 }, { x: 10, y: 10 }, { x: 11, y: 10 }, { x: 10, y: 9 }];
        controller.ghosts = starts.map((s, i) => ({
            x: s.x, y: s.y,
            dx: 0, dy: i < 2 ? -1 : 1,
            color: controller.GHOST_COLORS[i],
            name: controller.GHOST_NAMES[i],
            frightened: false,
            eaten: false,
            timer: 0,
            speed: 1 + controller.level * 0.05,
            outOfHouse: i === 0
        }));
    }

    updateUI() {
        const controller = this;
        if (controller.score > controller.highScore) {
            controller.highScore = controller.score;
            localStorage.setItem('pacmanHighScore', controller.highScore);
        }
        document.getElementById('pacman-score').textContent = controller.score;
        document.getElementById('pacman-high-score').textContent = controller.highScore || 0;
        document.getElementById('pacman-level').textContent = controller.level;
        const h = ['❤️', '❤️', '❤️'].slice(0, controller.lives).join('') || '💀';
        document.getElementById('pacman-lives').textContent = h;
    }

    setMessage(msg) {
        const controller = this;
        document.getElementById('pacman-message').textContent = msg;
    }

    drawMap() {
        const controller = this;
        for (let r = 0; r < controller.MAP_ROWS; r++) {
            for (let c = 0; c < controller.MAP_COLS; c++) {
                const x = c * controller.TILE, y = r * controller.TILE, v = controller.map[r][c];
                if (v === 1) {
                    controller.ctx.fillStyle = '#1a1aff';
                    controller.ctx.fillRect(x, y, controller.TILE, controller.TILE);
                    controller.ctx.strokeStyle = '#4444ff';
                    controller.ctx.strokeRect(x + 1, y + 1, controller.TILE - 2, controller.TILE - 2);
                } else if (v === 0) {
                    controller.ctx.fillStyle = '#000';
                    controller.ctx.fillRect(x, y, controller.TILE, controller.TILE);
                    controller.ctx.fillStyle = '#FFD700';
                    controller.ctx.beginPath();
                    controller.ctx.arc(x + controller.TILE / 2, y + controller.TILE / 2, 2.5, 0, Math.PI * 2);
                    controller.ctx.fill();
                } else if (v === 3) {
                    controller.ctx.fillStyle = '#000';
                    controller.ctx.fillRect(x, y, controller.TILE, controller.TILE);
                    controller.blinkTimer % 20 < 10
                        ? (controller.ctx.fillStyle = '#FFD700', controller.ctx.beginPath(), controller.ctx.arc(x + controller.TILE / 2, y + controller.TILE / 2, 6, 0, Math.PI * 2), controller.ctx.fill())
                        : null;
                } else {
                    controller.ctx.fillStyle = '#000';
                    controller.ctx.fillRect(x, y, controller.TILE, controller.TILE);
                }
            }
        }
    }

    drawPacman() {
        const controller = this;
        const cx = controller.pacman.x * controller.TILE + controller.TILE / 2;
        const cy = controller.pacman.y * controller.TILE + controller.TILE / 2;
        const mouth = (controller.pacman.mouthOpen / 45) * Math.PI;

        let startAngle, endAngle;
        const dir = controller.pacman.dx !== 0 || controller.pacman.dy !== 0
            ? Math.atan2(controller.pacman.dy, controller.pacman.dx)
            : 0;

        startAngle = dir + mouth;
        endAngle = dir - mouth + Math.PI * 2;

        controller.ctx.fillStyle = '#FFD700';
        controller.ctx.beginPath();
        controller.ctx.moveTo(cx, cy);
        controller.ctx.arc(cx, cy, controller.TILE / 2 - 1, startAngle, endAngle);
        controller.ctx.closePath();
        controller.ctx.fill();

        // 眼睛
        const eyeX = cx + Math.cos(dir - 0.5) * 4;
        const eyeY = cy + Math.sin(dir - 0.5) * 4;
        controller.ctx.fillStyle = '#000';
        controller.ctx.beginPath();
        controller.ctx.arc(eyeX, eyeY, 2, 0, Math.PI * 2);
        controller.ctx.fill();
    }

    drawGhost(g) {
        const controller = this;
        const x = g.x * controller.TILE;
        const y = g.y * controller.TILE;
        const cx = x + controller.TILE / 2;

        if (g.eaten) {
            // 只顯示眼睛
            controller.ctx.fillStyle = '#fff';
            controller.ctx.beginPath(); controller.ctx.arc(cx - 3, y + 7, 3, 0, Math.PI * 2); controller.ctx.fill();
            controller.ctx.beginPath(); controller.ctx.arc(cx + 3, y + 7, 3, 0, Math.PI * 2); controller.ctx.fill();
            controller.ctx.fillStyle = '#00f';
            controller.ctx.beginPath(); controller.ctx.arc(cx - 3, y + 7, 1.5, 0, Math.PI * 2); controller.ctx.fill();
            controller.ctx.beginPath(); controller.ctx.arc(cx + 3, y + 7, 1.5, 0, Math.PI * 2); controller.ctx.fill();
            return;
        }

        let color;
        if (g.frightened) {
            color = (controller.blinkTimer % 20 < 10 || controller.powerTimer > 60) ? '#0000FF' : '#ffffff';
        } else {
            color = g.color;
        }

        controller.ctx.fillStyle = color;
        // 身體
        controller.ctx.beginPath();
        controller.ctx.arc(cx, y + controller.TILE / 2, controller.TILE / 2 - 1, Math.PI, 0);
        controller.ctx.lineTo(x + controller.TILE - 1, y + controller.TILE - 1);
        // 底部波浪
        for (let i = 3; i >= 0; i--) {
            const wx = x + 1 + i * (controller.TILE - 2) / 3;
            const wy = y + controller.TILE - (i % 2 === 0 ? 4 : 1);
            controller.ctx.lineTo(wx, wy);
        }
        controller.ctx.lineTo(x + 1, y + controller.TILE - 1);
        controller.ctx.closePath();
        controller.ctx.fill();

        // 眼睛
        if (!g.frightened) {
            controller.ctx.fillStyle = '#fff';
            controller.ctx.beginPath(); controller.ctx.arc(cx - 3, y + 8, 3, 0, Math.PI * 2); controller.ctx.fill();
            controller.ctx.beginPath(); controller.ctx.arc(cx + 3, y + 8, 3, 0, Math.PI * 2); controller.ctx.fill();
            controller.ctx.fillStyle = '#00f';
            controller.ctx.beginPath(); controller.ctx.arc(cx - 3 + g.dx, y + 8 + g.dy, 1.5, 0, Math.PI * 2); controller.ctx.fill();
            controller.ctx.beginPath(); controller.ctx.arc(cx + 3 + g.dx, y + 8 + g.dy, 1.5, 0, Math.PI * 2); controller.ctx.fill();
        } else {
            controller.ctx.fillStyle = '#fff';
            controller.ctx.beginPath(); controller.ctx.arc(cx - 3, y + 8, 2.5, 0, Math.PI * 2); controller.ctx.fill();
            controller.ctx.beginPath(); controller.ctx.arc(cx + 3, y + 8, 2.5, 0, Math.PI * 2); controller.ctx.fill();
        }
    }

    canMove(x, y) {
        const controller = this;
        if (x < 0 || x >= controller.MAP_COLS) return true; // 穿牆
        if (y < 0 || y >= controller.MAP_ROWS) return false;
        return controller.map[y][x] !== 1;
    }

    wrapX(x) {
        const controller = this;
        return (x + controller.MAP_COLS) % controller.MAP_COLS;
    }

    updatePacman() {
        const controller = this;
        controller.pacman.timer++;
        controller.blinkTimer++;

        // 嘗試轉彎
        const nx2 = controller.wrapX(controller.pacman.x + controller.pacman.nextDx);
        const ny2 = controller.pacman.y + controller.pacman.nextDy;
        if (controller.canMove(nx2, ny2)) {
            controller.pacman.dx = controller.pacman.nextDx;
            controller.pacman.dy = controller.pacman.nextDy;
        }

        if (controller.pacman.timer >= 6 - Math.min(controller.level - 1, 3)) {
            controller.pacman.timer = 0;
            const nx = controller.wrapX(controller.pacman.x + controller.pacman.dx);
            const ny = controller.pacman.y + controller.pacman.dy;
            if (controller.canMove(nx, ny)) {
                controller.pacman.x = nx;
                controller.pacman.y = ny;
                controller.pacman.moving = true;
                controller.eatCell(controller.pacman.x, controller.pacman.y);
            } else {
                controller.pacman.moving = false;
            }
        }

        // 嘴巴動畫
        if (controller.pacman.moving) {
            controller.pacman.mouthOpen += 5 * controller.pacman.mouthDir;
            if (controller.pacman.mouthOpen >= 45 || controller.pacman.mouthOpen <= 0) controller.pacman.mouthDir *= -1;
        } else {
            controller.pacman.mouthOpen = 20;
        }
    }

    eatCell(x, y) {
        const controller = this;
        const v = controller.map[y][x];
        if (v === 0) {
            controller.map[y][x] = 2;
            controller.score += 10;
            controller.updateUI();
            controller.checkWin();
        } else if (v === 3) {
            controller.map[y][x] = 2;
            controller.score += 50;
            controller.powerTimer = 300;
            controller.ghosts.forEach(g => { if (!g.eaten) g.frightened = true; });
            controller.updateUI();
            controller.checkWin();
        }
    }

    checkWin() {
        const controller = this;
        let dots = 0;
        for (let r = 0; r < controller.MAP_ROWS; r++)
            for (let c = 0; c < controller.MAP_COLS; c++)
                if (controller.map[r][c] === 0 || controller.map[r][c] === 3) dots++;
        if (dots === 0) controller.nextLevel();
    }

    nextLevel() {
        const controller = this;
        controller.level++;
        controller.setMessage(`🎉 第 ${controller.level - 1} 關通關！準備第 ${controller.level} 關…`);
        controller.transition = { frames: 120, restartMap: true };
    }

    updateGhosts() {
        const controller = this;
        if (controller.powerTimer > 0) {
            controller.powerTimer--;
            if (controller.powerTimer === 0) {
                controller.ghosts.forEach(g => { g.frightened = false; });
            }
        }

        controller.ghosts.forEach(g => {
            g.timer++;
            const spd = g.eaten ? 3 : (g.frightened ? 9 : Math.max(4, 7 - controller.level));
            if (g.timer < spd) return;
            g.timer = 0;

            // 離開鬼屋
            if (!g.outOfHouse) {
                if (g.y > 9) { g.y--; } else { g.outOfHouse = true; }
                return;
            }

            // 計算可走方向
            const dirs = [{ dx: 1, dy: 0 }, { dx: -1, dy: 0 }, { dx: 0, dy: 1 }, { dx: 0, dy: -1 }];
            let possible = dirs.filter(d => {
                const nx = controller.wrapX(g.x + d.dx), ny = g.y + d.dy;
                return controller.canMove(nx, ny) && !(d.dx === -g.dx && d.dy === -g.dy);
            });
            if (possible.length === 0)
                possible = dirs.filter(d => controller.canMove(controller.wrapX(g.x + d.dx), g.y + d.dy));

            let chosen;
            if (g.eaten) {
                // 回家
                const home = { x: 10, y: 10 };
                chosen = possible.reduce((best, d) => {
                    const nx = controller.wrapX(g.x + d.dx), ny = g.y + d.dy;
                    const dist = Math.hypot(nx - home.x, ny - home.y);
                    return dist < best.dist ? { d, dist } : best;
                }, { d: possible[0], dist: Infinity }).d;
                if (Math.abs(g.x - home.x) <= 1 && Math.abs(g.y - home.y) <= 1) g.eaten = false;
            } else if (g.frightened) {
                chosen = possible[Math.floor(Math.random() * possible.length)];
            } else {
                // 追蹤小精靈
                chosen = possible.reduce((best, d) => {
                    const nx = controller.wrapX(g.x + d.dx), ny = g.y + d.dy;
                    const dist = Math.hypot(nx - controller.pacman.x, ny - controller.pacman.y);
                    return dist < best.dist ? { d, dist } : best;
                }, { d: possible[0], dist: Infinity }).d;
            }

            g.dx = chosen.dx;
            g.dy = chosen.dy;
            g.x = controller.wrapX(g.x + g.dx);
            g.y += g.dy;
        });
    }

    checkCollision() {
        const controller = this;
        controller.ghosts.forEach(g => {
            if (g.eaten || controller.transition || controller.gameOver) return;
            if (Math.abs(g.x - controller.pacman.x) <= 0 && Math.abs(g.y - controller.pacman.y) <= 0) {
                if (g.frightened) {
                    g.frightened = false;
                    g.eaten = true;
                    g.outOfHouse = false;
                    controller.score += 200;
                    controller.updateUI();
                } else {
                    controller.loseLife();
                }
            }
        });
    }

    loseLife() {
        const controller = this;
        controller.lives--;
        controller.updateUI();
        if (controller.lives <= 0) {
            controller.gameOver = true;
            cancelAnimationFrame(controller.animId);
            controller.pauseButton.disabled = true;
            controller.overlay.style.display = 'flex';
            view.replace(controller.overlay, view.create('pacman-lose-life', { "score": controller.score }));
            controller.setMessage('遊戲結束');
        } else {
            controller.setMessage(`💔 剩餘 ${controller.lives} 條命，2 秒後繼續…`);
            controller.transition = { frames: 120, restartMap: false };
        }
    }

    draw() {
        const controller = this;
        controller.ctx.clearRect(0, 0, controller.canvas.width, controller.canvas.height);
        controller.ctx.fillStyle = '#000';
        controller.ctx.fillRect(0, 0, controller.canvas.width, controller.canvas.height);
        controller.drawMap();
        controller.drawPacman();
        controller.ghosts.forEach(controller.drawGhost);
    }

    update() {
        const controller = this;
        if (controller.transition) {
            controller.transition.frames--;
            if (controller.transition.frames <= 0) {
                if (controller.transition.restartMap) controller.map = controller.deepCopyMap(controller.BASE_MAP);
                controller.transition = null;
                controller.powerTimer = 0;
                controller.spawnPacman();
                controller.spawnGhosts();
                controller.updateUI();
                controller.setMessage('');
            }
            return;
        }
        controller.updatePacman();
        if (controller.transition) return;
        controller.updateGhosts();
        controller.checkCollision();
    }

    gameLoop(timestamp) {
        const controller = this;
        if (controller.gameOver || controller.paused || !controller.isActive()) return;
        const elapsed = timestamp - controller.lastTime;
        const interval = 1000 / 60;
        if (elapsed >= interval) {
            controller.lastTime = timestamp - elapsed % interval;
            controller.update();
            controller.draw();
        }
        if (!controller.gameOver) controller.animId = requestAnimationFrame(controller.gameLoop);
    }

    startGame() {
        const controller = this;
        if (!controller.isActive()) return;
        cancelAnimationFrame(controller.animId);
        controller.transition = null;
        controller.initGame();
        controller.setMessage('');
        controller.overlay.style.display = 'none';
        controller.pauseButton.disabled = false;
        controller.pauseButton.textContent = '暫停';
        controller.canvas.focus({ preventScroll: true });
        controller.lastTime = performance.now();
        controller.draw();
        controller.animId = requestAnimationFrame(controller.gameLoop);
    }

    togglePause() {
        const controller = this;
        if (controller.gameOver) return;
        controller.paused = !controller.paused;
        controller.pauseButton.textContent = controller.paused ? '繼續' : '暫停';
        if (controller.paused) {
            cancelAnimationFrame(controller.animId);
            controller.overlay.style.display = 'flex';
            view.replace(controller.overlay, view.create('pacman-toggle-pause'));
        } else {
            controller.overlay.style.display = 'none';
            controller.lastTime = performance.now();
            controller.canvas.focus({ preventScroll: true });
            controller.animId = requestAnimationFrame(controller.gameLoop);
        }
    }

    handleKeydown(event) {
        const controller = this;
        if (!controller.isActive() || event.isComposing ||
            event.target.closest('input, textarea, select, button, [contenteditable="true"]')) return;
        switch (event.code) {
            case 'KeyP':
            case 'Pause':
                if (!event.repeat) {
                    event.preventDefault();
                    controller.togglePause();
                }
                break;

            case 'Enter':
            case 'Space':
                if (controller.gameOver) {
                    event.preventDefault();
                    controller.startGame();
                }
                break;

            case 'ArrowUp':
            case 'KeyW':
                if (controller.gameOver || controller.paused) return;
                event.preventDefault();
                controller.pacman.nextDx = 0;
                controller.pacman.nextDy = -1;
                break;

            case 'ArrowDown':
            case 'KeyS':
                if (controller.gameOver || controller.paused) return;
                event.preventDefault();
                controller.pacman.nextDx = 0;
                controller.pacman.nextDy = 1;
                break;

            case 'ArrowLeft':
            case 'KeyA':
                if (controller.gameOver || controller.paused) return;
                event.preventDefault();
                controller.pacman.nextDx = -1;
                controller.pacman.nextDy = 0;
                break;

            case 'ArrowRight':
            case 'KeyD':
                if (controller.gameOver || controller.paused) return;
                event.preventDefault();
                controller.pacman.nextDx = 1;
                controller.pacman.nextDy = 0;
                break;
        }
    }

    handleCanvasClick(event) {
        const controller = this;
        if (!controller.isActive()) return;
        if (controller.gameOver) { controller.startGame(); return; }
        if (controller.paused) return;
        const rect = controller.canvas.getBoundingClientRect();
        const dx = (event.clientX - rect.left) * controller.canvas.width / rect.width - controller.canvas.width / 2;
        const dy = (event.clientY - rect.top) * controller.canvas.height / rect.height - controller.canvas.height / 2;
        if (Math.abs(dx) > Math.abs(dy)) {
            controller.pacman.nextDx = dx > 0 ? 1 : -1;
            controller.pacman.nextDy = 0;
        } else {
            controller.pacman.nextDx = 0;
            controller.pacman.nextDy = dy > 0 ? 1 : -1;
        }
    }
}

export const PacmanGame = new PacmanController();
