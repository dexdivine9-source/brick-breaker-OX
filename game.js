const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const scoreElement = document.getElementById('score');
const scoreContainer = document.getElementById('scoreContainer');
const welcomeScreen = document.getElementById('welcomeScreen');
const difficultyScreen = document.getElementById('difficultyScreen');
const startScreen = document.getElementById('startScreen');
const gameOverScreen = document.getElementById('gameOverScreen');
const gameWonScreen = document.getElementById('gameWonScreen');
const leaderboardScreen = document.getElementById('leaderboardScreen');
const finalScoreLost = document.getElementById('finalScoreLost');
const finalScoreWon = document.getElementById('finalScoreWon');
const difficultyLabel = document.getElementById('difficultyLabel');
const soundToggle = document.getElementById('soundToggle');

let gameState = 'welcome';
let score = 0;
let animationId = null;
let currentDifficulty = 'medium';
let isPaused = false;
let previousGameState = '';
let currentLeaderboardTab = 'local'; // 'local' or 'global'

// NEW: Lives and Level System
let lives = 3;
let currentLevel = 1;
let maxLevel = 5; // 5 levels per difficulty
let combo = 0;
let maxCombo = 0;
let consecutiveHits = 0;

// Sound Toggle
soundToggle.addEventListener('click', () => {
    audioManager.init();
    const isMuted = audioManager.toggleMute();
    soundToggle.textContent = isMuted ? '🔇' : '🔊';
    soundToggle.style.opacity = isMuted ? '0.5' : '1';
});

// Interactive Elements Audio Init
document.addEventListener('click', () => {
    audioManager.init();
}, { once: true });

// Responsive canvas sizing
function resizeCanvas() {
    const container = document.querySelector('.game-area');
    const containerWidth = container.offsetWidth;
    const scale = Math.min(containerWidth / 600, 1);
    canvas.style.width = (600 * scale) + 'px';
    canvas.style.height = (600 * scale) + 'px';
}

window.addEventListener('resize', resizeCanvas);
resizeCanvas();

// ENHANCED: Difficulty configurations now include level progression
const difficulties = {
    easy: {
        ballSpeed: 3,
        rows: [3, 3, 4, 4, 5], // Progressive rows per level
        cols: [6, 7, 7, 8, 8],
        label: 'Easy',
        lives: 5
    },
    medium: {
        ballSpeed: 4,
        rows: [4, 5, 5, 6, 6],
        cols: [7, 8, 8, 9, 10],
        label: 'Medium',
        lives: 3
    },
    hard: {
        ballSpeed: 5.5,
        rows: [5, 6, 6, 7, 8],
        cols: [8, 9, 10, 10, 12],
        label: 'Hard',
        lives: 2
    }
};

const game = {
    paddle: { x: 250, y: 550, width: 100, height: 10, speed: 8, originalWidth: 100 },
    ball: {
        x: 300,
        y: 300,
        radius: 8,
        dx: 4,
        dy: -4,
        originalSpeed: 4,
        maxSpeed: 10 // NEW: Speed cap to prevent insane velocities
    },
    bricks: [],
    powerUps: [],
    keys: {},
    touchLeft: false,
    touchRight: false,
    touchActive: false,
    touchStartX: 0,
    touchCurrentX: 0,
    activeEffects: {
        widePaddle: false,
        slowBall: false,
        widePaddleTimer: 0,
        slowBallTimer: 0
    }
};

class PowerUp {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.width = 30;
        this.height = 30;
        this.speed = 3;

        const types = ['wide', 'slow', 'bonus', 'life']; // NEW: Added 'life' powerup
        this.type = types[Math.floor(Math.random() * types.length)];

