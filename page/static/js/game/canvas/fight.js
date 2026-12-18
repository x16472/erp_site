import { TemplateView } from "../../api/template-view.js";
const view = new TemplateView();

import { CanvasSurface } from './setup.js';

export const StarFighterGame = {
    initialized: false,
    init({ onStatus = () => { }, isActive } = {}) {
        if (this.initialized) return this.controller;
        const canvas = document.getElementById('fight_canvas');
        if (!canvas) return;
        const panel = canvas.closest('.panel');
        const game = new FighterSession(canvas, isActive || (() => panel.classList.contains('active')));
        game.init();
        this.initialized = true;
        this.controller = {
            activate() {
                onStatus('星際戰機');
            },
            deactivate() {
                game.input.clear();
                if (game.running && !game.paused) game.togglePause();
                game.stopLoop();
            },
            dispose() {
                game.running = false;
                game.stopLoop();
                game.clearTimers();
                game.input.dispose();
                game.ui.dispose();
            },
        };
        return this.controller;
    },
};

const CONFIG = Object.freeze({
    W: 520,
    H: 720,
    PLAYER_SPEED: 5.5,
    BULLET_SPEED: 10,
    FPS_TARGET: 60,
});

const WEAPONS = Object.freeze([
    { name: 'NORMAL', color: '#00c8ff', fireRate: 8, dmg: 15, spread: 0, count: 1, homing: false, plasma: false },
    { name: 'SPREAD', color: '#f43f5e', fireRate: 6, dmg: 10, spread: 0.25, count: 3, homing: false, plasma: false },
    { name: 'LASER', color: '#f9d71c', fireRate: 14, dmg: 8, spread: 0, count: 1, homing: false, plasma: false },
    { name: 'HOMING', color: '#22c55e', fireRate: 4, dmg: 22, spread: 0, count: 1, homing: true, plasma: false },
    { name: 'PLASMA', color: '#a855f7', fireRate: 3, dmg: 35, spread: 0, count: 1, homing: false, plasma: true },
]);

const POWERUP_CONFIG = Object.freeze({
    hp: { color: '#22c55e', icon: '❤️' },
    shield: { color: '#38bdf8', icon: '🛡' },
    weapon: { color: '#a855f7', icon: '🔫' },
    score: { color: '#f9d71c', icon: '⭐' },
    speed: { color: '#f59e0b', icon: '⚡' },
});

const SKILL_CONFIG = Object.freeze({
    bomb: 600,
    laser: 450,
    shield: 500,
    time: 700,
});

/* ════════════════════════════════════════
   基礎實體類別
════════════════════════════════════════ */
class Entity {
    constructor(x, y, w = 0, h = 0) {
        this.x = x;
        this.y = y;
        this.w = w;
        this.h = h;
        this.dead = false;
    }

    distanceTo(other) {
        const dx = this.x - other.x;
        const dy = this.y - other.y;
        return Math.hypot(dx, dy);
    }

    isOutOfBounds(w, h, margin = 20) {
        return this.x < 0 || this.x > w || this.y < -margin || this.y > h + margin;
    }

    update(game) { }
    draw(ctx) { }
}

/* ════════════════════════════════════════
   背景星星與星雲
════════════════════════════════════════ */
class Star {
    constructor(w, h) {
        this.w = w;
        this.h = h;
        this.x = Math.random() * w;
        this.y = Math.random() * h;
        this.r = Math.random() * 1.8 + 0.3;
        this.spd = Math.random() * 2 + 0.5;
        this.bright = Math.random();
        const colors = ['#ffffff', '#aaddff', '#ffddaa', '#aaffdd'];
        this.color = colors[Math.floor(Math.random() * colors.length)];
    }

    update(timeSlow) {
        this.y += this.spd * (timeSlow ? 0.3 : 1);
        if (this.y > this.h) this.y = 0;
    }

    draw(ctx) {
        ctx.fillStyle = this.color;
        ctx.globalAlpha = 0.4 + this.bright * 0.6;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.r, 0, Math.PI * 2);
        ctx.fill();
    }
}

class Background {
    constructor(w, h) {
        this.w = w;
        this.h = h;
        this.stars = [];
        this.nebulaCanvas = document.createElement('canvas');
        this.nebulaCanvas.width = w;
        this.nebulaCanvas.height = h;
        this.drawNebula();
        this.initStars();
    }

    drawNebula() {
        const nCtx = new CanvasSurface(this.nebulaCanvas).context;
        nCtx.fillStyle = '#000008';
        nCtx.fillRect(0, 0, this.w, this.h);

        const nebulas = [
            { x: this.w * 0.3, y: this.h * 0.3, r: 180, c: 'rgba(20,0,60,0.5)' },
            { x: this.w * 0.7, y: this.h * 0.6, r: 150, c: 'rgba(0,30,60,0.4)' },
            { x: this.w * 0.5, y: this.h * 0.8, r: 120, c: 'rgba(40,0,40,0.35)' },
        ];

        nebulas.forEach(n => {
            const g = nCtx.createRadialGradient(n.x, n.y, 0, n.x, n.y, n.r);
            g.addColorStop(0, n.c);
            g.addColorStop(1, 'transparent');
            nCtx.fillStyle = g;
            nCtx.fillRect(0, 0, this.w, this.h);
        });
    }

    initStars(count = 200) {
        this.stars = Array.from({ length: count }, () => new Star(this.w, this.h));
    }

    update(timeSlow) {
        this.stars.forEach(star => star.update(timeSlow));
    }

    draw(ctx) {
        ctx.drawImage(this.nebulaCanvas, 0, 0);
        this.stars.forEach(star => star.draw(ctx));
        ctx.globalAlpha = 1;
    }
}

/* ════════════════════════════════════════
   粒子與爆炸環特效
════════════════════════════════════════ */
class Particle {
    constructor({ x, y, vx, vy, r, color, life = 1, dec = 0.05, glow = false }) {
        this.x = x;
        this.y = y;
        this.vx = vx;
        this.vy = vy;
        this.r = r;
        this.color = color;
        this.life = life;
        this.dec = dec;
        this.glow = glow;
    }

    get dead() {
        return this.life <= 0;
    }

    update() {
        this.x += this.vx;
        this.y += this.vy;
        this.vy += 0.08;
        this.life -= this.dec;
    }

    draw(ctx) {
        ctx.globalAlpha = this.life;
        ctx.fillStyle = this.color;
        if (this.glow) {
            ctx.shadowBlur = 12;
            ctx.shadowColor = this.color;
        }
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.r * this.life, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
    }
}

class ExplosionRing {
    constructor(x, y, color, big = false) {
        this.x = x;
        this.y = y;
        this.r = 0;
        this.maxR = big ? 80 : 40;
        this.color = color;
        this.life = 1;
    }

    get dead() {
        return this.life <= 0;
    }

    update() {
        this.r += 3;
        this.life -= 0.05;
    }

    draw(ctx) {
        ctx.strokeStyle = this.color;
        ctx.globalAlpha = this.life * 0.6;
        ctx.lineWidth = 3;
        ctx.shadowBlur = 15;
        ctx.shadowColor = this.color;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
        ctx.shadowBlur = 0;
    }
}

/* ════════════════════════════════════════
   子彈類別
════════════════════════════════════════ */
class Bullet extends Entity {
    constructor({ x, y, vx, vy, r, dmg, color, homing = false, plasma = false }) {
        super(x, y, r * 2, r * 2);
        this.vx = vx;
        this.vy = vy;
        this.r = r;
        this.dmg = dmg;
        this.color = color;
        this.homing = homing;
        this.plasma = plasma;
    }

