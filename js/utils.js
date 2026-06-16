// utils.js — Векторная математика, утилиты, константы
// =====================================================

/** Простой 2D вектор с базовыми операциями */
export class Vec2 {
    constructor(x = 0, y = 0) {
        this.x = x;
        this.y = y;
    }

    set(x, y) { this.x = x; this.y = y; return this; }
    copy(v) { this.x = v.x; this.y = v.y; return this; }
    clone() { return new Vec2(this.x, this.y); }

    add(v) { this.x += v.x; this.y += v.y; return this; }
    sub(v) { this.x -= v.x; this.y -= v.y; return this; }
    scale(s) { this.x *= s; this.y *= s; return this; }

    get length() { return Math.hypot(this.x, this.y); }
    get lengthSq() { return this.x * this.x + this.y * this.y; }

    normalize() {
        const len = this.length;
        if (len > 0) { this.x /= len; this.y /= len; }
        return this;
    }

    /** Возвращает угол к другому вектору (в радианах) */
    angleTo(v) { return Math.atan2(v.y - this.y, v.x - this.x); }

    static fromAngle(angle, len = 1) {
        return new Vec2(Math.cos(angle) * len, Math.sin(angle) * len);
    }
}

// ===== Math helpers =====
export const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const rand = (min, max) => Math.random() * (max - min) + min;
export const randInt = (min, max) => Math.floor(rand(min, max + 1));
export const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
export const chance = (p) => Math.random() < p;
export const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
export const distSq = (ax, ay, bx, by) => {
    const dx = ax - bx, dy = ay - by;
    return dx * dx + dy * dy;
};
export const TAU = Math.PI * 2;

// ===== Neon color palette (RGB triples) =====
export const COLORS = {
    player:   '#0ff',
    playerTrail: '#0af',
    playerBullet: '#0ff',
    laser:    '#f0f',
    shield:   '#0ff',

    scout:    '#0f0',
    fighter:  '#ff0',
    tank:     '#f06',
    boss:     '#a0f',
    enemyBullet: '#f80',

    powerWeapon:  '#0ff',
    powerShield:  '#0af',
    powerLife:    '#f06',
    powerBomb:    '#ff0',
    powerRapid:   '#f0f',

    starFar:  '#336',
    starMid:  '#88c',
    starNear: '#fff',

    hpHigh:   '#0f0',
    hpMid:    '#fc0',
    hpLow:    '#f06',
};

// ===== Game constants =====
export const CONFIG = {
    PLAYER_SPEED: 380,        // пикс/сек
    PLAYER_ACCEL: 2400,
    PLAYER_FRICTION: 8,
    PLAYER_MAX_HP: 100,
    PLAYER_START_LIVES: 3,
    PLAYER_INVULN_TIME: 2.0,  // секунды неуязвимости после удара
    PLAYER_RESPAWN_DELAY: 1.2,
    PLAYER_RADIUS: 16,

    BULLET_SPEED: 720,
    BULLET_RADIUS: 4,
    PLAYER_FIRE_COOLDOWN: 0.18,   // базовый кулдаун стрельбы
    RAPID_FIRE_COOLDOWN: 0.07,
    RAPID_FIRE_DURATION: 8,

    ENEMY_BULLET_SPEED: 280,
    ENEMY_BULLET_RADIUS: 5,

    POWERUP_DROP_CHANCE: 0.18,    // шанс выпадения бонуса из врага
    POWERUP_SPEED: 110,
    POWERUP_RADIUS: 14,
    POWERUP_LIFETIME: 12,         // сек до исчезновения

    WAVE_TRANSITION_TIME: 3.0,
    BOSS_EVERY_WAVES: 5,
};

// Удобный хелпер для рисования с glow
export function withGlow(ctx, color, blur, fn) {
    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur = blur;
    fn();
    ctx.restore();
}