        switch (this.type) {
            case 'wide': this.text = '↔️'; this.color = '#10b981'; break;
            case 'slow': this.text = '🐌'; this.color = '#3b82f6'; break;
            case 'bonus': this.text = '💎'; this.color = '#fbbf24'; break;
            case 'life': this.text = '❤️'; this.color = '#ef4444'; break;
        }
    }

    update() {
        this.y += this.speed;
    }

    draw(ctx) {
        ctx.font = '24px Arial';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(this.text, this.x + 15, this.y + 15);
    }
}

const visualFX = typeof VisualFX !== 'undefined' ? new VisualFX(canvas, ctx) : null;

// ENHANCED: Initialize bricks based on difficulty AND current level
function initBricks() {
    const bricks = [];
    const diff = difficulties[currentDifficulty];
    const levelIndex = currentLevel - 1;
    const rows = diff.rows[levelIndex];
    const cols = diff.cols[levelIndex];
    const brickWidth = (600 - (cols + 1) * 10) / cols;
    const brickHeight = 20;
    const padding = 10;
    const offsetX = padding;
    const offsetY = 50;

    for (let row = 0; row < rows; row++) {
        for (let col = 0; col < cols; col++) {
            let type = 'normal';
            let hp = 1;
            let color = `hsl(${row * 40 + currentLevel * 20}, 70%, 60%)`; // Color varies by level
            let text = '';
            let points = 10; // NEW: Score variance

            // Randomly assign special types (more special bricks in later levels)
            const specialChance = 0.15 + (currentLevel * 0.05); // Increases with level
            const rand = Math.random();

            if (rand < 0.05) {
                type = 'explosive';
                hp = 1;
                color = '#ef4444';
                text = '🧨';
                points = 15; // NEW: Explosive bricks worth more
            } else if (rand < specialChance) {
                type = 'hard';
                hp = 2; // Requires 2 hits
                color = '#9ca3af';
                text = '🛡️';
                points = 20; // NEW: Hard bricks worth more
            }

            bricks.push({
                x: offsetX + col * (brickWidth + padding),
                y: offsetY + row * (brickHeight + padding),
                width: brickWidth,
                height: brickHeight,
                visible: true,
                color: color,
                type: type,
                hp: hp,
                maxHp: hp,
                text: text,
                points: points // NEW: Each brick has its own point value
            });
        }
    }
    game.bricks = bricks;
}

// Keyboard controls
window.addEventListener('keydown', (e) => {
    game.keys[e.key] = true;
});

window.addEventListener('keyup', (e) => {
    game.keys[e.key] = false;
});

// Touch drag/swipe controls for mobile on canvas
canvas.addEventListener('touchstart', (e) => {
    if (gameState !== 'playing') return;
    e.preventDefault();
    const touch = e.touches[0];
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    game.touchStartX = (touch.clientX - rect.left) * scaleX;
    game.touchCurrentX = game.touchStartX;
    game.touchActive = true;
});

canvas.addEventListener('touchmove', (e) => {
    if (gameState !== 'playing' || !game.touchActive) return;
    e.preventDefault();
    const touch = e.touches[0];
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    game.touchCurrentX = (touch.clientX - rect.left) * scaleX;
});

canvas.addEventListener('touchend', (e) => {
    e.preventDefault();
    game.touchActive = false;
    game.touchStartX = 0;
    game.touchCurrentX = 0;
});

canvas.addEventListener('touchcancel', (e) => {
    e.preventDefault();
    game.touchActive = false;
    game.touchStartX = 0;
    game.touchCurrentX = 0;
});

// Screen Management with Transitions
function switchScreen(screenToShow) {
    const screens = [
        welcomeScreen,
        difficultyScreen,
        startScreen,
        gameOverScreen,
        gameWonScreen,
        leaderboardScreen,
        document.getElementById('pauseScreen'),
        document.getElementById('achievementsScreen')
    ];

    screens.forEach(s => {
        if (s === screenToShow) {
            s.classList.remove('hidden');
        } else {
            s.classList.add('hidden');
        }
    });
}

