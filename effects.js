class Particle {
    constructor(x, y, color) {
        this.x = x;
        this.y = y;
        this.color = color;
        this.size = Math.random() * 4 + 2;
        this.speedX = Math.random() * 8 - 4;
        this.speedY = Math.random() * 8 - 4;
        this.life = 1.0;
        this.decay = Math.random() * 0.03 + 0.02;
    }

    update() {
        this.x += this.speedX;
        this.y += this.speedY;
        this.life -= this.decay;
        this.size *= 0.95; // Shrink over time
    }

    draw(ctx) {
        ctx.save();
        ctx.globalAlpha = this.life;
        ctx.fillStyle = this.color;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }
}

class VisualFX {
    constructor(canvas, ctx) {
        this.canvas = canvas;
        this.ctx = ctx;
        this.particles = [];
        this.trail = [];
        this.shakeTimer = 0;
        this.shakeIntensity = 0;
        this.flashIntensity = 0;
    }

    // Spawn explosion particles
    explode(x, y, color) {
        for (let i = 0; i < 15; i++) {
            this.particles.push(new Particle(x, y, color));
        }
    }

    // Add trail point
    addTrail(x, y) {
        this.trail.push({ x, y, alpha: 0.6 });
        if (this.trail.length > 10) this.trail.shift();
    }

    // Shake screen
    triggerShake(intensity, duration) {
        this.shakeIntensity = intensity;
        this.shakeTimer = duration;
    }

    // Flash screen white
    triggerFlash() {
        this.flashIntensity = 0.4;
    }

    update() {
        // Update particles
        this.particles.forEach(p => p.update());
        this.particles = this.particles.filter(p => p.life > 0);

        // Update trail
        this.trail.forEach(t => t.alpha *= 0.85);
        this.trail = this.trail.filter(t => t.alpha > 0.05);

        // Update Shake
        if (this.shakeTimer > 0) {
            this.shakeTimer--;
            const dx = (Math.random() - 0.5) * this.shakeIntensity;
            const dy = (Math.random() - 0.5) * this.shakeIntensity;
            this.canvas.style.transform = `translate(${dx}px, ${dy}px)`;
        } else {
            this.canvas.style.transform = 'translate(0, 0)';
        }

        // Update Flash
        if (this.flashIntensity > 0) {
            this.flashIntensity -= 0.02; // Fade speed
            if (this.flashIntensity < 0) this.flashIntensity = 0;
        }
    }

    draw() {
        // Draw Trail
        this.trail.forEach(t => {
            this.ctx.save();
            this.ctx.globalAlpha = t.alpha;
            this.ctx.fillStyle = '#ef4444';
            this.ctx.beginPath();
            this.ctx.arc(t.x, t.y, 8, 0, Math.PI * 2); // Match ball radius
            this.ctx.fill();
            this.ctx.restore();
        });

        // Draw Particles
        this.particles.forEach(p => p.draw(this.ctx));

        // Draw Flash Overlay
        if (this.flashIntensity > 0) {
            this.ctx.save();
            this.ctx.fillStyle = `rgba(255, 255, 255, ${this.flashIntensity})`;
            this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
            this.ctx.restore();
        }
    }
}