    update(game) {
        if (this.dead) return;

        if (this.homing) {
            const targets = [...game.enemies, game.boss].filter(t => t && !t.dead);
            if (targets.length) {
                const nearest = targets.reduce((best, cur) =>
                    this.distanceTo(cur) < this.distanceTo(best) ? cur : best
                );
                const angle = Math.atan2(nearest.y - this.y, nearest.x - this.x);
                this.vx += Math.cos(angle) * 0.8;
                this.vy += Math.sin(angle) * 0.8;
                const spd = Math.hypot(this.vx, this.vy);
                if (spd > CONFIG.BULLET_SPEED) {
                    this.vx = (this.vx / spd) * CONFIG.BULLET_SPEED;
                    this.vy = (this.vy / spd) * CONFIG.BULLET_SPEED;
                }
            }
        }

        this.x += this.vx;
        this.y += this.vy;
        if (this.isOutOfBounds(CONFIG.W, CONFIG.H, 20)) {
            this.dead = true;
            return;
        }

        if (Math.random() < 0.4) {
            game.particles.push(new Particle({
                x: this.x,
                y: this.y,
                vx: (Math.random() - 0.5),
                vy: (Math.random() - 0.5),
                r: this.r * 0.5,
                color: this.color,
                dec: 0.15,
                glow: false,
            }));
        }
    }

    draw(ctx) {
        if (this.dead) return;
        ctx.save();
        ctx.shadowBlur = 14;
        ctx.shadowColor = this.color;
        ctx.fillStyle = this.color;
        if (this.plasma) {
            ctx.beginPath();
            ctx.arc(this.x, this.y, this.r, 0, Math.PI * 2);
            ctx.fill();
            ctx.globalAlpha = 0.4;
            ctx.beginPath();
            ctx.arc(this.x, this.y, this.r * 1.6, 0, Math.PI * 2);
            ctx.fill();
        } else {
            ctx.fillRect(this.x - this.r / 2, this.y - this.r, this.r, this.r * 2.5);
        }
        ctx.shadowBlur = 0;
        ctx.globalAlpha = 1;
        ctx.restore();
    }
}

class EnemyBullet extends Entity {
    constructor({ x, y, vx, vy, r = 4, color, dmg }) {
        super(x, y, r * 2, r * 2);
        this.vx = vx;
        this.vy = vy;
        this.r = r;
        this.color = color;
        this.dmg = dmg;
    }

    update(game) {
        const factor = game.skills.isTimeSlowed ? 0.25 : 1;
        this.x += this.vx * factor;
        this.y += this.vy * factor;
        if (this.isOutOfBounds(CONFIG.W, CONFIG.H, 20)) {
            this.dead = true;
        }
    }

    draw(ctx) {
        if (this.dead) return;
        ctx.save();
        ctx.shadowBlur = 10;
        ctx.shadowColor = this.color;
        ctx.fillStyle = this.color;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.restore();
    }
}

/* ════════════════════════════════════════
   道具類別
════════════════════════════════════════ */
class PowerUp extends Entity {
    constructor(x, y, type) {
        super(x, y, 24, 24);
        this.type = type;
        this.vy = 1.5;
        this.r = 12;
        this.life = 300;
        this.timer = 0;
    }

    get expired() {
        return this.life <= 0;
    }

    update(game) {
        this.y += this.vy;
        this.timer++;
        if (this.timer > this.life || this.y > CONFIG.H + 20) {
            this.life = 0;
            return;
        }
        if (game.player.distanceTo(this) < this.r + 16) {
            this.applyTo(game);
            this.life = 0;
        }
    }

    applyTo(game) {
        const p = game.player;
        switch (this.type) {
            case 'hp':
                p.hp = Math.min(p.maxHp, p.hp + 30);
                game.ui.addFloatText('❤️ +30 HP', this.x, this.y, '#22c55e');
                break;
            case 'shield':
                p.shield = p.maxShield;
                game.ui.addFloatText('🛡️ 護盾回復', this.x, this.y, '#38bdf8');
                break;
            case 'weapon':
                p.switchWeapon((p.weapon + 1) % WEAPONS.length, game);
                game.ui.addFloatText('🔫 武器升級', this.x, this.y, '#a855f7');
                break;
            case 'score':
                game.score += 500;
                game.ui.addFloatText('🌟 +500', this.x, this.y, '#f9d71c');
                break;
            case 'speed':
                p.activateSpeedBoost();
                game.ui.addFloatText('⚡ 加速！', this.x, this.y, '#f59e0b');
                break;
        }
        game.ui.updateHUD(game);
    }

    draw(ctx) {
        const blink = this.timer > this.life * 0.7 && Math.floor(this.timer / 8) % 2 === 0;
        if (blink) return;
        const cfg = POWERUP_CONFIG[this.type];
        ctx.save();
        ctx.shadowBlur = 14;
        ctx.shadowColor = cfg.color;
        ctx.strokeStyle = cfg.color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = 'rgba(0,0,0,0.6)';
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.font = '14px serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(cfg.icon, this.x, this.y);
        ctx.restore();
    }
}

/* ════════════════════════════════════════
   玩家戰機
════════════════════════════════════════ */
class Player extends Entity {
    constructor() {
        super(CONFIG.W / 2, CONFIG.H - 100, 40, 48);
        this.maxHp = 100;
        this.maxShield = 100;
        this.reset();
    }

    reset() {
        this.x = CONFIG.W / 2;
        this.y = CONFIG.H - 100;
        this.hp = this.maxHp;
        this.shield = this.maxShield;
        this.invincible = 0;
        this.weapon = 0;
        this.fireCooldown = 0;
        this.speedBoost = 1;
        this.speedBoostTimer = 0;
        this.trail = [];
    }

    activateSpeedBoost(durationFrames = 300) {
        this.speedBoost = 1.6;
        this.speedBoostTimer = durationFrames;
    }

    switchWeapon(idx, game) {
        if (idx < 0 || idx >= WEAPONS.length) return;
        this.weapon = idx;
        game.ui.updateHUD(game);
        game.ui.toast('🔫 切換到 ' + WEAPONS[idx].name, WEAPONS[idx].color);
    }

    update(game) {
        const input = game.input;
        const spd = CONFIG.PLAYER_SPEED * this.speedBoost;

        if (input.isPressed('ArrowLeft', 'a', 'A')) this.x -= spd;
        if (input.isPressed('ArrowRight', 'd', 'D')) this.x += spd;
        if (input.isPressed('ArrowUp', 'w', 'W')) this.y -= spd * 0.85;
        if (input.isPressed('ArrowDown', 's', 'S')) this.y += spd * 0.85;

        this.x = Math.max(this.w / 2, Math.min(CONFIG.W - this.w / 2, this.x));
        this.y = Math.max(this.h / 2 + 50, Math.min(CONFIG.H - this.h / 2, this.y));

        this.trail.push({ x: this.x, y: this.y });
        if (this.trail.length > 8) this.trail.shift();

        if (input.isPressed(' ', 'z', 'Z')) {
            this.fireCooldown--;
            if (this.fireCooldown <= 0) {
                this.shoot(game);
                this.fireCooldown = Math.floor(CONFIG.FPS_TARGET / WEAPONS[this.weapon].fireRate);
            }
        } else {
            this.fireCooldown = 0;
        }

        if (this.speedBoostTimer > 0) {
            this.speedBoostTimer--;
            if (this.speedBoostTimer === 0) this.speedBoost = 1;
        }

        if (this.invincible > 0) this.invincible--;

        if (this.shield < this.maxShield && this.invincible === 0 && game.skills.shieldActiveTimer === 0) {
            this.shield = Math.min(this.maxShield, this.shield + 0.08);
        }
    }