// Pause Management
function togglePause() {
    if (gameState !== 'playing' && gameState !== 'paused') return;

    const pauseBtn = document.getElementById('pauseBtn');
    const pauseScreen = document.getElementById('pauseScreen');

    if (!isPaused) {
        // Pause
        isPaused = true;
        previousGameState = gameState;
        gameState = 'paused';
        cancelAnimationFrame(animationId);

        pauseScreen.classList.remove('hidden');
        scoreContainer.classList.add('hidden');
        pauseBtn.innerHTML = '▶️';

        if (typeof audioManager !== 'undefined') {
            audioManager.stopMusic();
            audioManager.playClick();
        }
    } else {
        // Resume
        isPaused = false;
        gameState = 'playing';

        pauseScreen.classList.add('hidden');
        scoreContainer.classList.remove('hidden');
        pauseBtn.innerHTML = '⏸️';

        if (typeof audioManager !== 'undefined') {
            audioManager.startBackgroundMusic();
            audioManager.playClick();
        }

        gameLoop();
    }
}

function restartGame() {
    togglePause();
    startGame();
}

function quitGame() {
    isPaused = false;
    document.getElementById('pauseBtn').classList.add('hidden');
    showWelcomeScreen();
}

function cycleMusic() {
    const musicBtn = document.getElementById('musicBtn');
    if (typeof audioManager !== 'undefined') {
        const musicName = audioManager.cycleMelody();
        musicBtn.textContent = musicName;
        audioManager.playClick();
    }
}

// Keyboard Controls Update - Added Spacebar for pause
window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' || e.key.toLowerCase() === 'p' || e.key === ' ') {
        e.preventDefault();
        togglePause();
    }
    game.keys[e.key] = true;
});

function showWelcomeScreen() {
    switchScreen(welcomeScreen);
    scoreContainer.classList.add('hidden');
    gameState = 'welcome';
    if (typeof audioManager !== 'undefined') audioManager.playClick();
}

function showDifficultyScreen() {
    switchScreen(difficultyScreen);
    scoreContainer.classList.add('hidden');
    gameState = 'difficulty';
    if (typeof audioManager !== 'undefined') audioManager.playClick();
}

function selectDifficulty(difficulty) {
    currentDifficulty = difficulty;
    difficultyLabel.textContent = difficulties[difficulty].label;
    showStartScreen();
    if (typeof audioManager !== 'undefined') audioManager.playClick();
}

function showStartScreen() {
    switchScreen(startScreen);
    scoreContainer.classList.add('hidden');
    gameState = 'start';
}

function hideAllScreens() {
    const screens = [
        welcomeScreen,
        difficultyScreen,
        startScreen,
        gameOverScreen,
        gameWonScreen,
        leaderboardScreen,
        document.getElementById('achievementsScreen')
    ];
    screens.forEach(s => s && s.classList.add('hidden'));
}

// NEW: Level completion and progression
function completeLevel() {
    if (currentLevel < maxLevel) {
        // Move to next level
        currentLevel++;
        showLevelTransition();
    } else {
        // Beat all levels - GAME WON!
        gameState = 'won';
        finalScoreWon.textContent = score;
        gameWonScreen.classList.remove('hidden');
        scoreContainer.classList.add('hidden');

        if (typeof audioManager !== 'undefined') {
            audioManager.playWin();
            audioManager.stopMusic();
        }

        if (typeof achievementManager !== 'undefined') {
            achievementManager.unlock('first_win');
            if (score >= 1000) achievementManager.unlock('score_1000');
            if (maxCombo >= 5) achievementManager.unlock('combo_master');
        }
    }
}

