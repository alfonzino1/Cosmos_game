// bullet.js — Пули игрока и врагов, лазер
// ===========================================

import { withGlow, TAU, COLORS } from './utils.js';

/** Обычная пуля (игрок или враг) */
export class Bullet {
    constructor(x, y, vx, vy, opts = {}) {
        this.x = x;
        this.y = y;
        this.vx = vx;
        this.vy = vy;
        this.radius = opts.radius || 4;
        this.color = opts.color || COLORS.playerBullet;
        this.damage = opts.damage || 1;
        this.fromPlayer = opts.fromPlayer !== false; // по умолчанию true
        this.isLaser = opts.isLaser || false;
        this.life = opts.life || 3; // сек до автоудаления
        this.dead = false;
        // Для удлинения пули в направлении движения
        this.angle = Math.atan2(vy, vx);
    }

    update(dt) {
        this.x += this.vx * dt;
        this.y += this.vy * dt;
        this.life -= dt;
        if (this.life <= 0) this.dead = true;
    }

    /** Проверка выхода за пределы экрана */
    isOffscreen(width, height, margin = 40) {
        return (
            this.x < -margin || this.x > width + margin ||
            this.y < -margin || this.y > height + margin
        );
    }

    render(ctx) {
        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.rotate(this.angle);
        withGlow(ctx, this.color, 12, () => {
            ctx.fillStyle = this.color;
            // Вытянутая капсула
            const len = this.isLaser ? 26 : 14;
            const w = this.radius;
            ctx.beginPath();
            ctx.ellipse(0, 0, len / 2, w, 0, 0, TAU);
            ctx.fill();
            // Светлое ядро
            ctx.fillStyle = '#fff';
            ctx.globalAlpha = 0.8;
            ctx.beginPath();
            ctx.ellipse(0, 0, len / 3, w * 0.5, 0, 0, TAU);
            ctx.fill();
            ctx.globalAlpha = 1;
        });
        ctx.restore();
    }
}