    shoot(game) {
        const w = WEAPONS[this.weapon];
        game.totalShots++;

        for (let i = 0; i < w.count; i++) {
            const offset = w.count > 1 ? (i - (w.count - 1) / 2) * 12 : 0;
            const angle = w.spread ? (i - (w.count - 1) / 2) * w.spread : 0;
            game.bullets.push(new Bullet({
                x: this.x + offset,
                y: this.y - this.h / 2 + 4,
                vx: Math.sin(angle) * CONFIG.BULLET_SPEED,
                vy: -CONFIG.BULLET_SPEED * Math.cos(angle),
                r: w.plasma ? 10 : w.name === 'LASER' ? 4 : 5,
                dmg: w.dmg * (1 + game.level * 0.1),
                color: w.color,
                homing: w.homing,
                plasma: w.plasma,
            }));
        }
    }

    takeDamage(dmg, game) {
        if (this.invincible > 0) return;

        if (game.skills.shieldActiveTimer > 0) {
            game.skills.shieldActiveTimer = 0;
            this.shield = 0;
            return;
        }

        if (this.shield > 0) {
            this.shield = Math.max(0, this.shield - dmg * 1.5);
            game.ui.updateHUD(game);
            return;
        }

        this.hp -= dmg;
        this.invincible = 120;
        game.screenShake(8);

        if (this.hp <= 0) {
            game.lives--;
            if (game.lives <= 0) {
                game.gameOver();
            } else {
                this.hp = 60;
                this.shield = 80;
                game.ui.updateHUD(game);
                game.ui.toast(`⚠️ 失去一條命！剩餘 ${game.lives} 命`, '#f87171');
            }
        }
        game.ui.updateHUD(game);
    }

    drawTrail(ctx) {
        this.trail.forEach((pt, i) => {
            ctx.globalAlpha = (i / this.trail.length) * 0.4;
            ctx.fillStyle = '#00c8ff';
            ctx.beginPath();
            ctx.arc(pt.x, pt.y + 10, 4 * (i / this.trail.length), 0, Math.PI * 2);
            ctx.fill();
        });
        ctx.globalAlpha = 1;
    }

    draw(ctx, shieldActiveTimer = 0) {
        if (this.invincible > 0 && Math.floor(this.invincible / 4) % 2 === 0) return;

        ctx.save();
        ctx.translate(this.x, this.y);

        // 引擎火焰
        const flameH = 25 + Math.random() * 12;
        const flameG = ctx.createLinearGradient(0, 16, 0, 16 + flameH);
        flameG.addColorStop(0, 'rgba(255,200,50,0.95)');
        flameG.addColorStop(0.4, 'rgba(255,80,0,0.8)');
        flameG.addColorStop(1, 'rgba(255,0,100,0)');
        ctx.fillStyle = flameG;
        ctx.beginPath();
        ctx.moveTo(-10, 14);
        ctx.lineTo(0, 14 + flameH);
        ctx.lineTo(10, 14);
        ctx.closePath();
        ctx.fill();

        // 引擎光
        const eg = ctx.createRadialGradient(0, 14, 0, 0, 14, 20);
        eg.addColorStop(0, 'rgba(255,200,50,0.5)');
        eg.addColorStop(1, 'transparent');
        ctx.fillStyle = eg;
        ctx.beginPath();
        ctx.arc(0, 14, 20, 0, Math.PI * 2);
        ctx.fill();

        // 護盾效果
        if (shieldActiveTimer > 0) {
            const sg = ctx.createRadialGradient(0, 0, 10, 0, 0, 32);
            sg.addColorStop(0, 'transparent');
            sg.addColorStop(0.7, 'rgba(0,200,255,0.15)');
            sg.addColorStop(1, 'rgba(0,200,255,0.5)');
            ctx.fillStyle = sg;
            ctx.beginPath();
            ctx.arc(0, 0, 32, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = `rgba(0,200,255,${0.6 + Math.sin(Date.now() / 100) * 0.3})`;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(0, 0, 32, 0, Math.PI * 2);
            ctx.stroke();
        }

        // 機身（多邊形）
        ctx.shadowBlur = 14;
        ctx.shadowColor = '#00c8ff';
        ctx.fillStyle = '#0a1a3a';
        ctx.beginPath();
        ctx.moveTo(0, -24);
        ctx.lineTo(18, 12);
        ctx.lineTo(10, 18);
        ctx.lineTo(0, 10);
        ctx.lineTo(-10, 18);
        ctx.lineTo(-18, 12);
        ctx.closePath();
        ctx.fill();

        // 機身紋理
        ctx.strokeStyle = 'rgba(0,200,255,0.7)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(0, -24);
        ctx.lineTo(14, 10);
        ctx.lineTo(8, 16);
        ctx.lineTo(0, 8);
        ctx.lineTo(-8, 16);
        ctx.lineTo(-14, 10);
        ctx.closePath();
        ctx.stroke();

        // 中線
        ctx.strokeStyle = 'rgba(0,200,255,0.9)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, -22);
        ctx.lineTo(0, 8);
        ctx.stroke();

        // 翼端燈
        [[-17, 12], [17, 12]].forEach(([lx, ly]) => {
            ctx.fillStyle = '#00ffff';
            ctx.shadowBlur = 8;
            ctx.shadowColor = '#00ffff';
            ctx.beginPath();
            ctx.arc(lx, ly, 2.5, 0, Math.PI * 2);
            ctx.fill();
        });

        // 砲管
        ctx.fillStyle = '#1a3a6a';
        [[-7, -16], [7, -16]].forEach(([gx, gy]) => {
            ctx.fillRect(gx - 2, gy, 4, 12);
        });

        ctx.shadowBlur = 0;
        ctx.restore();
    }
}

/* ════════════════════════════════════════
   敵人類別階層
════════════════════════════════════════ */
class Enemy extends Entity {
    constructor({ x, w, h, hp, speed, score, color, fireRate, bulletSpd, pattern, movePattern, wave }) {
        super(x, -h / 2, w, h);
        this.maxHp = hp * (1 + wave * 0.08);
        this.hp = this.maxHp;
        this.speed = speed * (1 + wave * 0.04);
        this.score = score;
        this.color = color;
        this.fireTimer = 0;
        this.fireRate = fireRate;
        this.bulletSpd = bulletSpd;
        this.pattern = pattern;
        this.movePattern = movePattern;
        this.timer = 0;
        this.angle = 0;
        this.startX = x;
    }

    static create(type, canvasWidth, wave) {
        const EnemyClass = ENEMY_CLASS_MAP[type];
        const patterns = ['zigzag', 'dive', 'sweep', 'spiral'];
        const movePattern = patterns[Math.floor(Math.random() * patterns.length)];
        return new EnemyClass(canvasWidth, wave, movePattern);
    }

    update(game) {
        if (this.dead) return;
        const spd = game.skills.isTimeSlowed ? this.speed * 0.25 : this.speed;
        this.timer++;

        switch (this.movePattern) {
            case 'zigzag':
                this.y += spd;
                this.x += Math.sin(this.timer * 0.06) * 2.8;
                break;
            case 'dive':
                this.y += spd * (this.y < CONFIG.H * 0.3 ? 1.8 : 0.9);
                break;
            case 'sweep':
                this.y += spd * 0.7;
                this.x = this.startX + Math.sin(this.timer * 0.03) * 120;
                break;
            case 'spiral':
                this.y += spd * 0.8;
                this.x += Math.sin(this.timer * 0.08) * 3.5;
                break;
            default:
                this.y += spd;
        }
        this.x = Math.max(this.w / 2, Math.min(CONFIG.W - this.w / 2, this.x));

        this.fireTimer++;
        if (this.fireTimer >= this.fireRate) {
            this.fireTimer = 0;
            this.fire(game);
        }

        if (this.y > CONFIG.H + 60) this.dead = true;
    }

