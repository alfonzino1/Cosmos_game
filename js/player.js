// player.js — Корабль игрока
// =============================

import { Vec2, clamp, CONFIG, COLORS, withGlow, TAU } from './utils.js';
import { Bullet } from './bullet.js';
import { audio } from './audio.js';

// Типы оружия
export const WEAPONS = {
    SINGLE: { name: 'ОДИНАРНЫЙ', level: 0 },
    DOUBLE: { name: 'ДВОЙНОЙ',   level: 1 },
    SPREAD: { name: 'СПРЕД',     level: 2 },
    LASER:  { name: 'ЛАЗЕР',     level: 3 },
};
const WEAPON_ORDER = [WEAPONS.SINGLE, WEAPONS.DOUBLE, WEAPONS.SPREAD, WEAPONS.LASER];

export class Player {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.vx = 0;
        this.vy = 0;
        this.radius = CONFIG.PLAYER_RADIUS;

        this.hp = CONFIG.PLAYER_MAX_HP;
        this.maxHp = CONFIG.PLAYER_MAX_HP;
        this.lives = CONFIG.PLAYER_START_LIVES;

        // Оружие
        this.weaponLevel = 0;        // индекс в WEAPON_ORDER
        this.fireCooldown = 0;
        this.rapidFireTimer = 0;     // время действия rapid fire

        // Защита
        this.shield = false;
        this.invulnTimer = 0;        // неуязвимость после удара
        this.respawnTimer = 0;       // задержка перед respawn
        this.alive = true;

        // Угол наклона корабля при движении в стороны
        this.tilt = 0;

