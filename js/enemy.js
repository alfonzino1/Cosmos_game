// enemy.js — Враги: Scout, Fighter, Tank, Boss
// ===============================================

import { rand, clamp, TAU, COLORS, withGlow } from './utils.js';
import { Bullet } from './bullet.js';
import { audio } from './audio.js';

// Базовый класс врага
export class Enemy {
    constructor(x, y, opts = {}) {
        this.x = x;
        this.y = y;
        this.vx = 0;
        this.vy = 0;
        this.type = opts.type || 'scout';
        this.radius = opts.radius || 16;
        this.hp = opts.hp || 1;
        this.maxHp = this.hp;
        this.color = opts.color || COLORS.scout;
        this.speed = opts.speed || 120;
        this.fireRate = opts.fireRate || 0;     // выстрелов в секунду (0 = не стреляет)
        this.fireCooldown = rand(0.5, 2);
        this.scoreValue = opts.scoreValue || 100;
        this.dead = false;
        this.t = 0;                              // возраст
        this.bullets = [];                       // пули врага
        this.targetX = x;
        this.targetY = y;
        this.hitFlash = 0;                       // вспышка при попадании
    }

    takeDamage(dmg) {
        this.hp -= dmg;
        this.hitFlash = 0.1;
        if (this.hp <= 0) {
            this.dead = true;
            return true; // убит
        }
        return false;
    }

    /** Стрельба в сторону игрока */
    shootAt(player, opts = {}) {
        const dx = player.x - this.x;
        const dy = player.y - this.y;
        const d = Math.hypot(dx, dy) || 1;
        const speed = opts.speed || 280;
        this.bullets.push(new Bullet(
            this.x, this.y + this.radius,
            (dx / d) * speed, (dy / d) * speed,
            { fromPlayer: false, color: COLORS.enemyBullet, radius: 5 }
        ));
        audio.enemyShoot();
    }

    /** Веер пуль */
    shootSpread(player, count = 5, spread = 0.8) {
        const baseAngle = Math.atan2(player.y - this.y, player.x - this.x);
        const speed = 260;
        for (let i = 0; i < count; i++) {
            const a = baseAngle - spread / 2 + (spread / (count - 1)) * i;
            this.bullets.push(new Bullet(
                this.x, this.y,
                Math.cos(a) * speed, Math.sin(a) * speed,
                { fromPlayer: false, color: COLORS.enemyBullet, radius: 5 }
            ));
        }
        audio.enemyShoot();
    }

    update(dt, player, width, height) {
        this.t += dt;
        if (this.hitFlash > 0) this.hitFlash -= dt;

        // Поведение по типу
        this.behavior(dt, player, width, height);

        this.x += this.vx * dt;
        this.y += this.vy * dt;

        // Стрельба
        if (this.fireRate > 0 && player && player.alive) {
            this.fireCooldown -= dt;
            if (this.fireCooldown <= 0) {
                this.shootAt(player);
                this.fireCooldown = 1 / this.fireRate;
            }
        }

        // Уход за нижний край = ушёл (не убит, без очков)
        if (this.y > height + 60) this.dead = true;
        if (this.x < -100 || this.x > width + 100) this.dead = true;
    }

    behavior(dt, player, width, height) {
        // переопределяется в подклассах
        this.vy = this.speed;
        this.vx = 0;
    }

    render(ctx) {
        const flash = this.hitFlash > 0;
        const color = flash ? '#fff' : this.color;
        withGlow(ctx, color, 14, () => {
            ctx.strokeStyle = color;
            ctx.lineWidth = 2;
            ctx.fillStyle = flash ? 'rgba(255,255,255,0.4)' : 'rgba(20,5,20,0.5)';
            this.drawShape(ctx);
        });
    }

    drawShape(ctx) {
        // переопределяется
        ctx.beginPath();
        ctx.arc(0, 0, this.radius, 0, TAU);
        ctx.fill();
        ctx.stroke();
    }
}

// ===== SCOUT — маленький, быстрый, летит на игрока =====
export class Scout extends Enemy {
    constructor(x, y) {
        super(x, y, {
            type: 'scout', radius: 13, hp: 1, color: COLORS.scout,
            speed: 160, fireRate: 0, scoreValue: 100,
        });
    }

    behavior(dt, player) {
        // Лёгкое наведение по X на игрока
        if (player) {
            const dx = player.x - this.x;
            this.vx = Math.sign(dx) * Math.min(80, Math.abs(dx) * 1.5);
        }
        this.vy = this.speed;
    }

    drawShape(ctx) {
        // Алмаз
        const r = this.radius;
        ctx.beginPath();
        ctx.moveTo(0, r);
        ctx.lineTo(r * 0.8, 0);
        ctx.lineTo(0, -r);
        ctx.lineTo(-r * 0.8, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
    }
}

// ===== FIGHTER — зигзаг + стрельба =====
export class Fighter extends Enemy {
    constructor(x, y) {
        super(x, y, {
            type: 'fighter', radius: 17, hp: 3, color: COLORS.fighter,
            speed: 90, fireRate: 0.6, scoreValue: 200,
        });
        this.zigzagPhase = rand(0, TAU);
        this.zigzagAmp = rand(120, 200);
    }