    fire(game) {
        const spread = game.skills.isTimeSlowed ? 0.6 : 1;
        const toPlayer = Math.atan2(game.player.y - this.y, game.player.x - this.x);
        const patterns = {
            straight: [Math.PI / 2],
            spread: [-0.4 + Math.PI / 2, Math.PI / 2, 0.4 + Math.PI / 2],
            aim: [toPlayer],
            circle: [0, 1, 2, 3, 4, 5].map(i => (i * Math.PI) / 3),
        };
        const dirs = patterns[this.pattern] || [Math.PI / 2];

        dirs.forEach(angle => {
            game.enemyBullets.push(new EnemyBullet({
                x: this.x,
                y: this.y + this.h / 2,
                vx: Math.cos(angle) * this.bulletSpd * spread,
                vy: Math.sin(angle) * this.bulletSpd * spread,
                r: 4,
                color: this.color,
                dmg: 8 + game.wave * 1.5,
            }));
        });
    }

    drawBody(ctx) { }

    draw(ctx) {
        if (this.dead) return;
        this.drawBody(ctx);

        const bw = this.w;
        const bx = this.x - bw / 2;
        const by = this.y - this.h / 2 - 8;
        ctx.fillStyle = 'rgba(0,0,0,0.5)';
        ctx.fillRect(bx, by, bw, 5);
        const pct = this.hp / this.maxHp;
        ctx.fillStyle = pct > 0.5 ? '#22c55e' : pct > 0.25 ? '#f59e0b' : '#ef4444';
        ctx.fillRect(bx, by, bw * pct, 5);
    }
}

class FighterEnemy extends Enemy {
    constructor(canvasWidth, wave, movePattern) {
        const w = 32;
        super({
            x: w / 2 + Math.random() * (canvasWidth - w),
            w,
            h: 32,
            hp: 40,
            speed: 1.8,
            score: 100,
            color: '#ef4444',
            fireRate: 60,
            bulletSpd: 4,
            pattern: 'straight',
            movePattern,
            wave,
        });
    }

    drawBody(ctx) {
        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.rotate(this.angle);
        ctx.shadowBlur = 10;
        ctx.shadowColor = '#ef4444';
        ctx.fillStyle = '#1a0505';
        ctx.beginPath();
        ctx.moveTo(0, 16);
        ctx.lineTo(14, -10);
        ctx.lineTo(8, -16);
        ctx.lineTo(0, -8);
        ctx.lineTo(-8, -16);
        ctx.lineTo(-14, -10);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(0, 16);
        ctx.lineTo(12, -8);
        ctx.lineTo(6, -14);
        ctx.lineTo(0, -6);
        ctx.lineTo(-6, -14);
        ctx.lineTo(-12, -8);
        ctx.closePath();
        ctx.stroke();
        ctx.shadowBlur = 0;
        ctx.restore();
    }
}

class BomberEnemy extends Enemy {
    constructor(canvasWidth, wave, movePattern) {
        const w = 44;
        super({
            x: w / 2 + Math.random() * (canvasWidth - w),
            w,
            h: 44,
            hp: 100,
            speed: 0.9,
            score: 200,
            color: '#f97316',
            fireRate: 90,
            bulletSpd: 3.5,
            pattern: 'spread',
            movePattern,
            wave,
        });
    }

    drawBody(ctx) {
        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.rotate(this.angle);
        ctx.shadowBlur = 12;
        ctx.shadowColor = '#f97316';
        ctx.fillStyle = '#1a0800';
        ctx.beginPath();
        ctx.moveTo(0, 20);
        ctx.lineTo(20, -5);
        ctx.lineTo(16, -18);
        ctx.lineTo(0, -10);
        ctx.lineTo(-16, -18);
        ctx.lineTo(-20, -5);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#f97316';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, 18);
        ctx.lineTo(18, -4);
        ctx.lineTo(14, -16);
        ctx.lineTo(0, -8);
        ctx.lineTo(-14, -16);
        ctx.lineTo(-18, -4);
        ctx.closePath();
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,150,50,0.3)';
        ctx.beginPath();
        ctx.arc(0, 0, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.restore();
    }
}

class ScoutEnemy extends Enemy {
    constructor(canvasWidth, wave, movePattern) {
        const w = 22;
        super({
            x: w / 2 + Math.random() * (canvasWidth - w),
            w,
            h: 22,
            hp: 20,
            speed: 3.5,
            score: 150,
            color: '#a855f7',
            fireRate: 45,
            bulletSpd: 5,
            pattern: 'aim',
            movePattern,
            wave,
        });
    }

    drawBody(ctx) {
        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.rotate(this.angle);
        ctx.shadowBlur = 8;
        ctx.shadowColor = '#a855f7';
        ctx.fillStyle = '#100a1a';
        ctx.beginPath();
        ctx.moveTo(0, 11);
        ctx.lineTo(10, -9);
        ctx.lineTo(0, -5);
        ctx.lineTo(-10, -9);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#a855f7';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(0, 9);
        ctx.lineTo(8, -7);
        ctx.lineTo(0, -3);
        ctx.lineTo(-8, -7);
        ctx.closePath();
        ctx.stroke();
        ctx.shadowBlur = 0;
        ctx.restore();
    }
}

class CruiserEnemy extends Enemy {
    constructor(canvasWidth, wave, movePattern) {
        const w = 56;
        super({
            x: w / 2 + Math.random() * (canvasWidth - w),
            w,
            h: 56,
            hp: 300,
            speed: 0.65,
            score: 500,
            color: '#06b6d4',
            fireRate: 45,
            bulletSpd: 4.2,
            pattern: 'circle',
            movePattern,
            wave,
        });
    }

    drawBody(ctx) {
        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.rotate(this.angle);
        ctx.shadowBlur = 15;
        ctx.shadowColor = '#06b6d4';
        ctx.fillStyle = '#001a1a';
        ctx.beginPath();
        ctx.moveTo(0, 26);
        ctx.lineTo(26, -8);
        ctx.lineTo(20, -24);
        ctx.lineTo(0, -14);
        ctx.lineTo(-20, -24);
        ctx.lineTo(-26, -8);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#06b6d4';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, 24);
        ctx.lineTo(24, -6);
        ctx.lineTo(18, -22);
        ctx.lineTo(0, -12);
        ctx.lineTo(-18, -22);
        ctx.lineTo(-24, -6);
        ctx.closePath();
        ctx.stroke();
        ctx.rotate(this.timer * 0.05);
        ctx.strokeStyle = 'rgba(0,200,255,0.4)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(0, 0, 10, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, -10);
        ctx.lineTo(0, 10);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-10, 0);
        ctx.lineTo(10, 0);
        ctx.stroke();
        ctx.shadowBlur = 0;
        ctx.restore();
    }
}

const ENEMY_CLASS_MAP = Object.freeze({
    fighter: FighterEnemy,
    bomber: BomberEnemy,
    scout: ScoutEnemy,
    cruiser: CruiserEnemy,
});

/* ════════════════════════════════════════
   Boss 類別
════════════════════════════════════════ */
class Boss extends Entity {
    constructor(wave) {
        super(CONFIG.W / 2, -100, 90, 90);
        this.maxHp = 2000 + wave * 500;
        this.hp = this.maxHp;
        this.targetY = 110;
        this.vx = 0;
        this.vy = 1.5;
        this.timer = 0;
        this.fireTimer = 0;
        this.patternTimer = 0;
        this.pattern = 0;
        this.angle = 0;
    }