// NEW: Level transition screen
function showLevelTransition() {
    cancelAnimationFrame(animationId);

    // Create transition overlay
    ctx.fillStyle = 'rgba(0, 0, 0, 0.8)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 48px Arial';
    ctx.textAlign = 'center';
    ctx.fillText(`Level ${currentLevel}!`, canvas.width / 2, canvas.height / 2 - 40);

    ctx.fillStyle = '#d1d5db';
    ctx.font = '24px Arial';
    ctx.fillText(`Get Ready...`, canvas.width / 2, canvas.height / 2 + 20);

    if (typeof audioManager !== 'undefined') audioManager.playWin();

    // Wait 2 seconds then start next level
    setTimeout(() => {
        initLevel();
        gameLoop();
    }, 2000);
}

// NEW: Initialize a new level (resets ball/paddle but keeps score/lives)
function initLevel() {
    const diff = difficulties[currentDifficulty];

    // Reset ball and paddle positions
    game.paddle.x = 250;
    game.ball.x = 300;
    game.ball.y = 300;
    game.ball.dx = diff.ballSpeed;
    game.ball.dy = -diff.ballSpeed;

    // Reset bricks for new level
    initBricks();
    game.powerUps = [];

    // Reset effects
    game.activeEffects = {
        widePaddle: false,
        slowBall: false,
        widePaddleTimer: 0,
        slowBallTimer: 0
    };
    game.paddle.width = game.paddle.originalWidth;

    // Reset combo
    consecutiveHits = 0;
}

// NEW: Lose a life
function loseLife() {
    lives--;

    if (typeof audioManager !== 'undefined') audioManager.playLose();

    if (lives <= 0) {
        // Game Over
        gameState = 'lost';
        finalScoreLost.textContent = score;
        gameOverScreen.classList.remove('hidden');
        scoreContainer.classList.add('hidden');

        if (typeof audioManager !== 'undefined') {
            audioManager.stopMusic();
        }
    } else {
        // Reset ball position for next life
        game.ball.x = 300;
        game.ball.y = 300;
        const diff = difficulties[currentDifficulty];
        game.ball.dx = diff.ballSpeed;
        game.ball.dy = -diff.ballSpeed;

        // Brief pause to show life lost
        cancelAnimationFrame(animationId);

        ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        ctx.fillStyle = '#ef4444';
        ctx.font = 'bold 36px Arial';
        ctx.textAlign = 'center';
        ctx.fillText(`Lives: ${lives}`, canvas.width / 2, canvas.height / 2);

        setTimeout(() => {
            gameLoop();
        }, 1500);
    }
}