    behavior(dt, player) {
        this.zigzagPhase += dt * 2;
        this.vx = Math.sin(this.zigzagPhase) * this.zigzagAmp;
        this.vy = this.speed;
    }

    drawShape(ctx) {
        const r = this.radius;
        ctx.beginPath();
        ctx.moveTo(0, r);
        ctx.lineTo(r, r * 0.2);
        ctx.lineTo(r * 0.4, -r * 0.6);
        ctx.lineTo(0, -r);
        ctx.lineTo(-r * 0.4, -r * 0.6);
        ctx.lineTo(-r, r * 0.2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
    }
}

// ===== TANK — большой, медленный, стреляет веером =====
export class Tank extends Enemy {
    constructor(x, y) {
        super(x, y, {
            type: 'tank', radius: 24, hp: 8, color: COLORS.tank,
            speed: 50, fireRate: 0, scoreValue: 400,
        });
        this.burstCooldown = rand(2, 4);
    }

    behavior(dt, player) {
        this.vx = Math.sin(this.t * 0.8) * 30;
        this.vy = this.speed;

        // Веер вместо обычной стрельбы
        this.burstCooldown -= dt;
        if (this.burstCooldown <= 0 && player && player.alive && this.y > 0 && this.y < 600) {
            this.shootSpread(player, 5, 0.9);
            this.burstCooldown = rand(2.5, 4);
        }
    }

    drawShape(ctx) {
        const r = this.radius;
        // Шестиугольник
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
            const a = (i / 6) * TAU + Math.PI / 6;
            const px = Math.cos(a) * r;
            const py = Math.sin(a) * r;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Внутренний круг
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.4, 0, TAU);
        ctx.stroke();
    }
}

// ===== BOSS — появляется каждые 5 волн =====
export class Boss extends Enemy {
    constructor(x, y, waveNumber) {
        const hp = 50 + Math.floor(waveNumber / 5) * 30;
        super(x, y, {
            type: 'boss', radius: 55, hp, color: COLORS.boss,
            speed: 40, fireRate: 0, scoreValue: 2000,
        });
        this.maxHp = hp;
        this.entering = true;
        this.targetY = 120;
        this.patternTimer = 0;
        this.patternIndex = 0;
        this.bossBar = true; // флаг для HUD
    }

    behavior(dt, player, width, height) {
        // Вход сверху до целевой позиции
        if (this.entering) {
            this.vy = 60;
            this.vx = 0;
            if (this.y >= this.targetY) {
                this.entering = false;
            }
            return;
        }

        // Движение по горизонтали (влево-вправо)
        this.vy = Math.sin(this.t * 0.6) * 15;
        this.vx = Math.sin(this.t * 0.8) * 90;

        // Паттерны атак
        this.patternTimer -= dt;
        if (this.patternTimer <= 0 && player && player.alive) {
            this.patternIndex = (this.patternIndex + 1) % 3;
            this.executePattern(this.patternIndex, player, width, height);
            this.patternTimer = rand(1.4, 2.2);
        }
    }

    executePattern(idx, player, width, height) {
        if (idx === 0) {
            // Кольцевая атака
            const n = 16;
            for (let i = 0; i < n; i++) {
                const a = (i / n) * TAU;
                this.bullets.push(new Bullet(
                    this.x, this.y,
                    Math.cos(a) * 200, Math.sin(a) * 200,
                    { fromPlayer: false, color: COLORS.enemyBullet, radius: 5 }
                ));
            }
            audio.enemyShoot();
        } else if (idx === 1) {
            // Тройной веер в игрока
            this.shootSpread(player, 7, 1.2);
        } else {
            // Залп вниз
            for (let i = -3; i <= 3; i++) {
                this.bullets.push(new Bullet(
                    this.x + i * 14, this.y + this.radius,
                    i * 30, 260,
                    { fromPlayer: false, color: COLORS.enemyBullet, radius: 5 }
                ));
            }
            audio.enemyShoot();
        }
    }

    drawShape(ctx) {
        const r = this.radius;
        // Крупный многоугольник
        ctx.beginPath();
        for (let i = 0; i < 8; i++) {
            const a = (i / 8) * TAU;
            const rr = r * (i % 2 === 0 ? 1 : 0.7);
            const px = Math.cos(a) * rr;
            const py = Math.sin(a) * rr;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Центральное ядро
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.35, 0, TAU);
        ctx.fillStyle = '#fff';
        ctx.globalAlpha = 0.5 + Math.sin(this.t * 4) * 0.3;
        ctx.fill();
        ctx.globalAlpha = 1;
    }
}

// ===== Фабрика врагов =====
export function createEnemy(type, x, y, waveNumber) {
    switch (type) {
        case 'scout':   return new Scout(x, y);
        case 'fighter': return new Fighter(x, y);
        case 'tank':    return new Tank(x, y);
        case 'boss':    return new Boss(x, y, waveNumber);
        default:        return new Scout(x, y);
    }
}