    update(game) {
        const spd = game.skills.isTimeSlowed ? 0.25 : 1;
        this.timer++;
        this.angle += 0.02 * spd;

        if (this.y < this.targetY) {
            this.y = Math.min(this.targetY, this.y + this.vy * spd * 2);
            return;
        }

        this.patternTimer++;
        if (this.patternTimer > 300) {
            this.pattern = (this.pattern + 1) % 4;
            this.patternTimer = 0;
        }

        this.vx += (Math.sin(this.timer * 0.012) * 3 - this.vx) * 0.04 * spd;
        this.x += this.vx * spd;
        this.x = Math.max(60, Math.min(CONFIG.W - 60, this.x));

        this.fireTimer++;
        const fireRate = this.hp < this.maxHp * 0.3 ? 12 : this.hp < this.maxHp * 0.6 ? 18 : 28;
        if (this.fireTimer >= fireRate) {
            this.fireTimer = 0;
            this.fire(game);
        }

        if (game.player.distanceTo(this) < 55) {
            game.player.takeDamage(20, game);
        }
    }

    fire(game) {
        const toPlayer = Math.atan2(game.player.y - this.y, game.player.x - this.x);
        const phase = this.hp < this.maxHp * 0.5 ? 2 : 1;

        switch (this.pattern % 4) {
            case 0:
                for (let i = -1; i <= 1; i++) {
                    game.enemyBullets.push(new EnemyBullet({
                        x: this.x,
                        y: this.y + 40,
                        vx: Math.cos(toPlayer + i * 0.15) * 6,
                        vy: Math.sin(toPlayer + i * 0.15) * 6,
                        r: 6,
                        color: '#f43f5e',
                        dmg: 15,
                    }));
                }
                break;
            case 1:
                for (let i = 0; i < 12; i++) {
                    const a = (i / 12) * Math.PI * 2 + this.angle;
                    game.enemyBullets.push(new EnemyBullet({
                        x: this.x,
                        y: this.y,
                        vx: Math.cos(a) * 5,
                        vy: Math.sin(a) * 5,
                        r: 5,
                        color: '#f97316',
                        dmg: 12,
                    }));
                }
                break;
            case 2:
                for (let i = 0; i < 3; i++) {
                    const a = this.angle * 2 + (i * Math.PI * 2) / 3;
                    game.enemyBullets.push(new EnemyBullet({
                        x: this.x,
                        y: this.y,
                        vx: Math.cos(a) * 4.5,
                        vy: Math.sin(a) * 4.5,
                        r: 5,
                        color: '#a855f7',
                        dmg: 14,
                    }));
                }
                break;
            case 3:
                if (phase >= 2) {
                    for (let i = 0; i < 20; i++) {
                        const a = (i / 20) * Math.PI * 2;
                        game.enemyBullets.push(new EnemyBullet({
                            x: this.x,
                            y: this.y,
                            vx: Math.cos(a) * 6.5,
                            vy: Math.sin(a) * 6.5,
                            r: 6,
                            color: '#f43f5e',
                            dmg: 18,
                        }));
                    }
                }
                break;
        }
    }

    draw(ctx) {
        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.shadowBlur = 15 + Math.sin(this.timer * 0.1) * 8;
        ctx.shadowColor = '#f43f5e';

        // 外殼
        ctx.fillStyle = '#1a0505';
        ctx.beginPath();
        ctx.moveTo(0, -44);
        ctx.lineTo(44, -12);
        ctx.lineTo(36, -38);
        ctx.lineTo(44, 28);
        ctx.lineTo(0, 42);
        ctx.lineTo(-44, 28);
        ctx.lineTo(-36, -38);
        ctx.lineTo(-44, -12);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = '#f43f5e';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(0, -42);
        ctx.lineTo(42, -10);
        ctx.lineTo(34, -36);
        ctx.lineTo(42, 26);
        ctx.lineTo(0, 40);
        ctx.lineTo(-42, 26);
        ctx.lineTo(-34, -36);
        ctx.lineTo(-42, -10);
        ctx.closePath();
        ctx.stroke();

        // 旋轉裝飾
        ctx.save();
        ctx.rotate(this.angle);
        ctx.strokeStyle = 'rgba(244,63,94,0.5)';
        ctx.lineWidth = 1.5;
        for (let i = 0; i < 4; i++) {
            const a = (i * Math.PI) / 2;
            ctx.beginPath();
            ctx.moveTo(Math.cos(a) * 20, Math.sin(a) * 20);
            ctx.lineTo(Math.cos(a) * 36, Math.sin(a) * 36);
            ctx.stroke();
        }
        ctx.beginPath();
        ctx.arc(0, 0, 20, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();

        // 核心
        const phase = this.hp < this.maxHp * 0.3 ? 3 : this.hp < this.maxHp * 0.6 ? 2 : 1;
        const coreColors = ['#f43f5e', '#f97316', '#f9d71c'];
        const cg = ctx.createRadialGradient(0, 0, 0, 0, 0, 16);
        cg.addColorStop(0, '#fff');
        cg.addColorStop(0.4, coreColors[phase - 1]);
        cg.addColorStop(1, 'transparent');
        ctx.fillStyle = cg;
        ctx.beginPath();
        ctx.arc(0, 0, 16, 0, Math.PI * 2);
        ctx.fill();

        ctx.shadowBlur = 0;
        ctx.restore();
    }
}

/* ════════════════════════════════════════
   技能管理器
════════════════════════════════════════ */
class SkillManager {
    constructor() {
        this.skills = {
            bomb: { maxCd: SKILL_CONFIG.bomb, cd: 0 },
            laser: { maxCd: SKILL_CONFIG.laser, cd: 0 },
            shield: { maxCd: SKILL_CONFIG.shield, cd: 0 },
            time: { maxCd: SKILL_CONFIG.time, cd: 0 },
        };
        this.reset();
    }

    get isTimeSlowed() {
        return this.timeSlowTimer > 0;
    }

    reset() {
        Object.values(this.skills).forEach(sk => { sk.cd = 0; });
        this.timeSlowTimer = 0;
        this.shieldActiveTimer = 0;
        this.laserActiveTimer = 0;
    }

    update() {
        Object.values(this.skills).forEach(sk => {
            if (sk.cd > 0) sk.cd--;
        });
        if (this.timeSlowTimer > 0) this.timeSlowTimer--;
        if (this.shieldActiveTimer > 0) this.shieldActiveTimer--;
        if (this.laserActiveTimer > 0) this.laserActiveTimer--;
    }

    use(name, game) {
        const sk = this.skills[name];
        if (!sk) return;
        if (sk.cd > 0) {
            game.ui.toast('⏳ 技能冷卻中', '#f87171');
            return;
        }
        sk.cd = sk.maxCd;

        switch (name) {
            case 'bomb':
                game.enemies.forEach(e => {
                    e.hp -= 200;
                    game.createExplosion(e.x, e.y, e.color);
                    if (e.hp <= 0) game.killEnemy(e);
                });
                if (game.boss) {
                    game.boss.hp -= 400;
                    if (game.boss.hp <= 0) game.killBoss();
                }
                for (let i = 0; i < 60; i++) {
                    const colors = ['#f9d71c', '#f97316', '#ef4444'];
                    game.particles.push(new Particle({
                        x: Math.random() * CONFIG.W,
                        y: Math.random() * CONFIG.H,
                        vx: (Math.random() - 0.5) * 8,
                        vy: (Math.random() - 0.5) * 8,
                        r: 4 + Math.random() * 6,
                        color: colors[Math.floor(Math.random() * colors.length)],
                        dec: 0.025,
                        glow: true,
                    }));
                }
                game.screenShake(15);
                game.ui.toast('💣 炸彈爆炸！', '#f9d71c');
                break;

            case 'laser':
                this.laserActiveTimer = 120;
                game.ui.toast('🔴 超級雷射啟動！', '#f43f5e');
                break;

            case 'shield':
                this.shieldActiveTimer = 300;
                game.player.shield = game.player.maxShield;
                game.ui.toast('🛡️ 護盾全開！', '#38bdf8');
                break;

            case 'time':
                this.timeSlowTimer = 360;
                game.ui.toast('⏰ 時間減速！', '#a855f7');
                break;
        }
        game.ui.updateSkillUI(this);
    }

