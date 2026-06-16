// powerup.js — Бонусы, выпадающие из врагов
// ============================================

import { rand, TAU, CONFIG, COLORS, withGlow } from './utils.js';
import { audio } from './audio.js';

export const POWERUP_TYPES = ['weapon', 'shield', 'life', 'bomb', 'rapid'];

const POWERUP_META = {
    weapon: { color: COLORS.powerWeapon, symbol: 'W', label: 'ОРУЖИЕ' },
    shield: { color: COLORS.powerShield, symbol: 'S', label: 'ЩИТ' },
    life:   { color: COLORS.powerLife,   symbol: '+', label: 'ЖИЗНЬ' },
    bomb:   { color: COLORS.powerBomb,   symbol: 'B', label: 'БОМБА' },
    rapid:  { color: COLORS.powerRapid,  symbol: 'R', label: 'СКОРОСТРЕЛ' },
};

export class Powerup {
    constructor(x, y, type) {
        this.x = x;
        this.y = y;
        this.type = type;
        this.meta = POWERUP_META[type];
        this.radius = CONFIG.POWERUP_RADIUS;
        this.vy = CONFIG.POWERUP_SPEED;
        this.vx = rand(-30, 30);
        this.life = CONFIG.POWERUP_LIFETIME;
        this.t = 0;
        this.dead = false;
    }

    update(dt, width, height) {
        this.t += dt;
        this.life -= dt;
        this.x += this.vx * dt;
        this.y += this.vy * dt;
        this.vx *= Math.max(0, 1 - 1.5 * dt);

        if (this.x < this.radius || this.x > width - this.radius) {
            this.vx *= -1;
        }
        if (this.y > height + 40 || this.life <= 0) {
            this.dead = true;
        }
    }

    render(ctx) {
        const pulse = 1 + Math.sin(this.t * 6) * 0.1;
        const fading = this.life < 3;
        const blink = fading && Math.floor(this.life * 8) % 2 === 0;
        if (blink) return;

        ctx.save();
        ctx.translate(this.x, this.y);
        const r = this.radius * pulse;

        withGlow(ctx, this.meta.color, 18, () => {
            // Вращающийся квадрат
            ctx.rotate(this.t * 1.2);
            ctx.strokeStyle = this.meta.color;
            ctx.lineWidth = 2.5;
            ctx.fillStyle = 'rgba(10, 10, 30, 0.7)';
            ctx.beginPath();
            ctx.rect(-r, -r, r * 2, r * 2);
            ctx.fill();
            ctx.stroke();
            // Внутренний квадрат
            ctx.rotate(Math.PI / 4);
            ctx.beginPath();
            ctx.rect(-r * 0.6, -r * 0.6, r * 1.2, r * 1.2);
            ctx.stroke();
        });

        // Буква-символ
        ctx.rotate(0);
        ctx.fillStyle = '#fff';
        ctx.font = `bold ${Math.floor(r * 1.1)}px 'Courier New', monospace`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        withGlow(ctx, this.meta.color, 10, () => {
            ctx.fillText(this.meta.symbol, 0, 1);
        });

        ctx.restore();
    }
}

/** Случайный бонус с заданной вероятностью */
export function maybeDropPowerup(x, y, baseChance = CONFIG.POWERUP_DROP_CHANCE, enemyType = 'scout') {
    // У танков и боссов шанс выпадения выше
    let chance = baseChance;
    if (enemyType === 'tank') chance += 0.25;
    if (enemyType === 'boss') chance = 1.0;

    if (Math.random() > chance) return null;

    // Взвешенный выбор типа
    const weights = {
        weapon: 30,
        shield: 20,
        rapid:  20,
        bomb:   15,
        life:   10, // самый редкий
    };
    if (enemyType === 'boss') {
        // Босс даёт гарантированно ценный бонус
        weights.life += 30;
        weights.bomb += 20;
    }

    const total = Object.values(weights).reduce((a, b) => a + b, 0);
    let r = Math.random() * total;
    for (const type of POWERUP_TYPES) {
        r -= weights[type];
        if (r <= 0) return new Powerup(x, y, type);
    }
    return new Powerup(x, y, 'weapon');
}
