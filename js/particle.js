// particle.js — Система частиц (взрывы, следы, искры)
// =====================================================

import { rand, TAU, withGlow } from './utils.js';

/** Одна частица */
class Particle {
    constructor(x, y, opts = {}) {
        this.x = x;
        this.y = y;
        const angle = opts.angle !== undefined ? opts.angle : rand(0, TAU);
        const speed = opts.speed !== undefined ? opts.speed : rand(50, 200);
        this.vx = Math.cos(angle) * speed;
        this.vy = Math.sin(angle) * speed;
        this.life = opts.life || rand(0.4, 0.9);
        this.maxLife = this.life;
        this.size = opts.size || rand(2, 4);
        this.color = opts.color || '#0ff';
        this.friction = opts.friction !== undefined ? opts.friction : 2.5;
        this.gravity = opts.gravity || 0;
        this.dead = false;
    }

    update(dt) {
        this.x += this.vx * dt;
        this.y += this.vy * dt;
        this.vx *= Math.max(0, 1 - this.friction * dt);
        this.vy *= Math.max(0, 1 - this.friction * dt);
        this.vy += this.gravity * dt;
        this.life -= dt;
        if (this.life <= 0) this.dead = true;
    }

    render(ctx) {
        const t = Math.max(0, this.life / this.maxLife);
        const alpha = t;
        const size = this.size * t;
        ctx.globalAlpha = alpha;
        withGlow(ctx, this.color, 8, () => {
            ctx.fillStyle = this.color;
            ctx.beginPath();
            ctx.arc(this.x, this.y, Math.max(0.5, size), 0, TAU);
            ctx.fill();
        });
    }
}

/** Система: хранит и обновляет все частицы */
export class ParticleSystem {
    constructor() {
        this.particles = [];
    }

    /** Взрыв из N частиц в точке */
    explosion(x, y, opts = {}) {
        const count = opts.count || 24;
        const color = opts.color || '#ff0';
        const speed = opts.speed || 220;
        const size = opts.size || 4;
        for (let i = 0; i < count; i++) {
            this.particles.push(new Particle(x, y, {
                angle: (i / count) * TAU + rand(-0.2, 0.2),
                speed: rand(speed * 0.4, speed),
                life: rand(0.4, 0.9),
                size: rand(size * 0.5, size * 1.4),
                color,
                friction: 3,
            }));
        }
        // Несколько быстрых искр
        for (let i = 0; i < count / 3; i++) {
            this.particles.push(new Particle(x, y, {
                speed: rand(speed, speed * 1.8),
                life: rand(0.2, 0.5),
                size: rand(1, 2),
                color: '#fff',
                friction: 4,
            }));
        }
    }

    /** Большой взрыв (для босса/бомбы) */
    bigExplosion(x, y, opts = {}) {
        const color = opts.color || '#f80';
        // Несколько волн
        this.explosion(x, y, { count: 40, color, speed: 320, size: 6 });
        setTimeout(() => this.explosion(x, y, { count: 30, color: '#ff0', speed: 240, size: 5 }), 80);
        setTimeout(() => this.explosion(x, y, { count: 24, color: '#fff', speed: 180, size: 4 }), 160);
    }

    /** След двигателя (несколько частиц) */
    trail(x, y, color = '#0af', count = 2) {
        for (let i = 0; i < count; i++) {
            this.particles.push(new Particle(x + rand(-3, 3), y, {
                angle: Math.PI / 2 + rand(-0.3, 0.3),
                speed: rand(40, 120),
                life: rand(0.2, 0.4),
                size: rand(2, 4),
                color,
                friction: 2,
            }));
        }
    }

    /** Искорки при попадании пули */
    spark(x, y, color = '#0ff') {
        for (let i = 0; i < 6; i++) {
            this.particles.push(new Particle(x, y, {
                speed: rand(60, 180),
                life: rand(0.15, 0.35),
                size: rand(1.5, 3),
                color,
                friction: 4,
            }));
        }
    }

    update(dt) {
        for (const p of this.particles) p.update(dt);
        this.particles = this.particles.filter(p => !p.dead);
    }

    render(ctx) {
        ctx.globalAlpha = 1;
        for (const p of this.particles) p.render(ctx);
        ctx.globalAlpha = 1;
    }

    clear() {
        this.particles = [];
    }
}
