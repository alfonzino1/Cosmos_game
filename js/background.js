// background.js — Анимированный звёздный фон с параллаксом (3 слоя)
// ==================================================================

import { rand, COLORS } from './utils.js';

class Star {
    constructor(width, height, layer) {
        this.layer = layer; // 0 = far, 1 = mid, 2 = near
        this.reset(width, height, true);
    }

    reset(width, height, initial = false) {
        this.x = rand(0, width);
        this.y = initial ? rand(0, height) : -5;
        // Дальние звёзды медленнее и меньше
        const layerSpeed = [18, 45, 90][this.layer];
        const layerSize  = [0.8, 1.6, 2.6][this.layer];
        this.speed = layerSpeed;
        this.size = layerSize * rand(0.7, 1.3);
        this.twinkle = rand(0, Math.PI * 2);
        this.twinkleSpeed = rand(1, 3);
    }

    update(dt, width, height) {
        this.y += this.speed * dt;
        this.twinkle += this.twinkleSpeed * dt;
        if (this.y > height + 5) {
            this.reset(width, height);
        }
    }

    render(ctx) {
        const alpha = 0.4 + Math.sin(this.twinkle) * 0.3;
        ctx.globalAlpha = alpha;
        ctx.fillStyle = [COLORS.starFar, COLORS.starMid, COLORS.starNear][this.layer];
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
        ctx.fill();
    }
}

export class Background {
    constructor() {
        this.stars = [];
        this.width = 0;
        this.height = 0;
        // Туманности — мягкие цветные пятна
        this.nebulae = [];
    }

    init(width, height) {
        this.width = width;
        this.height = height;
        this.stars = [];
        const counts = [120, 70, 35]; // far / mid / near
        for (let layer = 0; layer < 3; layer++) {
            for (let i = 0; i < counts[layer]; i++) {
                this.stars.push(new Star(width, height, layer));
            }
        }
        this.generateNebulae(width, height);
    }

    generateNebulae(width, height) {
        this.nebulae = [];
        const colors = ['#104', '#012', '#014', '#101'];
        for (let i = 0; i < 4; i++) {
            this.nebulae.push({
                x: rand(0, width),
                y: rand(0, height),
                r: rand(150, 350),
                color: colors[i],
                drift: rand(2, 6),
            });
        }
    }

    update(dt, width, height) {
        if (width !== this.width || height !== this.height) {
            this.init(width, height);
        }
        for (const s of this.stars) s.update(dt, width, height);
        for (const n of this.nebulae) {
            n.y += n.drift * dt;
            if (n.y - n.r > height) {
                n.y = -n.r;
                n.x = rand(0, width);
            }
        }
    }

    render(ctx) {
        // Тёмный градиентный фон
        const grad = ctx.createRadialGradient(
            this.width / 2, this.height / 2, 0,
            this.width / 2, this.height / 2, Math.max(this.width, this.height) / 1.2
        );
        grad.addColorStop(0, '#05051a');
        grad.addColorStop(1, '#020208');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, this.width, this.height);

        // Туманности (мягкие пятна)
        ctx.globalCompositeOperation = 'screen';
        for (const n of this.nebulae) {
            const ng = ctx.createRadialGradient(n.x, n.y, 0, n.x, n.y, n.r);
            ng.addColorStop(0, n.color);
            ng.addColorStop(1, 'transparent');
            ctx.fillStyle = ng;
            ctx.beginPath();
            ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.globalCompositeOperation = 'source-over';

        // Звёзды
        for (const s of this.stars) s.render(ctx);
        ctx.globalAlpha = 1;
    }
}