    drawAndApplyLaser(ctx, game) {
        if (this.laserActiveTimer <= 0) return;
        const p = game.player;
        const intensity = this.laserActiveTimer / 120;

        ctx.save();
        const lg = ctx.createLinearGradient(p.x - 8, 0, p.x + 8, 0);
        lg.addColorStop(0, 'transparent');
        lg.addColorStop(0.5, `rgba(255,50,50,${intensity * 0.9})`);
        lg.addColorStop(1, 'transparent');
        ctx.fillStyle = lg;
        ctx.fillRect(p.x - 8, 0, 16, p.y);

        ctx.shadowBlur = 30;
        ctx.shadowColor = '#f43f5e';
        ctx.strokeStyle = `rgba(255,100,100,${intensity})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y - p.h / 2);
        ctx.lineTo(p.x, 0);
        ctx.stroke();

        ctx.lineWidth = 1;
        ctx.strokeStyle = `rgba(255,255,255,${intensity * 0.8})`;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y - p.h / 2);
        ctx.lineTo(p.x, 0);
        ctx.stroke();
        ctx.shadowBlur = 0;
        ctx.restore();

        game.enemies.forEach(e => {
            if (e.dead) return;
            if (Math.abs(e.x - p.x) < 14) {
                e.hp -= 4;
                if (e.hp <= 0) game.killEnemy(e);
                if (Math.random() < 0.3) {
                    game.particles.push(new Particle({
                        x: e.x,
                        y: e.y,
                        vx: (Math.random() - 0.5) * 5,
                        vy: -Math.random() * 5,
                        r: 3,
                        color: '#f43f5e',
                        dec: 0.08,
                        glow: true,
                    }));
                }
            }
        });

        if (game.boss && Math.abs(game.boss.x - p.x) < 24) {
            game.boss.hp -= 8;
            if (game.boss.hp <= 0) game.killBoss();
        }
    }
}

/* ════════════════════════════════════════
   輸入控制
════════════════════════════════════════ */
class InputHandler {
    constructor(game) {
        this.keys = {};
        this.handleKeydown = event => {
            if (!game.isActive() || !game.running || event.isComposing ||
                event.target.closest('input, textarea, select, button, [contenteditable="true"]')) return;
            const key = event.key.toLowerCase();
            if (!['arrowleft', 'arrowright', 'arrowup', 'arrowdown', 'a', 'd', 'w', 's', ' ', 'z', 'p', 'pause', 'q', 'e', 'r', 'f', '1', '2', '3', '4', '5'].includes(key)) return;
            event.preventDefault();
            if (key === 'p' || key === 'pause') {
                if (!event.repeat) game.togglePause();
                return;
            }
            if (game.paused) return;
            this.keys[event.key] = true;
            if (event.repeat) return;
            const skills = { q: 'bomb', e: 'laser', r: 'shield', f: 'time' };
            if (skills[key]) game.skills.use(skills[key], game);
            if (key >= '1' && key <= '5') game.player.switchWeapon(Number(key) - 1, game);
        };
        this.handleKeyup = event => { delete this.keys[event.key]; };
        this.handleBlur = () => {
            this.clear();
            if (game.running && !game.paused) game.togglePause();
        };
        document.addEventListener('keydown', this.handleKeydown);
        document.addEventListener('keyup', this.handleKeyup);
        window.addEventListener('blur', this.handleBlur);
    }

    isPressed(...names) {
        return names.some(name => Boolean(this.keys[name]));
    }

    clear() {
        this.keys = {};
    }

    dispose() {
        this.clear();
        document.removeEventListener('keydown', this.handleKeydown);
        document.removeEventListener('keyup', this.handleKeyup);
        window.removeEventListener('blur', this.handleBlur);
    }
}

class UIManager {
    constructor() {
        this.scoreEl = document.getElementById('fight-score');
        this.levelEl = document.getElementById('fight-level');
        this.waveEl = document.getElementById('fight-wave');
        this.livesEl = document.getElementById('fight-lives');
        this.hpFillEl = document.getElementById('fight-hp');
        this.shieldFillEl = document.getElementById('fight-shield');
        this.bossWrapEl = document.getElementById('fight-boss');
        this.bossFillEl = document.getElementById('fight-boss-hp');
        this.comboEl = document.getElementById('fight-combo');
        this.overlayEl = document.getElementById('fight-overlay');
        this.messageEl = document.getElementById('fight-message');
        this.startButton = document.getElementById('fight-start-btn');
        this.pauseButton = document.getElementById('fight-pause-btn');
        this.weaponButtons = [...document.querySelectorAll('#fight-weapons [data-weapon]')];
        this.listeners = [];
        this.floatTexts = [];
    }

    bindEvents(game) {
        const bind = (element, handler) => {
            element.addEventListener('click', handler);
            this.listeners.push([element, handler]);
        };
        bind(this.startButton, () => game.start());
        bind(this.pauseButton, () => game.togglePause());
        this.weaponButtons.forEach(button => bind(button, () => {
            if (!game.isActive() || !game.running || game.paused) return;
            game.player.switchWeapon(Number(button.dataset.weapon), game);
            this.updateHUD(game);
            game.canvas.focus({ preventScroll: true });
        }));
    }

    updateHUD(game) {
        const player = game.player;
        this.scoreEl.textContent = game.score.toLocaleString();
        this.levelEl.textContent = game.level;
        this.waveEl.textContent = game.wave;
        this.livesEl.textContent = '❤️'.repeat(Math.max(0, game.lives)) || '💀';
        const hpPercent = Math.max(0, player.hp / player.maxHp * 100);
        this.hpFillEl.style.width = `${hpPercent}%`;
        this.hpFillEl.className = 'level-bar' + (hpPercent < 30 ? ' low' : hpPercent < 60 ? ' mid' : '');
        this.shieldFillEl.style.width = `${Math.max(0, player.shield / player.maxShield * 100)}%`;
        if (game.boss) this.bossFillEl.style.width = `${Math.max(0, game.boss.hp / game.boss.maxHp * 100)}%`;
        this.weaponButtons.forEach((button, index) => button.setAttribute('aria-pressed', String(index === player.weapon)));
    }

    updateSkillUI(skillManager) {
        Object.entries(skillManager.skills).forEach(([name, skill]) => {
            document.getElementById(`fight-cd-${name}`).value = 100 - skill.cd / skill.maxCd * 100;
        });
    }

    updateCombo(combo) {
        this.comboEl.textContent = combo;
    }

    showBossBar(visible) {
        this.bossWrapEl.hidden = !visible;
    }

    setPauseVisible(paused) {
        this.pauseButton.textContent = paused ? '繼續' : '暫停';
        this.overlayEl.style.display = paused ? 'flex' : 'none';
        if (paused) view.replace(this.overlayEl, view.create('fight-set-pause-visible'));
    }

    hideOverlay() {
        this.overlayEl.style.display = 'none';
    }

    showGameOver({ score, wave, totalKills, maxCombo, acc }) {
        this.pauseButton.disabled = true;
        this.overlayEl.style.display = 'flex';
        view.replace(this.overlayEl, view.create('fight-show-game-over', {
            "score-tolocalestring": score.toLocaleString(),
            "wave": wave,
            "totalkills": totalKills,
            "maxcombo": maxCombo,
            "acc": acc,
        }));
    }

    addFloatText(text, x, y, color) {
        this.floatTexts.push({ text, x, y, color, frames: 60 });
    }

    update() {
        this.floatTexts = this.floatTexts.filter(item => --item.frames > 0);
        this.floatTexts.forEach(item => { item.y -= 0.8; });
    }

    draw(ctx) {
        ctx.save();
        ctx.font = 'bold 15px sans-serif';
        ctx.textAlign = 'center';
        this.floatTexts.forEach(item => {
            ctx.globalAlpha = item.frames / 60;
            ctx.fillStyle = item.color;
            ctx.fillText(item.text, item.x, item.y);
        });
        ctx.restore();
    }

    toast(message) {
        this.messageEl.textContent = message;
    }

    dispose() {
        this.listeners.forEach(([element, handler]) => element.removeEventListener('click', handler));
        this.listeners = [];
        this.floatTexts = [];
    }
}
// FighterSession 類別
class FighterSession {
    constructor(canvas, isActive) {
        this.canvas = canvas;
        this.ctx = new CanvasSurface(canvas, { width: CONFIG.W, height: CONFIG.H }).context;
        this.isActive = isActive;
        this.ui = new UIManager();

        this.background = new Background(CONFIG.W, CONFIG.H);
        this.player = new Player();
        this.skills = new SkillManager();
        this.input = new InputHandler(this);

        this.bullets = [];
        this.enemies = [];
        this.enemyBullets = [];
        this.particles = [];
        this.powerups = [];
        this.explosions = [];
        this.boss = null;

        this.score = 0;
        this.level = 1;
        this.wave = 1;
        this.lives = 3;
        this.paused = false;
        this.running = false;
        this.combo = 0;
        this.comboTimer = 0;
        this.maxCombo = 0;
        this.totalKills = 0;
        this.totalShots = 0;
        this.totalHits = 0;

        this.spawnTimer = 0;
        this.spawnInterval = 120;
        this.bossSpawned = false;
        this.waveKills = 0;
        this.waveKillsNeeded = 20;

        this.shakeX = 0;
        this.shakeY = 0;
        this.shakePower = 0;

        this.lastTime = 0;
        this.rafId = null;
        this.pendingTimers = new Set();
    }

    init() {
        this.ui.bindEvents(this);
        this.background.initStars();
        this.draw();
    }

    // 延遲事件使用遊戲時間，切換分頁或暫停時保留剩餘時間。
    setTimer(callback, delay) {
        this.pendingTimers.add({ callback, remaining: delay });
    }
    // 遊戲循環中更新延遲事件，根據 CONFIG.FPS_TARGET 控制更新頻率。
    clearTimers() {
        this.pendingTimers.clear();
    }
    // 遊戲循環開始，並根據 CONFIG.FPS_TARGET 控制更新頻率。
    stopLoop() {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
    }
    // 使用 requestAnimationFrame 進行遊戲循環，並根據 CONFIG.FPS_TARGET 控制更新頻率。
    startLoop() {
        this.stopLoop();
        this.lastTime = performance.now();
        const tick = timestamp => {
            if (!this.running || this.paused || !this.isActive()) return;
            const elapsed = timestamp - this.lastTime;
            const interval = 1000 / CONFIG.FPS_TARGET;
            if (elapsed >= interval) {
                this.lastTime = timestamp - elapsed % interval;
                this.update(interval / 1000);
                this.draw();
            }
            if (this.running && !this.paused) this.rafId = requestAnimationFrame(tick);
        };
        this.rafId = requestAnimationFrame(tick);
    }
    // 開始遊戲，重置所有狀態並初始化遊戲循環。
    start() {
        if (!this.isActive()) return;
        this.stopLoop();
        this.input.clear();
        this.ui.floatTexts = [];
        this.clearTimers();
        this.score = 0;
        this.level = 1;
        this.wave = 1;
        this.lives = 3;
        this.combo = 0;
        this.comboTimer = 0;
        this.maxCombo = 0;
        this.totalKills = 0;
        this.totalShots = 0;
        this.totalHits = 0;

        this.player.reset();
        this.skills.reset();

        this.bullets = [];
        this.enemies = [];
        this.enemyBullets = [];
        this.particles = [];
        this.powerups = [];
        this.explosions = [];
        this.boss = null;

        this.spawnTimer = 0;
        this.spawnInterval = 120;
        this.bossSpawned = false;
        this.waveKills = 0;
        this.waveKillsNeeded = 20;

        this.shakePower = 0;
        this.shakeX = 0;
        this.shakeY = 0;

        this.background.initStars();
        this.running = true;
        this.paused = false;

        this.ui.pauseButton.disabled = false;
        this.ui.setPauseVisible(false);
        this.ui.hideOverlay();
        this.canvas.focus({ preventScroll: true });
        this.ui.showBossBar(false);
        this.ui.updateHUD(this);
        this.ui.updateSkillUI(this.skills);
        this.ui.updateCombo(0);
        this.ui.toast('🚀 遊戲開始！防禦銀河系！', '#00c8ff');
        this.startLoop();
    }
    // 暫停或繼續遊戲，更新 UI 狀態並控制遊戲循環。
    togglePause() {
        if (!this.running) return;
        this.paused = !this.paused;
        this.input.clear();
        this.ui.setPauseVisible(this.paused);
        if (this.paused) this.stopLoop();
        else {
            this.canvas.focus({ preventScroll: true });
            this.startLoop();
        }
    }
    // 遊戲結束，停止遊戲循環並顯示結算畫面。
    gameOver() {
        this.running = false;
        this.stopLoop();
        this.input.clear();
        this.clearTimers();
        const acc = this.totalShots > 0 ? Math.floor((this.totalHits / this.totalShots) * 100) : 0;
        this.ui.showGameOver(
            {
                score: this.score,
                wave: this.wave,
                totalKills: this.totalKills,
                maxCombo: this.maxCombo,
                acc,
            }
        );
    }
    // 觸發畫面震動效果，根據 power 參數決定震動強度。
    screenShake(power) {
        this.shakePower = Math.max(this.shakePower, power);
    }
    // 創建爆炸效果，根據位置、顏色和大小生成粒子和爆炸環。
    createExplosion(x, y, color, big = false) {
        const count = big ? 50 : 25;
        for (let i = 0; i < count; i++) {
            const a = Math.random() * Math.PI * 2;
            const spd = (big ? 3 : 2) + Math.random() * (big ? 6 : 4);
            this.particles.push(new Particle({
                x,
                y,
                vx: Math.cos(a) * spd,
                vy: Math.sin(a) * spd,
                r: 2 + Math.random() * (big ? 7 : 4),
                color: Math.random() < 0.5 ? color : '#f9d71c',
                dec: 0.02 + Math.random() * 0.03,
                glow: true,
            }));
        }
        this.explosions.push(new ExplosionRing(x, y, color, big));
    }
    // 根據當前波次生成敵人類型，並將其加入遊戲中的敵人列表。
    spawnEnemy() {
        const types = this.wave <= 2
            ? ['fighter']
            : this.wave <= 4
                ? ['fighter', 'scout']
                : this.wave <= 6
                    ? ['fighter', 'scout', 'bomber']
                    : ['fighter', 'scout', 'bomber', 'cruiser'];
        const type = types[Math.floor(Math.random() * types.length)];
        this.enemies.push(Enemy.create(type, CONFIG.W, this.wave));
    }
    // 根據當前波次生成 Boss，並顯示 Boss 血條和提示訊息。
    spawnBoss() {
        this.boss = new Boss(this.wave);
        this.ui.showBossBar(true);
        this.ui.toast('💀 BOSS 出現！', '#f43f5e');
        this.screenShake(12);
    }
    // 檢查當前波次是否完成，若達到擊殺需求且敵人已清空，則生成 Boss。
    checkWaveComplete() {
        if (!this.bossSpawned && this.waveKills >= this.waveKillsNeeded && this.enemies.length === 0) {
            this.bossSpawned = true;
            this.spawnBoss();
        }
    }
    // 開始下一波次，重置相關狀態並更新 UI。
    nextWave() {
        this.wave++;
        this.waveKills = 0;
        this.waveKillsNeeded = 15 + this.wave * 5;
        this.bossSpawned = false;
        this.spawnInterval = Math.max(30, 120 - this.wave * 8);
        this.level = Math.ceil(this.wave / 2);
        this.ui.toast(`🌊 第 ${this.wave} 波次開始！`, '#00c8ff');
        this.ui.updateHUD(this);
    }

    killEnemy(enemy) {
        if (enemy.dead) return;
        enemy.dead = true;
        this.score += enemy.score * (1 + Math.floor(this.combo / 5));
        this.totalKills++;
        this.waveKills++;
        this.combo++;
        this.comboTimer = 180;
        this.maxCombo = Math.max(this.maxCombo, this.combo);
        this.totalHits++;
        this.createExplosion(enemy.x, enemy.y, enemy.color);
        this.ui.addFloatText('+' + enemy.score * (1 + Math.floor(this.combo / 5)), enemy.x, enemy.y, '#f9d71c');
        if (this.combo >= 5) {
            this.ui.addFloatText(`COMBO x${this.combo}!`, enemy.x, enemy.y - 30, '#f43f5e');
        }

        if (Math.random() < 0.15) {
            const types = Object.keys(POWERUP_CONFIG);
            const type = types[Math.floor(Math.random() * types.length)];
            this.powerups.push(new PowerUp(enemy.x, enemy.y, type));
        }
        this.ui.updateHUD(this);
    }

    killBoss() {
        if (!this.boss) return;
        const bx = this.boss.x;
        const by = this.boss.y;
        this.createExplosion(bx, by, '#f43f5e', true);
        for (let i = 0; i < 5; i++) {
            this.setTimer(() => {
                this.createExplosion(bx + (Math.random() - 0.5) * 80, by + (Math.random() - 0.5) * 60, '#f97316', false);
            }, i * 200);
        }
        this.score += 5000 * this.wave;
        this.totalKills++;
        this.ui.toast(`🏆 BOSS 擊敗！+${5000 * this.wave} 分`, '#f9d71c');
        this.screenShake(20);
        this.boss = null;
        this.ui.showBossBar(false);
        this.setTimer(() => this.nextWave(), 2000);
    }

    handleCollisions() {
        // 敵人子彈打中玩家
        this.enemyBullets.forEach(b => {
            if (b.dead) return;
            if (this.player.distanceTo(b) < b.r + 12) {
                b.dead = true;
                this.player.takeDamage(b.dmg, this);
            }
        });

        // 玩家子彈打中敵人與 Boss
        this.bullets.forEach(b => {
            if (b.dead) return;
            this.enemies.forEach(e => {
                if (e.dead || b.dead) return;
                if (e.distanceTo(b) < e.w / 2 + b.r) {
                    b.dead = !b.plasma;
                    e.hp -= b.dmg;
                    this.totalHits++;
                    if (Math.random() < 0.3) {
                        this.particles.push(new Particle({
                            x: b.x,
                            y: b.y,
                            vx: (Math.random() - 0.5) * 4,
                            vy: (Math.random() - 0.5) * 4,
                            r: 3,
                            color: b.color,
                            dec: 0.1,
                            glow: false,
                        }));
                    }
                    if (e.hp <= 0) this.killEnemy(e);
                }
            });

            if (this.boss && !b.dead) {
                if (this.boss.distanceTo(b) < 55 + b.r) {
                    b.dead = !b.plasma;
                    this.boss.hp -= b.dmg;
                    if (Math.random() < 0.2) {
                        this.particles.push(new Particle({
                            x: b.x,
                            y: b.y,
                            vx: (Math.random() - 0.5) * 5,
                            vy: (Math.random() - 0.5) * 5,
                            r: 4,
                            color: b.color,
                            dec: 0.08,
                            glow: true,
                        }));
                    }
                    if (this.boss.hp <= 0) this.killBoss();
                }
            }
        });

        // 玩家與敵人機體碰撞
        this.enemies.forEach(e => {
            if (e.dead) return;
            if (this.player.distanceTo(e) < e.w / 2 + 14) {
                this.player.takeDamage(20, this);
            }
        });
    }

    update(dt) {
        if (this.paused || !this.running) return;

        [...this.pendingTimers].forEach(timer => {
            timer.remaining -= dt * 1000;
            if (timer.remaining <= 0) {
                this.pendingTimers.delete(timer);
                timer.callback();
            }
        });
        this.ui.update();

        this.player.update(this);
        this.skills.update();
        this.ui.updateSkillUI(this.skills);

        if (!this.bossSpawned) {
            this.spawnTimer++;
            if (this.spawnTimer >= this.spawnInterval) {
                this.spawnTimer = 0;
                this.spawnEnemy();
            }
        }

        this.bullets.forEach(b => b.update(this));
        this.bullets = this.bullets.filter(b => !b.dead);

        this.enemyBullets.forEach(b => b.update(this));
        this.enemies.forEach(e => e.update(this));

        this.handleCollisions();

        this.enemyBullets = this.enemyBullets.filter(b => !b.dead);

        this.powerups.forEach(p => p.update(this));
        this.powerups = this.powerups.filter(p => !p.expired);

        if (this.boss) this.boss.update(this);

        this.particles.forEach(p => p.update());
        this.particles = this.particles.filter(p => !p.dead);

        this.explosions.forEach(e => e.update());
        this.explosions = this.explosions.filter(e => !e.dead);

        this.enemies = this.enemies.filter(e => !e.dead);

        if (this.comboTimer > 0) this.comboTimer--;
        else if (this.combo > 0) this.combo = 0;
        this.ui.updateCombo(this.combo);

        this.background.update(this.skills.isTimeSlowed);

        if (this.shakePower > 0) {
            this.shakeX = (Math.random() - 0.5) * this.shakePower * 2;
            this.shakeY = (Math.random() - 0.5) * this.shakePower * 2;
            this.shakePower *= 0.85;
            if (this.shakePower < 0.5) {
                this.shakePower = 0;
                this.shakeX = 0;
                this.shakeY = 0;
            }
        }

        this.checkWaveComplete();
        this.ui.updateHUD(this);
    }

    draw() {
        const ctx = this.ctx;
        ctx.save();
        if (this.shakePower > 0) ctx.translate(this.shakeX, this.shakeY);

        this.background.draw(ctx);

        if (this.skills.isTimeSlowed) {
            ctx.fillStyle = 'rgba(168,85,247,0.06)';
            ctx.fillRect(0, 0, CONFIG.W, CONFIG.H);
        }

        this.explosions.forEach(e => e.draw(ctx));

        this.particles.forEach(p => p.draw(ctx));
        ctx.globalAlpha = 1;

        if (this.running) this.skills.drawAndApplyLaser(ctx, this);

        this.powerups.forEach(p => p.draw(ctx));
        this.enemyBullets.forEach(b => b.draw(ctx));
        this.bullets.forEach(b => b.draw(ctx));
        this.enemies.forEach(e => e.draw(ctx));

        if (this.boss) this.boss.draw(ctx);

        this.player.drawTrail(ctx);
        if (this.running) {
            this.player.draw(ctx, this.skills.shieldActiveTimer);
        }

        this.ui.draw(ctx);
        ctx.restore();
    }
}