        this.dead = false;           // флаг конца игры (lives = 0)
        this.bullets = [];           // пули, созданные игроком (для игры)
    }

    get weapon() {
        return WEAPON_ORDER[this.weaponLevel];
    }

    get isInvulnerable() {
        return this.invulnTimer > 0;
    }

    /** Обработка ввода и движение */
    update(dt, input, width, height) {
        if (!this.alive) {
            // Respawn countdown
            if (this.respawnTimer > 0) {
                this.respawnTimer -= dt;
                if (this.respawnTimer <= 0 && this.lives > 0) {
                    this.respawn();
                }
            }
            return;
        }

        // Таймеры
        if (this.invulnTimer > 0) this.invulnTimer -= dt;
        if (this.rapidFireTimer > 0) this.rapidFireTimer -= dt;
        if (this.fireCooldown > 0) this.fireCooldown -= dt;

        // Ввод движения
        let ax = 0, ay = 0;
        if (input.left)  ax -= 1;
        if (input.right) ax += 1;
        if (input.up)    ay -= 1;
        if (input.down)  ay += 1;
        if (ax !== 0 && ay !== 0) {
            const inv = 1 / Math.SQRT2;
            ax *= inv; ay *= inv;
        }

        this.vx += ax * CONFIG.PLAYER_ACCEL * dt;
        this.vy += ay * CONFIG.PLAYER_ACCEL * dt;

        // Трение
        const fric = Math.max(0, 1 - CONFIG.PLAYER_FRICTION * dt);
        this.vx *= fric;
        this.vy *= fric;

        // Ограничение скорости
        const speed = Math.hypot(this.vx, this.vy);
        if (speed > CONFIG.PLAYER_SPEED) {
            this.vx = (this.vx / speed) * CONFIG.PLAYER_SPEED;
            this.vy = (this.vy / speed) * CONFIG.PLAYER_SPEED;
        }

        this.x += this.vx * dt;
        this.y += this.vy * dt;

        // Границы экрана
        this.x = clamp(this.x, this.radius, width - this.radius);
        this.y = clamp(this.y, this.radius, height - this.radius);

        // Наклон при движении вбок (визуально)
        this.tilt += ((this.vx / CONFIG.PLAYER_SPEED) * 0.4 - this.tilt) * Math.min(1, dt * 10);

        // Стрельба
        if (input.fire && this.fireCooldown <= 0) {
            this.fire();
            const cd = this.rapidFireTimer > 0
                ? CONFIG.RAPID_FIRE_COOLDOWN
                : CONFIG.PLAYER_FIRE_COOLDOWN;
            this.fireCooldown = cd;
        }
    }

    fire() {
        const bx = this.x;
        const by = this.y - this.radius - 4;
        const speed = CONFIG.BULLET_SPEED;
        const w = this.weapon;

        if (w === WEAPONS.SINGLE) {
            this.bullets.push(new Bullet(bx, by, 0, -speed, { color: COLORS.playerBullet }));
            audio.shoot();
        } else if (w === WEAPONS.DOUBLE) {
            this.bullets.push(new Bullet(bx - 8, by, 0, -speed, { color: COLORS.playerBullet }));
            this.bullets.push(new Bullet(bx + 8, by, 0, -speed, { color: COLORS.playerBullet }));
            audio.shoot();
        } else if (w === WEAPONS.SPREAD) {
            for (let i = -1; i <= 1; i++) {
                const a = -Math.PI / 2 + i * 0.25;
                this.bullets.push(new Bullet(bx, by, Math.cos(a) * speed, Math.sin(a) * speed, { color: COLORS.playerBullet }));
            }
            audio.shoot();
        } else if (w === WEAPONS.LASER) {
            this.bullets.push(new Bullet(bx, by, 0, -speed * 1.3, {
                color: COLORS.laser, isLaser: true, damage: 2, radius: 6,
            }));
            audio.laser();
        }
    }

    cycleWeapon() {
        this.weaponLevel = (this.weaponLevel + 1) % WEAPON_ORDER.length;
        audio.powerup();
    }

    upgradeWeapon() {
        if (this.weaponLevel < WEAPON_ORDER.length - 1) {
            this.weaponLevel++;
        }
    }

    takeHit(damage = 20) {
        if (!this.alive || this.isInvulnerable) return false;

        if (this.shield) {
            this.shield = false;
            this.invulnTimer = 0.8;
            audio.hit();
            return false; // щит поглотил
        }

        this.hp -= damage;
        audio.hit();
        if (this.hp <= 0) {
            this.hp = 0;
            this.lives--;
            if (this.lives <= 0) {
                this.dead = true;
                this.alive = false;
            } else {
                this.alive = false;
                this.respawnTimer = CONFIG.PLAYER_RESPAWN_DELAY;
            }
            return true; // был убит/получен смертельный удар
        }
        return true;
    }

    respawn() {
        this.alive = true;
        this.hp = this.maxHp;
        this.invulnTimer = CONFIG.PLAYER_INVULN_TIME;
        this.vx = 0;
        this.vy = 0;
    }

    /** Применить бонус */
    applyPowerup(type) {
        switch (type) {
            case 'weapon':
                this.upgradeWeapon();
                break;
            case 'shield':
                this.shield = true;
                break;
            case 'life':
                this.lives++;
                break;
            case 'rapid':
                this.rapidFireTimer = CONFIG.RAPID_FIRE_DURATION;
                break;
            // 'bomb' обрабатывается в game.js
        }
    }

    render(ctx) {
        if (!this.alive) return;

        // Мерцание при неуязвимости
        if (this.isInvulnerable && Math.floor(this.invulnTimer * 12) % 2 === 0) {
            return;
        }

        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.rotate(this.tilt);

        // Trail двигателя (не частицами, а свечением сзади)
        withGlow(ctx, COLORS.playerTrail, 20, () => {
            const grad = ctx.createLinearGradient(0, this.radius * 0.4, 0, this.radius * 2.2);
            grad.addColorStop(0, COLORS.playerTrail);
            grad.addColorStop(1, 'transparent');
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.moveTo(-6, this.radius * 0.4);
            ctx.lineTo(6, this.radius * 0.4);
            ctx.lineTo(3, this.radius * 2.2);
            ctx.lineTo(-3, this.radius * 2.2);
            ctx.closePath();
            ctx.fill();
        });

        // Корпус корабля (треугольник)
        withGlow(ctx, COLORS.player, 18, () => {
            ctx.strokeStyle = COLORS.player;
            ctx.lineWidth = 2.5;
            ctx.fillStyle = 'rgba(0, 60, 80, 0.6)';
            ctx.beginPath();
            ctx.moveTo(0, -this.radius);            // нос
            ctx.lineTo(this.radius * 0.85, this.radius * 0.7); // правое крыло
            ctx.lineTo(0, this.radius * 0.35);      // центр-низ
            ctx.lineTo(-this.radius * 0.85, this.radius * 0.7); // левое крыло
            ctx.closePath();
            ctx.fill();
            ctx.stroke();

            // Кабина
            ctx.fillStyle = '#fff';
            ctx.beginPath();
            ctx.arc(0, -this.radius * 0.1, this.radius * 0.25, 0, TAU);
            ctx.fill();
        });

        // Щит
        if (this.shield) {
            withGlow(ctx, COLORS.shield, 16, () => {
                ctx.strokeStyle = COLORS.shield;
                ctx.lineWidth = 2;
                ctx.globalAlpha = 0.6 + Math.sin(performance.now() / 100) * 0.2;
                ctx.beginPath();
                ctx.arc(0, 0, this.radius * 1.7, 0, TAU);
                ctx.stroke();
                ctx.globalAlpha = 1;
            });
        }

        ctx.restore();
    }
}