// ENHANCED: Game loop with fixes and new features
function gameLoop() {
    if (gameState !== 'playing') return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (visualFX) visualFX.update();

    // Move paddle (keyboard or touch drag)
    if (game.keys['ArrowLeft'] && game.paddle.x > 0) {
        game.paddle.x -= game.paddle.speed;
    }

    if (game.keys['ArrowRight'] && game.paddle.x < canvas.width - game.paddle.width) {
        game.paddle.x += game.paddle.speed;
    }

    // Touch drag control
    if (game.touchActive) {
        const targetX = game.touchCurrentX - game.paddle.width / 2;
        if (targetX >= 0 && targetX <= canvas.width - game.paddle.width) {
            game.paddle.x = targetX;
        } else if (targetX < 0) {
            game.paddle.x = 0;
        } else {
            game.paddle.x = canvas.width - game.paddle.width;
        }
    }

    // Move ball
    game.ball.x += game.ball.dx;
    game.ball.y += game.ball.dy;

    // Add trail
    if (visualFX) visualFX.addTrail(game.ball.x, game.ball.y);

    // Ball collision with walls
    if (game.ball.x + game.ball.radius > canvas.width || game.ball.x - game.ball.radius < 0) {
        game.ball.dx *= -1;
        consecutiveHits = 0; // Reset combo on wall hit
        if (typeof audioManager !== 'undefined') audioManager.playWallHit();
        if (visualFX) visualFX.triggerShake(5, 5);
    }

    if (game.ball.y - game.ball.radius < 0) {
        game.ball.dy *= -1;
        consecutiveHits = 0; // Reset combo on ceiling hit
        if (typeof audioManager !== 'undefined') audioManager.playWallHit();
    }

    // Ball collision with paddle
    if (
        game.ball.y + game.ball.radius > game.paddle.y &&
        game.ball.x > game.paddle.x &&
        game.ball.x < game.paddle.x + game.paddle.width &&
        game.ball.dy > 0
    ) {
        game.ball.dy *= -1;
        const hitPos = (game.ball.x - game.paddle.x) / game.paddle.width;
        game.ball.dx = (hitPos - 0.5) * 8;

        // FIXED: Ball speed cap to prevent insane velocities
        const currentSpeed = Math.sqrt(game.ball.dx ** 2 + game.ball.dy ** 2);
        if (currentSpeed > game.ball.maxSpeed) {
            game.ball.dx = (game.ball.dx / currentSpeed) * game.ball.maxSpeed;
            game.ball.dy = (game.ball.dy / currentSpeed) * game.ball.maxSpeed;
        }

        consecutiveHits = 0; // Reset combo on paddle hit

        if (typeof audioManager !== 'undefined') audioManager.playPaddleHit();
        if (visualFX) visualFX.triggerShake(5, 5);
    }

    // Ball falls below paddle - lose life
    if (game.ball.y - game.ball.radius > canvas.height) {
        loseLife();
        return;
    }

    // Ball collision with bricks
    let levelScore = 0;
    let bricksHitThisFrame = [];

    game.bricks.forEach((brick, index) => {
        if (!brick.visible) return;

        if (
            game.ball.x > brick.x &&
            game.ball.x < brick.x + brick.width &&
            game.ball.y > brick.y &&
            game.ball.y < brick.y + brick.height
        ) {
            game.ball.dy *= -1;
            brick.hp--;

            if (brick.type === 'hard' && brick.hp === 1) {
                brick.color = '#d1d5db';
                if (typeof audioManager !== 'undefined') audioManager.playWallHit();
            }

            if (brick.hp <= 0) {
                brick.visible = false;
                bricksHitThisFrame.push(index);

                // NEW: Variable scoring
                levelScore += brick.points;
                consecutiveHits++;

                // NEW: Combo system
                if (consecutiveHits >= 3) {
                    combo = consecutiveHits;
                    if (combo > maxCombo) maxCombo = combo;
                    levelScore += combo * 2; // Bonus points for combos
                    showScorePopup(brick.x, brick.y, `${brick.points} + ${combo}x COMBO!`);
                } else {
                    showScorePopup(brick.x, brick.y, brick.points);
                }

                if (typeof audioManager !== 'undefined') audioManager.playBrickHit();
                if (visualFX) {
                    visualFX.explode(brick.x + brick.width / 2, brick.y + brick.height / 2, brick.color);
                    visualFX.triggerShake(3, 3);
                }

                // Explosive Logic
                if (brick.type === 'explosive') {
                    explodeNeighbors(index);
                    if (visualFX) visualFX.triggerShake(10, 10);
                }

                // Spawn PowerUp (20% chance, increased from 15%)
                if (Math.random() < 0.20) {
                    game.powerUps.push(new PowerUp(brick.x, brick.y));
                }
            }
        }
    });

    if (levelScore > 0) {
        score += levelScore;
        scoreElement.textContent = score;
    }

    // Update & Draw PowerUps with timer management
    game.powerUps.forEach((p, index) => {
        p.update();
        p.draw(ctx);

        if (
            p.y + p.height >= game.paddle.y &&
            p.y <= game.paddle.y + game.paddle.height &&
            p.x + p.width >= game.paddle.x &&
            p.x <= game.paddle.x + game.paddle.width
        ) {
            activatePowerUp(p.type);
            game.powerUps.splice(index, 1);
            if (typeof audioManager !== 'undefined') audioManager.playWin();
            if (visualFX) showScorePopup(game.paddle.x, game.paddle.y - 20, p.text);
        }

        if (p.y > canvas.height) {
            game.powerUps.splice(index, 1);
        }
    });

    // NEW: Update power-up timers
    updatePowerUpTimers();

    // Check win condition for current level
    if (game.bricks.every(brick => !brick.visible)) {
        completeLevel();
        return;
    }

    // Draw bricks
    game.bricks.forEach(brick => {
        if (brick.visible) {
            ctx.fillStyle = brick.color;
            ctx.fillRect(brick.x, brick.y, brick.width, brick.height);
            ctx.strokeStyle = '#fff';
            ctx.strokeRect(brick.x, brick.y, brick.width, brick.height);

            if (brick.text) {
                ctx.fillStyle = '#fff';
                ctx.font = '12px Arial';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText(brick.text, brick.x + brick.width / 2, brick.y + brick.height / 2);
            }
        }
    });

    // Draw paddle
    ctx.fillStyle = '#3b82f6';
    ctx.fillRect(game.paddle.x, game.paddle.y, game.paddle.width, game.paddle.height);

    // Draw ball
    ctx.save();
    ctx.shadowBlur = 10;
    ctx.shadowColor = '#ef4444';
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(game.ball.x, game.ball.y, game.ball.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    if (visualFX) visualFX.draw();

    // NEW: Draw HUD (Lives, Level, Combo)
    drawHUD();

    // NEW: Draw power-up timers
    drawPowerUpTimers();

    animationId = requestAnimationFrame(gameLoop);
}

// NEW: Draw HUD
function drawHUD() {
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 18px Arial';
    ctx.textAlign = 'left';

    // Lives
    ctx.fillText(`Lives: ${'❤️'.repeat(lives)}`, 10, 25);

    // Level
    ctx.fillText(`Level: ${currentLevel}/${maxLevel}`, 10, 45);

    // Combo (only show if active)
    if (combo >= 3) {
        ctx.fillStyle = '#fbbf24';
        ctx.font = 'bold 20px Arial';
        ctx.textAlign = 'right';
        ctx.fillText(`${combo}x COMBO!`, canvas.width - 10, 25);
    }
}

// NEW: Update power-up timers
function updatePowerUpTimers() {
    if (game.activeEffects.widePaddleTimer > 0) {
        game.activeEffects.widePaddleTimer--;
        if (game.activeEffects.widePaddleTimer <= 0) {
            game.paddle.width = game.paddle.originalWidth;
            game.activeEffects.widePaddle = false;
        }
    }

    if (game.activeEffects.slowBallTimer > 0) {
        game.activeEffects.slowBallTimer--;
        if (game.activeEffects.slowBallTimer <= 0) {
            // FIXED: Proper speed restoration
            const currentSpeed = Math.sqrt(game.ball.dx ** 2 + game.ball.dy ** 2);
            if (currentSpeed > 0) {
                const targetSpeed = difficulties[currentDifficulty].ballSpeed;
                game.ball.dx = (game.ball.dx / currentSpeed) * targetSpeed;
                game.ball.dy = (game.ball.dy / currentSpeed) * targetSpeed;
            }
            game.activeEffects.slowBall = false;
        }
    }
}

// NEW: Draw visual power-up timers
function drawPowerUpTimers() {
    let timerY = canvas.height - 30;

    if (game.activeEffects.widePaddle) {
        const progress = game.activeEffects.widePaddleTimer / 600; // 600 frames = 10 seconds at 60fps
        drawTimerBar(10, timerY, 100, 15, progress, '#10b981', '↔️');
        timerY -= 20;
    }

    if (game.activeEffects.slowBall) {
        const progress = game.activeEffects.slowBallTimer / 300; // 300 frames = 5 seconds
        drawTimerBar(10, timerY, 100, 15, progress, '#3b82f6', '🐌');
    }
}

function drawTimerBar(x, y, width, height, progress, color, icon) {
    // Background
    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    ctx.fillRect(x, y, width, height);

    // Progress bar
    ctx.fillStyle = color;
    ctx.fillRect(x, y, width * progress, height);

    // Border
    ctx.strokeStyle = '#fff';
    ctx.strokeRect(x, y, width, height);

    // Icon
    ctx.font = '14px Arial';
    ctx.fillText(icon, x + width + 5, y + height - 2);
}

function startGame() {
    hideAllScreens();
    scoreContainer.classList.remove('hidden');
    document.getElementById('pauseBtn').classList.remove('hidden');
    document.getElementById('pauseBtn').innerHTML = '⏸️';

    if (typeof audioManager !== 'undefined') {
        audioManager.init();
        audioManager.startBackgroundMusic();
        audioManager.playClick();
    }

    // Reset ALL game state
    const diff = difficulties[currentDifficulty];
    lives = diff.lives;
    currentLevel = 1;
    score = 0;
    combo = 0;
    maxCombo = 0;
    consecutiveHits = 0;

    scoreElement.textContent = score;

    game.paddle.x = 250;
    game.ball.x = 300;
    game.ball.y = 300;
    game.ball.dx = diff.ballSpeed;
    game.ball.dy = -diff.ballSpeed;

    initBricks();
    game.powerUps = [];
    game.activeEffects = {
        widePaddle: false,
        slowBall: false,
        widePaddleTimer: 0,
        slowBallTimer: 0
    };
    game.paddle.width = game.paddle.originalWidth;

    gameState = 'playing';
    gameLoop();
}

// Leaderboard functions
function getLeaderboard() {
    const data = localStorage.getItem('brickBreakerLeaderboard');
    return data ? JSON.parse(data) : [];
}

function saveLeaderboard(leaderboard) {
    localStorage.setItem('brickBreakerLeaderboard', JSON.stringify(leaderboard));
}

function saveScore(status) {
    const nameInput = status === 'won' ?
        document.getElementById('playerNameWon') :
        document.getElementById('playerNameLost');

    const playerName = nameInput.value.trim() || 'Anonymous';

    const leaderboard = getLeaderboard();
    leaderboard.push({
        name: playerName,
        score: score,
        difficulty: currentDifficulty,
        level: currentLevel,
        maxCombo: maxCombo,
        date: new Date().toLocaleDateString()
    });

    // Submit to Global Leaderboard
    if (typeof globalLeaderboard !== 'undefined') {
        globalLeaderboard.submitScore({
            name: playerName,
            score: score,
            difficulty: currentDifficulty,
            level: currentLevel,
            maxCombo: maxCombo
        });
    }

    showLeaderboard();
}

// NEW: Switch Leaderboard Tab
function switchLeaderboardTab(tab) {
    currentLeaderboardTab = tab;

    // Update UI buttons
    document.getElementById('localTabBtn').classList.toggle('active', tab === 'local');
    document.getElementById('globalTabBtn').classList.toggle('active', tab === 'global');

    // Refresh list
    showLeaderboard();
}

async function showLeaderboard() {
    hideAllScreens();
    leaderboardScreen.classList.remove('hidden');
    scoreContainer.classList.add('hidden');

    const leaderboardList = document.getElementById('leaderboardList');
    const loadingSpinner = document.getElementById('loadingSpinner');
    const title = document.getElementById('leaderboardTitle');

    // Clear current list
    leaderboardList.innerHTML = '';

    if (currentLeaderboardTab === 'local') {
        title.textContent = 'Top Local Players';
        loadingSpinner.classList.add('hidden');

        const leaderboard = getLeaderboard();
        displayLeaderboardList(leaderboard);

    } else {
        // GLOBAL LEADERBOARD
        title.textContent = 'Top Global Players';

        if (typeof globalLeaderboard === 'undefined' || !globalLeaderboard.isOnline) {
            leaderboardList.innerHTML = '<div class="leaderboard-entry">Offline Mode (Connect to Internet)</div>';
            return;
        }

        loadingSpinner.classList.remove('hidden');

        try {
            const globalScores = await globalLeaderboard.getTopScores(10); // Get top 10
            loadingSpinner.classList.add('hidden');
            displayLeaderboardList(globalScores);
        } catch (error) {
            loadingSpinner.classList.add('hidden');
            leaderboardList.innerHTML = '<div class="leaderboard-entry">Failed to load scores.</div>';
        }
    }
}

function displayLeaderboardList(scores) {
    const leaderboardList = document.getElementById('leaderboardList');

    if (!scores || scores.length === 0) {
        leaderboardList.innerHTML = '<div class="leaderboard-entry">No scores yet!</div>';
        return;
    }

    leaderboardList.innerHTML = scores.map((entry, index) => `
        <div class="leaderboard-entry ${index === 0 ? 'top' : ''}">
            <span>${index + 1}. ${entry.name} <span style="font-size:0.8em; opacity:0.7;">(${entry.difficulty} L${entry.level})</span></span>
            <span>${entry.score}</span>
        </div>
    `).join('');
}

function showScorePopup(x, y, points) {
    const popup = document.createElement('div');
    popup.className = 'score-popup';
    popup.textContent = typeof points === 'number' ? `+${points}` : points;
    popup.style.left = `${x}px`;
    popup.style.top = `${y}px`;

    const container = document.querySelector('.game-area');
    container.appendChild(popup);

    setTimeout(() => {
        if (popup.parentElement) popup.parentElement.removeChild(popup);
    }, 800);
}

// FIXED: Explosive brick with batched explosions
function explodeNeighbors(index) {
    const explosionRadius = 70;
    const centerBrick = game.bricks[index];
    const centerX = centerBrick.x + centerBrick.width / 2;
    const centerY = centerBrick.y + centerBrick.height / 2;

    const destroyedBricks = [];

    game.bricks.forEach(brick => {
        if (!brick.visible) return;
        const bCenterX = brick.x + brick.width / 2;
        const bCenterY = brick.y + brick.height / 2;
        const dist = Math.sqrt((centerX - bCenterX) ** 2 + (centerY - bCenterY) ** 2);

        if (dist < explosionRadius) {
            brick.hp = 0;
            brick.visible = false;
            score += brick.points;
            destroyedBricks.push(brick);
        }
    });

    scoreElement.textContent = score;

    // FIXED: Batch all explosions into one visual effect
    if (visualFX && destroyedBricks.length > 0) {
        destroyedBricks.forEach(brick => {
            visualFX.explode(brick.x + brick.width / 2, brick.y + brick.height / 2, brick.color);
        });
    }
}

// FIXED: PowerUp activation with frame-based timers
function activatePowerUp(type) {
    switch (type) {
        case 'wide':
            game.activeEffects.widePaddle = true;
            game.activeEffects.widePaddleTimer = 600; // 10 seconds at 60fps
            game.paddle.width = 200;
            break;

        case 'slow':
            game.activeEffects.slowBall = true;
            game.activeEffects.slowBallTimer = 300; // 5 seconds at 60fps
            game.ball.dx *= 0.5;
            game.ball.dy *= 0.5;
            break;

        case 'bonus':
            score += 50;
            scoreElement.textContent = score;
            showScorePopup(250, 100, 50);
            break;

        case 'life':
            if (lives < 5) { // Cap at 5 lives
                lives++;
                showScorePopup(game.paddle.x, game.paddle.y - 30, '❤️ +1 Life!');
            } else {
                // If maxed out, give bonus points instead
                score += 100;
                scoreElement.textContent = score;
                showScorePopup(game.paddle.x, game.paddle.y - 30, '+100');
            }
            break;
    }
}

// Initialize on load
initBricks();
