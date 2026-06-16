// audio.js — Звуковой движок на Web Audio API (без внешних файлов)
// ===================================================================

export class AudioManager {
    constructor() {
        this.ctx = null;
        this.master = null;
        this.muted = false;
        this.initialized = false;
    }

    /** Инициализация — должна быть вызвана после первого жеста пользователя */
    init() {
        if (this.initialized) return;
        try {
            const AC = window.AudioContext || window.webkitAudioContext;
            this.ctx = new AC();
            this.master = this.ctx.createGain();
            this.master.gain.value = 0.35;
            this.master.connect(this.ctx.destination);
            this.initialized = true;
        } catch (e) {
            console.warn('Web Audio API недоступен:', e);
        }
    }

    resume() {
        if (this.ctx && this.ctx.state === 'suspended') {
            this.ctx.resume();
        }
    }

    toggleMute() {
        this.muted = !this.muted;
        if (this.master) {
            this.master.gain.value = this.muted ? 0 : 0.35;
        }
        return this.muted;
    }

    // ===== Базовый генератор тона =====
    _tone({ freq = 440, freqEnd = null, type = 'square', dur = 0.1, vol = 0.3, attack = 0.005 }) {
        if (!this.initialized || this.muted) return;
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, now);
        if (freqEnd !== null) {
            osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqEnd), now + dur);
        }
        gain.gain.setValueAtTime(0, now);
        gain.gain.linearRampToValueAtTime(vol, now + attack);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
        osc.connect(gain).connect(this.master);
        osc.start(now);
        osc.stop(now + dur + 0.02);
    }

    // ===== Генератор шума (для взрывов) =====
    _noise({ dur = 0.3, vol = 0.3, filterFreq = 1000, filterType = 'lowpass' }) {
        if (!this.initialized || this.muted) return;
        const now = this.ctx.currentTime;
        const bufferSize = Math.floor(this.ctx.sampleRate * dur);
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
        }
        const src = this.ctx.createBufferSource();
        src.buffer = buffer;
        const filter = this.ctx.createBiquadFilter();
        filter.type = filterType;
        filter.frequency.value = filterFreq;
        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(vol, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
        src.connect(filter).connect(gain).connect(this.master);
        src.start(now);
        src.stop(now + dur);
    }

    // ===== Игровые звуки =====
    shoot() {
        this._tone({ freq: 880, freqEnd: 440, type: 'square', dur: 0.08, vol: 0.15 });
    }

    laser() {
        this._tone({ freq: 1200, freqEnd: 200, type: 'sawtooth', dur: 0.15, vol: 0.18 });
    }

    enemyShoot() {
        this._tone({ freq: 220, freqEnd: 110, type: 'square', dur: 0.1, vol: 0.08 });
    }

    explosion(big = false) {
        this._noise({
            dur: big ? 0.6 : 0.3,
            vol: big ? 0.4 : 0.25,
            filterFreq: big ? 600 : 1200,
        });
        // Низкий бум для большого взрыва
        if (big) {
            this._tone({ freq: 80, freqEnd: 30, type: 'sine', dur: 0.5, vol: 0.3 });
        }
    }

    hit() {
        this._tone({ freq: 150, freqEnd: 60, type: 'sawtooth', dur: 0.2, vol: 0.3 });
        this._noise({ dur: 0.15, vol: 0.2, filterFreq: 500 });
    }

    powerup() {
        this._tone({ freq: 440, freqEnd: 880, type: 'sine', dur: 0.15, vol: 0.25 });
        setTimeout(() => this._tone({ freq: 660, freqEnd: 1320, type: 'sine', dur: 0.2, vol: 0.2 }), 80);
    }

    bomb() {
        this.explosion(true);
        setTimeout(() => this._tone({ freq: 60, freqEnd: 20, type: 'sine', dur: 0.8, vol: 0.4 }), 50);
    }

    waveStart() {
        this._tone({ freq: 330, type: 'triangle', dur: 0.15, vol: 0.2 });
        setTimeout(() => this._tone({ freq: 440, type: 'triangle', dur: 0.15, vol: 0.2 }), 120);
        setTimeout(() => this._tone({ freq: 660, type: 'triangle', dur: 0.25, vol: 0.2 }), 240);
    }

    gameOver() {
        this._tone({ freq: 440, freqEnd: 110, type: 'sawtooth', dur: 0.8, vol: 0.3 });
        setTimeout(() => this._tone({ freq: 220, freqEnd: 55, type: 'sawtooth', dur: 1.0, vol: 0.25 }), 200);
    }

    bossWarning() {
        for (let i = 0; i < 3; i++) {
            setTimeout(() => this._tone({ freq: 200, type: 'square', dur: 0.2, vol: 0.3 }), i * 300);
        }
    }
}

// Синглтон
export const audio = new AudioManager();
