const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
console.log("Game script started");
window.gameScriptLoaded = true;

// Game State
let gameRunning = true;
let score = 0;
let lives = 3;
let coins = 0;
let currentLevelIndex = 0;
let currentLevel = null;
let cameraX = 0;
let isTransitioning = false;

// Visual Polish Globals
let gameTime = 0; // 0 to 24000 (day/night cycle)
let screenShake = 0;
let particles = [];
let floatingTexts = [];

// --- Visual Classes ---

class Sprite {
    constructor(frames, delay) {
        this.frames = frames; // Array of 2D arrays (0=transparent, 1=color1, etc.)
        this.delay = delay;
        this.frameIndex = 0;
        this.timer = 0;
    }

    update() {
        this.timer++;
        if (this.timer >= this.delay) {
            this.timer = 0;
            this.frameIndex = (this.frameIndex + 1) % this.frames.length;
        }
    }

    draw(ctx, x, y, size, facingRight, palette) {
        const frame = this.frames[this.frameIndex];
        const h = frame.length;
        const w = frame[0].length;

        ctx.save();
        if (!facingRight) {
            ctx.translate(x + w * size, y);
            ctx.scale(-1, 1);
            x = 0;
            y = 0;
        } else {
            ctx.translate(x, y);
            x = 0;
            y = 0;
        }

        for (let r = 0; r < h; r++) {
            for (let c = 0; c < w; c++) {
                const pixel = frame[r][c];
                if (pixel !== 0 && palette[pixel]) {
                    ctx.fillStyle = palette[pixel];
                    ctx.fillRect(x + c * size, y + r * size, size, size);
                }
            }
        }
        ctx.restore();
    }
}

class Particle {
    constructor(x, y, color, vx, vy, life) {
        this.x = x; this.y = y; this.color = color;
        this.vx = vx; this.vy = vy; this.life = life; this.maxLife = life;
        this.size = Math.random() * 5 + 2;
    }
    update() {
        this.x += this.vx;
        this.y += this.vy;
        this.vy += 0.2; // Gravity
        this.life--;
        this.size *= 0.95;
    }
    draw(ctx) {
        ctx.globalAlpha = this.life / this.maxLife;
        ctx.fillStyle = this.color;
        ctx.fillRect(this.x, this.y, this.size, this.size);
        ctx.globalAlpha = 1.0;
    }
}

class FloatingText {
    constructor(x, y, text, color) {
        this.x = x; this.y = y; this.text = text; this.color = color;
        this.life = 60; this.vy = -2;
    }
    update() {
        this.y += this.vy;
        this.vy *= 0.9;
        this.life--;
    }
    draw(ctx) {
        ctx.globalAlpha = Math.max(0, this.life / 60);
        ctx.fillStyle = this.color;
        ctx.font = 'bold 20px Courier New';
        ctx.strokeStyle = 'black';
        ctx.lineWidth = 3;
        ctx.strokeText(this.text, this.x, this.y);
        ctx.fillText(this.text, this.x, this.y);
        ctx.globalAlpha = 1.0;
    }
}

// --- Pixel Art Data ---
// 1=Primary, 2=Skin, 3=Secondary, 4=Black(Eye), 5=White, 6=Brown(Shoes/Hair), 7=Extra

const PALETTES = {
    raba: { 1: '#FF0000', 2: '#FFCC99', 3: '#0000FF', 4: '#000000', 5: '#FFFFFF', 6: '#8B4513', 7: '#FFD700' }, // Red/Blue/Yellow
    luigi: { 1: '#00AA00', 2: '#FFCC99', 3: '#0000FF', 4: '#000000', 5: '#FFFFFF', 6: '#8B4513', 7: '#FFD700' }, // Green/Blue/Yellow
    toad: { 1: '#FF0000', 2: '#FFCC99', 3: '#0000FF', 4: '#000000', 5: '#FFFFFF', 6: '#8B4513' }, // Red Spots, Skin, Blue Vest, Black, White, Brown Shoes
    yoshi: { 1: '#00CC00', 2: '#FFFFFF', 3: '#FF0000', 4: '#000000', 5: '#FFFFFF', 6: '#FFA500' }, // Green/White/Red Shell
    diddy: { 1: '#FF0000', 2: '#DEB887', 3: '#FF0000', 4: '#000000', 5: '#FFFFFF', 6: '#8B4513' }, // Red Cap/Shirt, Tan Skin, Brown Fur
    dk: { 1: '#8B4513', 2: '#DEB887', 3: '#FF0000', 4: '#000000', 5: '#FFFFFF', 6: '#5C3317', 7: '#FFFF00' }, // Brown, Tan, Red Tie, Black, White, Dark Brown, Yellow
    bowser: {
        1: '#7B3F7B', // Dark purple body
        2: '#FF69B4', // Hot pink - eyes
        3: '#FF1493', // Deep pink - eye pupils
        4: '#000000', // Black - outlines
        5: '#C8A2D0', // Light purple/lavender - hat spots
    }
};

// Super Mario - 16x16 detailed sprite
const HUMAN_IDLE = [
    [0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0],
    [0, 0, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 0, 0],
    [0, 0, 0, 6, 6, 6, 2, 2, 4, 2, 0, 0, 0, 0, 0, 0],
    [0, 0, 6, 2, 6, 2, 2, 2, 4, 2, 2, 2, 0, 0, 0, 0],
    [0, 0, 6, 2, 6, 6, 2, 2, 2, 4, 4, 4, 4, 0, 0, 0],
    [0, 0, 6, 6, 2, 2, 2, 2, 4, 4, 4, 4, 0, 0, 0, 0],
    [0, 0, 0, 0, 2, 2, 2, 2, 2, 2, 2, 0, 0, 0, 0, 0],
    [0, 0, 0, 1, 1, 3, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0],
    [0, 0, 1, 1, 3, 1, 1, 3, 1, 1, 3, 1, 1, 0, 0, 0],
    [0, 1, 1, 1, 3, 3, 3, 3, 3, 3, 3, 1, 1, 1, 0, 0],
    [0, 2, 2, 1, 7, 3, 3, 3, 3, 3, 7, 1, 2, 2, 0, 0],
    [0, 2, 2, 2, 3, 3, 3, 3, 3, 3, 3, 2, 2, 2, 0, 0],
    [0, 2, 2, 3, 3, 3, 3, 3, 3, 3, 3, 3, 2, 2, 0, 0],
    [0, 0, 0, 3, 3, 3, 0, 0, 0, 3, 3, 3, 0, 0, 0, 0],
    [0, 0, 6, 6, 6, 6, 0, 0, 0, 6, 6, 6, 6, 0, 0, 0],
    [0, 6, 6, 6, 6, 6, 0, 0, 0, 6, 6, 6, 6, 6, 0, 0]
];

const HUMAN_RUN = [
    // Frame 1: Left leg forward
    [
        [0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0],
        [0, 0, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 0, 0],
        [0, 0, 0, 6, 6, 6, 2, 2, 4, 2, 0, 0, 0, 0, 0, 0],
        [0, 0, 6, 2, 6, 2, 2, 2, 4, 2, 2, 2, 0, 0, 0, 0],
        [0, 0, 6, 2, 6, 6, 2, 2, 2, 4, 4, 4, 4, 0, 0, 0],
        [0, 0, 6, 6, 2, 2, 2, 2, 4, 4, 4, 4, 0, 0, 0, 0],
        [0, 0, 0, 0, 2, 2, 2, 2, 2, 2, 2, 0, 0, 0, 0, 0],
        [0, 0, 0, 1, 1, 3, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0],
        [0, 0, 1, 1, 3, 1, 1, 3, 1, 1, 3, 1, 1, 2, 2, 0],
        [0, 1, 1, 1, 3, 3, 3, 3, 3, 3, 3, 1, 1, 0, 2, 0],
        [0, 2, 2, 1, 7, 3, 3, 3, 3, 3, 7, 1, 0, 0, 0, 0],
        [0, 2, 2, 2, 3, 3, 3, 3, 3, 3, 3, 0, 0, 0, 0, 0],
        [0, 0, 2, 3, 3, 3, 3, 3, 3, 3, 0, 0, 0, 0, 0, 0],
        [0, 0, 0, 3, 3, 3, 0, 0, 3, 3, 3, 0, 0, 0, 0, 0],
        [0, 0, 6, 6, 6, 0, 0, 0, 0, 6, 6, 6, 0, 0, 0, 0],
        [0, 6, 6, 6, 0, 0, 0, 0, 0, 0, 6, 6, 6, 0, 0, 0]
    ],
    // Frame 2: Middle
    [
        [0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0],
        [0, 0, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 0, 0],
        [0, 0, 0, 6, 6, 6, 2, 2, 4, 2, 0, 0, 0, 0, 0, 0],
        [0, 0, 6, 2, 6, 2, 2, 2, 4, 2, 2, 2, 0, 0, 0, 0],
        [0, 0, 6, 2, 6, 6, 2, 2, 2, 4, 4, 4, 4, 0, 0, 0],
        [0, 0, 6, 6, 2, 2, 2, 2, 4, 4, 4, 4, 0, 0, 0, 0],
        [0, 0, 0, 0, 2, 2, 2, 2, 2, 2, 2, 0, 0, 0, 0, 0],
        [0, 0, 1, 1, 1, 3, 1, 1, 1, 3, 1, 1, 0, 0, 0, 0],
        [2, 1, 1, 1, 3, 3, 1, 1, 3, 3, 3, 1, 1, 2, 0, 0],
        [2, 2, 1, 1, 3, 3, 3, 3, 3, 3, 3, 1, 1, 2, 0, 0],
        [0, 2, 0, 0, 7, 3, 3, 3, 3, 3, 7, 0, 2, 0, 0, 0],
        [0, 0, 0, 3, 3, 3, 3, 3, 3, 3, 3, 3, 0, 0, 0, 0],
        [0, 0, 3, 3, 3, 3, 3, 3, 3, 3, 3, 0, 0, 0, 0, 0],
        [0, 0, 3, 3, 3, 0, 0, 0, 3, 3, 3, 0, 0, 0, 0, 0],
        [0, 6, 6, 6, 0, 0, 0, 0, 0, 6, 6, 6, 0, 0, 0, 0],
        [6, 6, 6, 0, 0, 0, 0, 0, 0, 0, 6, 6, 6, 0, 0, 0]
    ],
    // Frame 3: Right leg forward
    [
        [0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0],
        [0, 0, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0],
        [0, 0, 0, 6, 6, 6, 2, 2, 4, 2, 0, 0, 0, 0, 0, 0],
        [0, 0, 6, 2, 6, 2, 2, 2, 4, 2, 2, 2, 0, 0, 0, 0],
        [0, 0, 6, 2, 6, 6, 2, 2, 2, 4, 4, 4, 4, 0, 0, 0],
        [0, 0, 6, 6, 2, 2, 2, 2, 4, 4, 4, 4, 0, 0, 0, 0],
        [0, 0, 0, 0, 2, 2, 2, 2, 2, 2, 2, 0, 0, 0, 0, 0],
        [0, 0, 0, 0, 1, 1, 3, 1, 1, 1, 1, 1, 0, 0, 0, 0],
        [0, 2, 2, 1, 1, 3, 3, 1, 1, 1, 3, 1, 1, 0, 0, 0],
        [0, 2, 0, 1, 1, 3, 3, 3, 3, 3, 3, 3, 1, 1, 0, 0],
        [0, 0, 0, 0, 1, 7, 3, 3, 3, 3, 3, 7, 0, 2, 2, 0],
        [0, 0, 0, 0, 0, 3, 3, 3, 3, 3, 3, 3, 2, 2, 0, 0],
        [0, 0, 0, 0, 0, 0, 3, 3, 3, 3, 3, 3, 0, 0, 0, 0],
        [0, 0, 0, 0, 0, 3, 3, 3, 0, 0, 3, 3, 3, 0, 0, 0],
        [0, 0, 0, 0, 6, 6, 6, 0, 0, 0, 0, 6, 6, 6, 0, 0],
        [0, 0, 0, 6, 6, 6, 0, 0, 0, 0, 0, 0, 6, 6, 6, 0]
    ]
];

// Toad - 16x16 (Detailed)
const TOAD_IDLE = [
    [0, 0, 0, 0, 0, 4, 4, 4, 4, 4, 4, 0, 0, 0, 0, 0],
    [0, 0, 0, 4, 4, 5, 5, 1, 1, 5, 5, 4, 4, 0, 0, 0],
    [0, 0, 4, 5, 5, 5, 5, 1, 1, 5, 5, 5, 5, 4, 0, 0],
    [0, 4, 5, 1, 1, 5, 5, 5, 5, 5, 5, 1, 1, 5, 4, 0],
    [0, 4, 5, 1, 1, 5, 5, 5, 5, 5, 5, 1, 1, 5, 4, 0],
    [0, 4, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 4, 0],
    [0, 4, 5, 5, 5, 4, 4, 4, 4, 4, 4, 5, 5, 5, 4, 0],
    [0, 0, 4, 4, 4, 2, 2, 2, 2, 2, 2, 4, 4, 4, 0, 0], // Face
    [0, 0, 0, 0, 4, 2, 4, 2, 2, 4, 2, 4, 0, 0, 0, 0],
    [0, 0, 0, 0, 4, 2, 2, 2, 2, 2, 2, 4, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 3, 2, 2, 2, 2, 3, 0, 0, 0, 0, 0], // Vest
    [0, 0, 0, 0, 4, 3, 3, 2, 2, 3, 3, 4, 0, 0, 0, 0],
    [0, 0, 0, 4, 2, 3, 3, 5, 5, 3, 3, 2, 4, 0, 0, 0],
    [0, 0, 0, 0, 0, 5, 5, 5, 5, 5, 5, 0, 0, 0, 0, 0], // Pants
    [0, 0, 0, 0, 6, 6, 6, 0, 0, 6, 6, 6, 0, 0, 0, 0], // Shoes
    [0, 0, 0, 6, 6, 6, 6, 0, 0, 6, 6, 6, 6, 0, 0, 0]
];

const TOAD_RUN = [
    // Frame 1
    [
        [0, 0, 0, 0, 0, 4, 4, 4, 4, 4, 4, 0, 0, 0, 0, 0],
        [0, 0, 0, 4, 4, 5, 5, 1, 1, 5, 5, 4, 4, 0, 0, 0],
        [0, 0, 4, 5, 5, 5, 5, 1, 1, 5, 5, 5, 5, 4, 0, 0],
        [0, 4, 5, 1, 1, 5, 5, 5, 5, 5, 5, 1, 1, 5, 4, 0],
        [0, 4, 5, 1, 1, 5, 5, 5, 5, 5, 5, 1, 1, 5, 4, 0],
        [0, 4, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 4, 0],
        [0, 4, 5, 5, 5, 4, 4, 4, 4, 4, 4, 5, 5, 5, 4, 0],
        [0, 0, 4, 4, 4, 2, 2, 2, 2, 2, 2, 4, 4, 4, 0, 0],
        [0, 0, 0, 0, 4, 2, 4, 2, 2, 4, 2, 4, 0, 0, 0, 0],
        [0, 0, 0, 0, 4, 2, 2, 2, 2, 2, 2, 4, 0, 0, 0, 0],
        [0, 0, 0, 0, 0, 3, 2, 2, 2, 2, 3, 0, 0, 0, 0, 0],
        [0, 0, 0, 0, 4, 3, 3, 2, 2, 3, 3, 4, 0, 0, 0, 0],
        [0, 0, 0, 4, 2, 3, 3, 5, 5, 3, 3, 2, 4, 0, 0, 0],
        [0, 0, 0, 0, 0, 5, 5, 5, 5, 5, 5, 0, 0, 0, 0, 0],
        [0, 0, 0, 0, 6, 6, 6, 0, 0, 0, 0, 0, 0, 0, 0, 0],
        [0, 0, 0, 6, 6, 6, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]
    ],
    // Frame 2
    [
        [0, 0, 0, 0, 0, 4, 4, 4, 4, 4, 4, 0, 0, 0, 0, 0],
        [0, 0, 0, 4, 4, 5, 5, 1, 1, 5, 5, 4, 4, 0, 0, 0],
        [0, 0, 4, 5, 5, 5, 5, 1, 1, 5, 5, 5, 5, 4, 0, 0],
        [0, 4, 5, 1, 1, 5, 5, 5, 5, 5, 5, 1, 1, 5, 4, 0],
        [0, 4, 5, 1, 1, 5, 5, 5, 5, 5, 5, 1, 1, 5, 4, 0],
        [0, 4, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 4, 0],
        [0, 4, 5, 5, 5, 4, 4, 4, 4, 4, 4, 5, 5, 5, 4, 0],
        [0, 0, 4, 4, 4, 2, 2, 2, 2, 2, 2, 4, 4, 4, 0, 0],
        [0, 0, 0, 0, 4, 2, 4, 2, 2, 4, 2, 4, 0, 0, 0, 0],
        [0, 0, 0, 0, 4, 2, 2, 2, 2, 2, 2, 4, 0, 0, 0, 0],
        [0, 0, 0, 0, 0, 3, 2, 2, 2, 2, 3, 0, 0, 0, 0, 0],
        [0, 0, 0, 0, 4, 3, 3, 2, 2, 3, 3, 4, 0, 0, 0, 0],
        [0, 0, 0, 4, 2, 3, 3, 5, 5, 3, 3, 2, 4, 0, 0, 0],
        [0, 0, 0, 0, 0, 5, 5, 5, 5, 5, 5, 0, 0, 0, 0, 0],
        [0, 0, 0, 0, 0, 0, 0, 0, 6, 6, 6, 0, 0, 0, 0, 0],
        [0, 0, 0, 0, 0, 0, 0, 6, 6, 6, 0, 0, 0, 0, 0, 0]
    ],
    // Frame 3
    [
        [0, 0, 0, 0, 0, 4, 4, 4, 4, 4, 4, 0, 0, 0, 0, 0],
        [0, 0, 0, 4, 4, 5, 5, 1, 1, 5, 5, 4, 4, 0, 0, 0],
        [0, 0, 4, 5, 5, 5, 5, 1, 1, 5, 5, 5, 5, 4, 0, 0],
        [0, 4, 5, 1, 1, 5, 5, 5, 5, 5, 5, 1, 1, 5, 4, 0],
        [0, 4, 5, 1, 1, 5, 5, 5, 5, 5, 5, 1, 1, 5, 4, 0],
        [0, 4, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 4, 0],
        [0, 4, 5, 5, 5, 4, 4, 4, 4, 4, 4, 5, 5, 5, 4, 0],
        [0, 0, 4, 4, 4, 2, 2, 2, 2, 2, 2, 4, 4, 4, 0, 0],
        [0, 0, 0, 0, 4, 2, 4, 2, 2, 4, 2, 4, 0, 0, 0, 0],
        [0, 0, 0, 0, 4, 2, 2, 2, 2, 2, 2, 4, 0, 0, 0, 0],
        [0, 0, 0, 0, 0, 3, 2, 2, 2, 2, 3, 0, 0, 0, 0, 0],
        [0, 0, 0, 0, 4, 3, 3, 2, 2, 3, 3, 4, 0, 0, 0, 0],
        [0, 0, 0, 4, 2, 3, 3, 5, 5, 3, 3, 2, 4, 0, 0, 0],
        [0, 0, 0, 0, 0, 5, 5, 5, 5, 5, 5, 0, 0, 0, 0, 0],
        [0, 0, 0, 0, 6, 6, 6, 0, 0, 0, 0, 6, 6, 6, 0, 0],
        [0, 0, 0, 6, 6, 6, 0, 0, 0, 0, 0, 0, 6, 6, 6, 0]
    ]
];

// Yoshi - 16x16 (Detailed)
const YOSHI_IDLE = [
    [0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 0, 0, 0, 0, 0, 0], // Spikes
    [0, 0, 0, 0, 0, 0, 1, 1, 5, 4, 1, 0, 0, 0, 0, 0], // Eyes
    [0, 0, 0, 0, 0, 0, 1, 5, 5, 4, 1, 0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 1, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 1, 1, 0, 0], // Head
    [0, 0, 0, 3, 3, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 0],
    [0, 0, 3, 3, 3, 1, 1, 1, 2, 2, 2, 1, 1, 0, 0, 0], // Cheeks
    [0, 0, 3, 3, 1, 1, 1, 2, 2, 2, 2, 2, 0, 0, 0, 0],
    [0, 0, 0, 3, 1, 1, 2, 2, 2, 2, 2, 2, 0, 0, 0, 0],
    [0, 0, 0, 1, 1, 2, 2, 2, 2, 2, 2, 0, 0, 0, 0, 0],
    [0, 0, 1, 1, 2, 2, 2, 2, 2, 2, 0, 0, 0, 0, 0, 0], // Body
    [0, 0, 1, 1, 2, 2, 2, 2, 2, 0, 0, 0, 0, 0, 0, 0],
    [0, 1, 1, 1, 2, 2, 2, 2, 0, 0, 0, 0, 0, 0, 0, 0], // Tail
    [0, 1, 1, 2, 2, 2, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    [0, 0, 6, 6, 6, 0, 0, 6, 6, 6, 0, 0, 0, 0, 0, 0], // Boots
    [0, 6, 6, 6, 6, 0, 6, 6, 6, 6, 0, 0, 0, 0, 0, 0]
];

const YOSHI_RUN = [
    // Frame 1
    [
        [0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 0, 0, 0, 0, 0, 0],
        [0, 0, 0, 0, 0, 0, 1, 1, 5, 4, 1, 0, 0, 0, 0, 0],
        [0, 0, 0, 0, 0, 0, 1, 5, 5, 4, 1, 0, 0, 0, 0, 0],
        [0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 1, 0, 0, 0],
        [0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 1, 1, 0, 0],
        [0, 0, 0, 3, 3, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 0],
        [0, 0, 3, 3, 3, 1, 1, 1, 2, 2, 2, 1, 1, 0, 0, 0],
        [0, 0, 3, 3, 1, 1, 1, 2, 2, 2, 2, 2, 0, 0, 0, 0],
        [0, 0, 0, 3, 1, 1, 2, 2, 2, 2, 2, 2, 0, 0, 0, 0],
        [0, 0, 0, 1, 1, 2, 2, 2, 2, 2, 2, 0, 0, 0, 0, 0],
        [0, 0, 1, 1, 2, 2, 2, 2, 2, 2, 0, 0, 0, 0, 0, 0],
        [0, 0, 1, 1, 2, 2, 2, 2, 2, 0, 0, 0, 0, 0, 0, 0],
        [0, 1, 1, 1, 2, 2, 2, 2, 0, 0, 0, 0, 0, 0, 0, 0],
        [0, 1, 1, 2, 2, 2, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0],
        [0, 0, 0, 0, 0, 0, 0, 6, 6, 6, 0, 0, 0, 0, 0, 0],
        [0, 0, 0, 0, 0, 0, 6, 6, 6, 6, 0, 0, 0, 0, 0, 0]
    ],
    // Frame 2
    [
        [0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 0, 0, 0, 0, 0, 0],
        [0, 0, 0, 0, 0, 0, 1, 1, 5, 4, 1, 0, 0, 0, 0, 0],
        [0, 0, 0, 0, 0, 0, 1, 5, 5, 4, 1, 0, 0, 0, 0, 0],
        [0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 1, 0, 0, 0],
        [0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 1, 1, 0, 0],
        [0, 0, 0, 3, 3, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 0],
        [0, 0, 3, 3, 3, 1, 1, 1, 2, 2, 2, 1, 1, 0, 0, 0],
        [0, 0, 3, 3, 1, 1, 1, 2, 2, 2, 2, 2, 0, 0, 0, 0],
        [0, 0, 0, 3, 1, 1, 2, 2, 2, 2, 2, 2, 0, 0, 0, 0],
        [0, 0, 0, 1, 1, 2, 2, 2, 2, 2, 2, 0, 0, 0, 0, 0],
        [0, 0, 1, 1, 2, 2, 2, 2, 2, 2, 0, 0, 0, 0, 0, 0],
        [0, 0, 1, 1, 2, 2, 2, 2, 2, 0, 0, 0, 0, 0, 0, 0],
        [0, 1, 1, 1, 2, 2, 2, 2, 0, 0, 0, 0, 0, 0, 0, 0],
        [0, 1, 1, 2, 2, 2, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0],
        [0, 0, 6, 6, 6, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
        [0, 6, 6, 6, 6, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]
    ],
    // Frame 3
    [
        [0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 0, 0, 0, 0, 0, 0],
        [0, 0, 0, 0, 0, 0, 1, 1, 5, 4, 1, 0, 0, 0, 0, 0],
        [0, 0, 0, 0, 0, 0, 1, 5, 5, 4, 1, 0, 0, 0, 0, 0],
        [0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 1, 0, 0, 0],
        [0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 1, 1, 0, 0],
        [0, 0, 0, 3, 3, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 0],
        [0, 0, 3, 3, 3, 1, 1, 1, 2, 2, 2, 1, 1, 0, 0, 0],
        [0, 0, 3, 3, 1, 1, 1, 2, 2, 2, 2, 2, 0, 0, 0, 0],
        [0, 0, 0, 3, 1, 1, 2, 2, 2, 2, 2, 2, 0, 0, 0, 0],
        [0, 0, 0, 1, 1, 2, 2, 2, 2, 2, 2, 0, 0, 0, 0, 0],
        [0, 0, 1, 1, 2, 2, 2, 2, 2, 2, 0, 0, 0, 0, 0, 0],
        [0, 0, 1, 1, 2, 2, 2, 2, 2, 0, 0, 0, 0, 0, 0, 0],
        [0, 1, 1, 1, 2, 2, 2, 2, 0, 0, 0, 0, 0, 0, 0, 0],
        [0, 1, 1, 2, 2, 2, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0],
        [0, 0, 6, 6, 6, 0, 0, 6, 6, 6, 0, 0, 0, 0, 0, 0],
        [0, 6, 6, 6, 6, 0, 6, 6, 6, 6, 0, 0, 0, 0, 0, 0]
    ]
];

// Diddy - 16x16 (Detailed)
const DIDDY_IDLE = [
    [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 0, 0, 0], // Cap
    [0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 1, 1, 0],
    [0, 6, 6, 6, 0, 0, 0, 1, 6, 6, 2, 2, 4, 2, 0, 0], // Head/Face
    [0, 6, 0, 6, 0, 0, 0, 6, 6, 2, 2, 2, 2, 2, 0, 0],
    [0, 6, 0, 6, 0, 0, 0, 6, 2, 2, 2, 2, 2, 2, 0, 0],
    [0, 6, 0, 6, 0, 0, 0, 6, 6, 2, 2, 2, 2, 2, 0, 0],
    [0, 6, 6, 6, 0, 0, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0], // Shirt
    [0, 0, 6, 0, 0, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0],
    [0, 0, 6, 0, 6, 6, 6, 6, 6, 6, 1, 0, 0, 0, 0, 0], // Body
    [0, 0, 6, 6, 6, 6, 6, 6, 6, 1, 0, 0, 0, 0, 0, 0],
    [0, 0, 0, 0, 6, 6, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    [0, 0, 0, 2, 2, 0, 0, 0, 2, 2, 0, 0, 0, 0, 0, 0], // Feet
    [0, 0, 2, 2, 2, 0, 0, 2, 2, 2, 0, 0, 0, 0, 0, 0]
];

const DIDDY_RUN = [
    // Frame 1
    [
        [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
        [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
        [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
        [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 0, 0, 0],
        [0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 1, 1, 0],
        [0, 6, 6, 6, 0, 0, 0, 1, 6, 6, 2, 2, 4, 2, 0, 0],
        [0, 6, 0, 6, 0, 0, 0, 6, 6, 2, 2, 2, 2, 2, 0, 0],
        [0, 6, 0, 6, 0, 0, 0, 6, 2, 2, 2, 2, 2, 2, 0, 0],
        [0, 6, 0, 6, 0, 0, 0, 6, 6, 2, 2, 2, 2, 2, 0, 0],
        [0, 6, 6, 6, 0, 0, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0],
        [0, 0, 6, 0, 0, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0],
        [0, 0, 6, 0, 6, 6, 6, 6, 6, 6, 1, 0, 0, 0, 0, 0],
        [0, 0, 6, 6, 6, 6, 6, 6, 6, 1, 0, 0, 0, 0, 0, 0],
        [0, 0, 0, 0, 6, 6, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
        [0, 0, 0, 2, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
        [0, 0, 2, 2, 2, 0, 0, 0, 2, 2, 0, 0, 0, 0, 0, 0]
    ],
    // Frame 2
    [
        [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
        [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
        [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
        [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 0, 0, 0],
        [0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 1, 1, 0],
        [0, 6, 6, 6, 0, 0, 0, 1, 6, 6, 2, 2, 4, 2, 0, 0],
        [0, 6, 0, 6, 0, 0, 0, 6, 6, 2, 2, 2, 2, 2, 0, 0],
        [0, 6, 0, 6, 0, 0, 0, 6, 2, 2, 2, 2, 2, 2, 0, 0],
        [0, 6, 0, 6, 0, 0, 0, 6, 6, 2, 2, 2, 2, 2, 0, 0],
        [0, 6, 6, 6, 0, 0, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0],
        [0, 0, 6, 0, 0, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0],
        [0, 0, 6, 0, 6, 6, 6, 6, 6, 6, 1, 0, 0, 0, 0, 0],
        [0, 0, 6, 6, 6, 6, 6, 6, 6, 1, 0, 0, 0, 0, 0, 0],
        [0, 0, 0, 0, 6, 6, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
        [0, 0, 0, 0, 2, 2, 0, 0, 2, 2, 0, 0, 0, 0, 0, 0],
        [0, 0, 0, 2, 2, 2, 0, 2, 2, 2, 0, 0, 0, 0, 0, 0]
    ],
    // Frame 3
    [
        [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
        [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
        [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
        [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 0, 0, 0],
        [0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 1, 1, 0],
        [0, 6, 6, 6, 0, 0, 0, 1, 6, 6, 2, 2, 4, 2, 0, 0],
        [0, 6, 0, 6, 0, 0, 0, 6, 6, 2, 2, 2, 2, 2, 0, 0],
        [0, 6, 0, 6, 0, 0, 0, 6, 2, 2, 2, 2, 2, 2, 0, 0],
        [0, 6, 0, 6, 0, 0, 0, 6, 6, 2, 2, 2, 2, 2, 0, 0],
        [0, 6, 6, 6, 0, 0, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0],
        [0, 0, 6, 0, 0, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0],
        [0, 0, 6, 0, 6, 6, 6, 6, 6, 6, 1, 0, 0, 0, 0, 0],
        [0, 0, 6, 6, 6, 6, 6, 6, 6, 1, 0, 0, 0, 0, 0, 0],
        [0, 0, 0, 0, 6, 6, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
        [0, 0, 0, 0, 0, 0, 0, 0, 2, 2, 0, 0, 0, 0, 0, 0],
        [0, 0, 0, 0, 0, 0, 0, 2, 2, 2, 0, 0, 0, 0, 0, 0]
    ]
];

// DK - 20x20 (Large)
const DK_IDLE = [
    [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 6, 6, 6, 6, 0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 6, 1, 1, 1, 1, 0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 0, 0, 6, 1, 1, 1, 1, 1, 6, 6, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 0, 6, 1, 1, 1, 1, 1, 2, 2, 2, 0, 0, 0], // Head
    [0, 0, 0, 0, 0, 0, 0, 0, 6, 1, 1, 1, 1, 1, 2, 5, 4, 0, 0, 0], // Eyes
    [0, 0, 0, 0, 0, 0, 0, 6, 1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 0, 0],
    [0, 0, 0, 0, 0, 0, 6, 1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 2, 2, 0], // Snout
    [0, 0, 0, 0, 0, 6, 1, 1, 3, 1, 1, 1, 2, 2, 4, 2, 2, 2, 2, 0], // Mouth
    [0, 0, 0, 0, 6, 1, 1, 1, 3, 3, 1, 1, 2, 2, 4, 4, 4, 4, 0, 0],
    [0, 0, 0, 6, 1, 1, 1, 1, 3, 3, 1, 1, 2, 2, 2, 2, 2, 0, 0, 0],
    [0, 0, 6, 1, 1, 1, 1, 1, 1, 3, 3, 1, 1, 1, 1, 1, 0, 0, 0, 0],
    [0, 0, 6, 1, 1, 1, 6, 1, 1, 1, 3, 3, 1, 1, 1, 1, 0, 0, 0, 0],
    [0, 0, 6, 1, 1, 6, 6, 1, 1, 1, 1, 3, 3, 1, 1, 1, 0, 0, 0, 0], // Tie
    [0, 0, 6, 1, 1, 1, 1, 1, 1, 1, 1, 1, 3, 3, 1, 1, 0, 0, 0, 0],
    [0, 0, 6, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 3, 3, 0, 0, 0, 0, 0],
    [0, 0, 6, 1, 1, 1, 1, 2, 2, 1, 1, 1, 1, 1, 3, 3, 0, 0, 0, 0],
    [0, 0, 6, 1, 1, 1, 2, 2, 2, 2, 1, 1, 1, 1, 1, 3, 3, 0, 0, 0],
    [0, 0, 6, 1, 1, 1, 2, 2, 2, 2, 0, 0, 0, 1, 1, 1, 2, 2, 0, 0],
    [0, 0, 2, 2, 2, 2, 2, 2, 2, 0, 0, 0, 0, 0, 2, 2, 2, 2, 0, 0], // Feet/Hands
    [0, 0, 2, 2, 2, 2, 2, 2, 0, 0, 0, 0, 0, 0, 2, 2, 2, 2, 0, 0]
];

const DK_RUN = [
    // Frame 1
    [
        [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 6, 6, 6, 6, 0, 0, 0, 0, 0],
        [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 6, 1, 1, 1, 1, 0, 0, 0, 0, 0],
        [0, 0, 0, 0, 0, 0, 0, 0, 0, 6, 1, 1, 1, 1, 1, 6, 6, 0, 0, 0],
        [0, 0, 0, 0, 0, 0, 0, 0, 6, 1, 1, 1, 1, 1, 2, 2, 2, 0, 0, 0],
        [0, 0, 0, 0, 0, 0, 0, 0, 6, 1, 1, 1, 1, 1, 2, 5, 4, 0, 0, 0],
        [0, 0, 0, 0, 0, 0, 0, 6, 1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 0, 0],
        [0, 0, 0, 0, 0, 0, 6, 1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 2, 2, 0],
        [0, 0, 0, 0, 0, 6, 1, 1, 3, 1, 1, 1, 2, 2, 4, 2, 2, 2, 2, 0],
        [0, 0, 0, 0, 6, 1, 1, 1, 3, 3, 1, 1, 2, 2, 4, 4, 4, 4, 0, 0],
        [0, 0, 0, 6, 1, 1, 1, 1, 3, 3, 1, 1, 2, 2, 2, 2, 2, 0, 0, 0],
        [0, 0, 6, 1, 1, 1, 1, 1, 1, 3, 3, 1, 1, 1, 1, 1, 0, 0, 0, 0],
        [0, 0, 6, 1, 1, 1, 6, 1, 1, 1, 3, 3, 1, 1, 1, 1, 0, 0, 0, 0],
        [0, 0, 6, 1, 1, 6, 6, 1, 1, 1, 1, 3, 3, 1, 1, 1, 0, 0, 0, 0],
        [0, 0, 6, 1, 1, 1, 1, 1, 1, 1, 1, 1, 3, 3, 1, 1, 0, 0, 0, 0],
        [0, 0, 6, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 3, 3, 0, 0, 0, 0, 0],
        [0, 0, 6, 1, 1, 1, 1, 2, 2, 1, 1, 1, 1, 1, 3, 3, 0, 0, 0, 0],
        [0, 0, 6, 1, 1, 1, 2, 2, 2, 2, 1, 1, 1, 1, 1, 3, 3, 0, 0, 0],
        [0, 0, 6, 1, 1, 1, 2, 2, 2, 2, 0, 0, 0, 1, 1, 1, 2, 2, 0, 0],
        [0, 0, 2, 2, 2, 2, 2, 2, 2, 0, 0, 0, 0, 0, 2, 2, 2, 2, 0, 0],
        [0, 0, 2, 2, 2, 2, 2, 2, 0, 0, 0, 0, 0, 0, 2, 2, 2, 2, 0, 0]
    ],
    // Frame 2
    [
        [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 6, 6, 6, 6, 0, 0, 0, 0, 0],
        [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 6, 1, 1, 1, 1, 0, 0, 0, 0, 0],
        [0, 0, 0, 0, 0, 0, 0, 0, 0, 6, 1, 1, 1, 1, 1, 6, 6, 0, 0, 0],
        [0, 0, 0, 0, 0, 0, 0, 0, 6, 1, 1, 1, 1, 1, 2, 2, 2, 0, 0, 0],
        [0, 0, 0, 0, 0, 0, 0, 0, 6, 1, 1, 1, 1, 1, 2, 5, 4, 0, 0, 0],
        [0, 0, 0, 0, 0, 0, 0, 6, 1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 0, 0],
        [0, 0, 0, 0, 0, 0, 6, 1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 2, 2, 0],
        [0, 0, 0, 0, 0, 6, 1, 1, 3, 1, 1, 1, 2, 2, 4, 2, 2, 2, 2, 0],
        [0, 0, 0, 0, 6, 1, 1, 1, 3, 3, 1, 1, 2, 2, 4, 4, 4, 4, 0, 0],
        [0, 0, 0, 6, 1, 1, 1, 1, 3, 3, 1, 1, 2, 2, 2, 2, 2, 0, 0, 0],
        [0, 0, 6, 1, 1, 1, 1, 1, 1, 3, 3, 1, 1, 1, 1, 1, 0, 0, 0, 0],
        [0, 0, 6, 1, 1, 1, 6, 1, 1, 1, 3, 3, 1, 1, 1, 1, 0, 0, 0, 0],
        [0, 0, 6, 1, 1, 6, 6, 1, 1, 1, 1, 3, 3, 1, 1, 1, 0, 0, 0, 0],
        [0, 0, 6, 1, 1, 1, 1, 1, 1, 1, 1, 1, 3, 3, 1, 1, 0, 0, 0, 0],
        [0, 0, 6, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 3, 3, 0, 0, 0, 0, 0],
        [0, 0, 6, 1, 1, 1, 1, 2, 2, 1, 1, 1, 1, 1, 3, 3, 0, 0, 0, 0],
        [0, 0, 6, 1, 1, 1, 2, 2, 2, 2, 1, 1, 1, 1, 1, 3, 3, 0, 0, 0],
        [0, 0, 6, 1, 1, 1, 2, 2, 2, 2, 0, 0, 0, 1, 1, 1, 2, 2, 0, 0],
        [0, 0, 0, 2, 2, 2, 2, 2, 2, 0, 0, 0, 0, 0, 2, 2, 2, 2, 0, 0],
        [0, 0, 0, 2, 2, 2, 2, 2, 0, 0, 0, 0, 0, 0, 2, 2, 2, 2, 0, 0]
    ],
    // Frame 3
    [
        [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 6, 6, 6, 6, 0, 0, 0, 0, 0],
        [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 6, 1, 1, 1, 1, 0, 0, 0, 0, 0],
        [0, 0, 0, 0, 0, 0, 0, 0, 0, 6, 1, 1, 1, 1, 1, 6, 6, 0, 0, 0],
        [0, 0, 0, 0, 0, 0, 0, 0, 6, 1, 1, 1, 1, 1, 2, 2, 2, 0, 0, 0],
        [0, 0, 0, 0, 0, 0, 0, 0, 6, 1, 1, 1, 1, 1, 2, 5, 4, 0, 0, 0],
        [0, 0, 0, 0, 0, 0, 0, 6, 1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 0, 0],
        [0, 0, 0, 0, 0, 0, 6, 1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 2, 2, 0],
        [0, 0, 0, 0, 0, 6, 1, 1, 3, 1, 1, 1, 2, 2, 4, 2, 2, 2, 2, 0],
        [0, 0, 0, 0, 6, 1, 1, 1, 3, 3, 1, 1, 2, 2, 4, 4, 4, 4, 0, 0],
        [0, 0, 0, 6, 1, 1, 1, 1, 3, 3, 1, 1, 2, 2, 2, 2, 2, 0, 0, 0],
        [0, 0, 6, 1, 1, 1, 1, 1, 1, 3, 3, 1, 1, 1, 1, 1, 0, 0, 0, 0],
        [0, 0, 6, 1, 1, 1, 6, 1, 1, 1, 3, 3, 1, 1, 1, 1, 0, 0, 0, 0],
        [0, 0, 6, 1, 1, 6, 6, 1, 1, 1, 1, 3, 3, 1, 1, 1, 0, 0, 0, 0],
        [0, 0, 6, 1, 1, 1, 1, 1, 1, 1, 1, 1, 3, 3, 1, 1, 0, 0, 0, 0],
        [0, 0, 6, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 3, 3, 0, 0, 0, 0, 0],
        [0, 0, 6, 1, 1, 1, 1, 2, 2, 1, 1, 1, 1, 1, 3, 3, 0, 0, 0, 0],
        [0, 0, 6, 1, 1, 1, 2, 2, 2, 2, 1, 1, 1, 1, 1, 3, 3, 0, 0, 0],
        [0, 0, 2, 2, 2, 2, 2, 2, 0, 0, 0, 0, 0, 0, 2, 2, 2, 2, 0, 0]
    ]
];

// Purple Poison Mushroom Boss - 32x32 (Hand-drawn from reference image)  
const BOWSER_IDLE = [
    [0, 0, 0, 0, 0, 0, 0, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 0, 0, 0, 0, 0, 0, 0],
    [0, 0, 0, 0, 4, 4, 4, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 4, 4, 4, 0, 0, 0, 0],
    [0, 0, 0, 4, 5, 5, 5, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 5, 5, 5, 4, 0, 0, 0],
    [0, 0, 4, 5, 5, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 5, 5, 4, 0, 0],
    [0, 4, 5, 5, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 5, 5, 4, 0],
    [0, 4, 5, 1, 1, 1, 1, 5, 5, 5, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 5, 5, 5, 1, 1, 1, 1, 1, 5, 4, 0],
    [4, 5, 5, 1, 1, 1, 5, 5, 5, 5, 5, 1, 1, 1, 1, 1, 1, 1, 1, 1, 5, 5, 5, 5, 5, 1, 1, 1, 1, 5, 5, 4],
    [4, 5, 1, 1, 1, 1, 5, 5, 5, 5, 5, 1, 1, 1, 1, 1, 1, 1, 1, 1, 5, 5, 5, 5, 5, 1, 1, 1, 1, 1, 5, 4],
    [4, 5, 1, 1, 1, 1, 5, 5, 5, 5, 5, 1, 1, 1, 1, 1, 1, 1, 1, 1, 5, 5, 5, 5, 5, 1, 1, 1, 1, 1, 5, 4],
    [4, 5, 1, 1, 1, 1, 1, 5, 5, 5, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 5, 5, 5, 1, 1, 1, 1, 1, 1, 5, 4],
    [4, 5, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 5, 4],
    [4, 5, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 5, 4],
    [4, 5, 1, 1, 1, 1, 2, 2, 2, 2, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 1, 1, 1, 1, 5, 4],
    [4, 5, 1, 1, 1, 2, 2, 2, 2, 2, 2, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 2, 1, 1, 1, 5, 4],
    [4, 5, 1, 1, 1, 2, 2, 3, 3, 2, 2, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2, 2, 3, 3, 2, 2, 1, 1, 1, 5, 4],
    [0, 4, 5, 1, 1, 2, 2, 3, 3, 2, 2, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2, 2, 3, 3, 2, 2, 1, 1, 5, 4, 0],
    [0, 4, 5, 1, 1, 1, 2, 2, 2, 2, 1, 1, 1, 1, 4, 4, 4, 4, 1, 1, 1, 1, 2, 2, 2, 2, 1, 1, 1, 5, 4, 0],
    [0, 0, 4, 5, 1, 1, 1, 2, 2, 1, 1, 1, 1, 4, 4, 5, 5, 4, 4, 1, 1, 1, 1, 2, 2, 1, 1, 1, 5, 4, 0, 0],
    [0, 0, 0, 4, 5, 1, 1, 1, 1, 1, 1, 1, 4, 4, 5, 5, 5, 5, 4, 4, 1, 1, 1, 1, 1, 1, 1, 5, 4, 0, 0, 0],
    [0, 0, 0, 0, 4, 5, 5, 1, 1, 1, 1, 4, 4, 5, 5, 5, 5, 5, 5, 4, 4, 1, 1, 1, 1, 5, 5, 4, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 4, 5, 5, 1, 1, 4, 4, 5, 5, 5, 5, 5, 5, 5, 5, 4, 4, 1, 1, 5, 5, 4, 0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 4, 5, 5, 5, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 5, 5, 5, 4, 0, 0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 4, 5, 5, 5, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 5, 5, 5, 4, 0, 0, 0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 0, 4, 4, 5, 5, 5, 1, 1, 1, 1, 1, 1, 5, 5, 5, 4, 4, 0, 0, 0, 0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 4, 4, 5, 5, 5, 5, 5, 5, 5, 5, 4, 4, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 4, 4, 4, 4, 4, 4, 4, 4, 5, 5, 5, 5, 4, 4, 4, 4, 4, 4, 4, 4, 0, 0, 0, 0, 0, 0],
    [0, 0, 0, 4, 4, 4, 5, 5, 5, 5, 5, 5, 1, 1, 1, 1, 1, 1, 1, 1, 5, 5, 5, 5, 5, 5, 4, 4, 4, 0, 0, 0],
    [0, 4, 4, 5, 5, 5, 5, 5, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 5, 5, 5, 5, 5, 4, 4, 0],
    [4, 4, 5, 5, 5, 5, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 5, 5, 5, 5, 4, 4],
    [4, 5, 5, 1, 1, 1, 1, 1, 1, 5, 5, 5, 1, 1, 1, 1, 1, 1, 1, 1, 5, 5, 5, 1, 1, 1, 1, 1, 1, 5, 5, 4],
    [4, 5, 1, 1, 1, 1, 1, 5, 5, 5, 5, 5, 5, 1, 1, 1, 1, 1, 1, 5, 5, 5, 5, 5, 5, 1, 1, 1, 1, 1, 5, 4],
    [0, 4, 4, 4, 4, 4, 4, 4, 5, 5, 5, 5, 5, 4, 4, 4, 4, 4, 4, 5, 5, 5, 5, 5, 4, 4, 4, 4, 4, 4, 4, 0]
];

const sprites = {
    raba: { idle: new Sprite([HUMAN_IDLE], 10), run: new Sprite(HUMAN_RUN, 8) },
    luigi: { idle: new Sprite([HUMAN_IDLE], 10), run: new Sprite(HUMAN_RUN, 8) },
    toad: { idle: new Sprite([TOAD_IDLE], 10), run: new Sprite(TOAD_RUN, 8) },
    yoshi: { idle: new Sprite([YOSHI_IDLE], 10), run: new Sprite(YOSHI_RUN, 8) },
    diddy: { idle: new Sprite([DIDDY_IDLE], 10), run: new Sprite(DIDDY_RUN, 8) },
    dk: { idle: new Sprite([DK_IDLE], 10), run: new Sprite(DK_RUN, 8) }
};


// Resize Handling
function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
}
window.addEventListener('resize', resize);
resize();

// Input Handling
const keys = { left: false, right: false, up: false, shift: false, enter: false, f: false, m: false };

// Skin System
let skinMenuOpen = false;
let currentSkin = 'raba';
const skinsList = ['raba', 'luigi', 'toad', 'yoshi', 'diddy', 'dk'];

function toggleSkinMenu() {
    skinMenuOpen = !skinMenuOpen;
    const menu = document.getElementById('skin-menu');

    if (skinMenuOpen) {
        menu.classList.remove('hidden');
        gameRunning = false;
        renderSkinPreviews();
    } else {
        menu.classList.add('hidden');
        gameRunning = true;
        loop();
    }
}

function selectSkin(skinName) {
    currentSkin = skinName;
    document.querySelectorAll('.skin-card').forEach(c => {
        c.classList.remove('selected');
        if (c.getAttribute('data-skin') === skinName) c.classList.add('selected');
    });
    audioSys.playPowerUp();
}

document.addEventListener('keydown', (e) => {
    // ESC key for skin menu
    if (e.code === 'Escape') {
        toggleSkinMenu();
        return;
    }

    // Prevent game controls when skin menu is open
    if (skinMenuOpen) {
        if (e.code === 'ArrowLeft') {
            let idx = skinsList.indexOf(currentSkin);
            idx = (idx - 1 + skinsList.length) % skinsList.length;
            selectSkin(skinsList[idx]);
        }
        if (e.code === 'ArrowRight') {
            let idx = skinsList.indexOf(currentSkin);
            idx = (idx + 1) % skinsList.length;
            selectSkin(skinsList[idx]);
        }
        return;
    }

    // Movement - Arrow keys or A/D
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') keys.left = true;
    if (e.code === 'ArrowRight' || e.code === 'KeyD') keys.right = true;

    if (e.code === 'ArrowUp' || e.code === 'Space') {
        if (!keys.up) {
            player.jump();
            keys.up = true;
        }
    }
    // Shoot - Shift or Q
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyQ') {
        if (!keys.shift) {
            player.shoot();
            keys.shift = true;
        }
    }
    // Wings - Enter or E
    if (e.code === 'Enter' || e.code === 'KeyE') {
        if (!keys.enter) {
            handleEnter();
            keys.enter = true;
        }
    }
    if (e.code === 'KeyF') {
        if (!keys.f) {
            handleShopToggle();
            keys.f = true;
        }
    }
    if (e.code === 'KeyM') {
        if (!keys.m) {
            if (shopOpen) buyWings();
            keys.m = true;
        }
    }
    audioSys.start();
});

document.addEventListener('keyup', (e) => {
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') keys.left = false;
    if (e.code === 'ArrowRight' || e.code === 'KeyD') keys.right = false;
    if (e.code === 'ArrowUp' || e.code === 'Space') keys.up = false;
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyQ') keys.shift = false;
    if (e.code === 'Enter' || e.code === 'KeyE') keys.enter = false;
    if (e.code === 'KeyF') keys.f = false;
    if (e.code === 'KeyM') keys.m = false;
});

document.getElementById('restart-btn').addEventListener('click', resetGame);
document.getElementById('buy-wings-btn').addEventListener('click', buyWings);

// Menu Arrows
document.getElementById('menu-prev').addEventListener('click', () => {
    let idx = skinsList.indexOf(currentSkin);
    idx = (idx - 1 + skinsList.length) % skinsList.length;
    selectSkin(skinsList[idx]);
});
document.getElementById('menu-next').addEventListener('click', () => {
    let idx = skinsList.indexOf(currentSkin);
    idx = (idx + 1) % skinsList.length;
    selectSkin(skinsList[idx]);
});

let shopOpen = false;

function handleShopToggle() {
    // Check if near shop in Level 2
    if (currentLevelIndex === 1 && player.x > 350 && player.x < 550) {
        shopOpen = !shopOpen;
        const screen = document.getElementById('shop-screen');
        if (shopOpen) {
            screen.classList.remove('hidden');
            gameRunning = false;
        } else {
            screen.classList.add('hidden');
            gameRunning = true;
            loop();
        }
    } else if (shopOpen) {
        // Allow closing even if moved (though movement is paused)
        shopOpen = false;
        document.getElementById('shop-screen').classList.add('hidden');
        gameRunning = true;
        loop();
    }
}

function buyWings() {
    if (coins >= 12) {
        coins -= 12;
        player.hasWings = true;
        audioSys.playPowerUp();
        updateUI();
        document.getElementById('shop-message').innerText = "Wings Purchased!";
        document.getElementById('shop-message').style.color = "green";
    } else {
        document.getElementById('shop-message').innerText = "Not enough coins!";
        document.getElementById('shop-message').style.color = "red";
    }
}

function handleEnter() {
    // Wings Activation
    if (player.hasWings && player.wingCooldown <= 0 && !player.wingActive) {
        player.wingActive = true;
        player.wingTimer = 900; // 15 seconds at 60fps
        audioSys.playPowerUp(); // Activation sound
    }
}

// Skin Preview Rendering
function renderSkinPreviews() {
    const skins = ['raba', 'luigi', 'toad', 'yoshi', 'diddy', 'dk'];
    skins.forEach(skin => {
        const preview = document.getElementById(`preview-${skin}`);
        if (!preview) return;

        const tempCanvas = document.createElement('canvas');
        tempCanvas.width = 80;
        tempCanvas.height = 80;
        const tempCtx = tempCanvas.getContext('2d');

        drawMario(tempCtx, 20, 20, 40, 40, true, false, false, false, skin);

        preview.innerHTML = '';
        preview.appendChild(tempCanvas);
    });
}

// Skin selection
document.querySelectorAll('.skin-card').forEach(card => {
    card.addEventListener('click', function () {
        const selectedSkin = this.getAttribute('data-skin');
        selectSkin(selectedSkin);
    });
});

// Mobile Touch Controls
const btnLeft = document.getElementById('btn-left');
const btnRight = document.getElementById('btn-right');
const btnJump = document.getElementById('btn-jump');
const btnShoot = document.getElementById('btn-shoot');
const btnMenu = document.getElementById('btn-menu');

if (btnLeft) {
    btnLeft.addEventListener('touchstart', (e) => { e.preventDefault(); keys.left = true; });
    btnLeft.addEventListener('touchend', (e) => { e.preventDefault(); keys.left = false; });
}
if (btnRight) {
    btnRight.addEventListener('touchstart', (e) => { e.preventDefault(); keys.right = true; });
    btnRight.addEventListener('touchend', (e) => { e.preventDefault(); keys.right = false; });
}
if (btnJump) {
    btnJump.addEventListener('touchstart', (e) => { e.preventDefault(); if (!keys.up) { player.jump(); keys.up = true; } });
    btnJump.addEventListener('touchend', (e) => { e.preventDefault(); keys.up = false; });
}
if (btnShoot) {
    btnShoot.addEventListener('touchstart', (e) => { e.preventDefault(); if (!keys.shift) { player.shoot(); keys.shift = true; } });
    btnShoot.addEventListener('touchend', (e) => { e.preventDefault(); keys.shift = false; });
}
if (btnMenu) {
    btnMenu.addEventListener('touchstart', (e) => { e.preventDefault(); toggleSkinMenu(); });
}


// --- Audio System ---
const audioSys = {
    ctx: null,
    isPlaying: false,
    masterGain: null,
    sfxGain: null,

    start: function () {
        if (this.isPlaying) return;
        if (!this.ctx) {
            this.ctx = new (window.AudioContext || window.webkitAudioContext)();
            this.masterGain = this.ctx.createGain();
            this.masterGain.gain.value = 0.5;
            this.masterGain.connect(this.ctx.destination);

            this.sfxGain = this.ctx.createGain();
            this.sfxGain.gain.value = 0.8;
            this.sfxGain.connect(this.masterGain);
        }
        if (this.ctx.state === 'suspended') {
            this.ctx.resume();
        }
        this.isPlaying = true;
    },

    // SFX
    playJump: function (isTriple) {
        if (!this.ctx) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'square';
        if (isTriple) {
            osc.frequency.setValueAtTime(300, this.ctx.currentTime);
            osc.frequency.linearRampToValueAtTime(900, this.ctx.currentTime + 0.2);
        } else {
            osc.frequency.setValueAtTime(150, this.ctx.currentTime);
            osc.frequency.exponentialRampToValueAtTime(600, this.ctx.currentTime + 0.1);
        }
        gain.gain.setValueAtTime(0.1, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + (isTriple ? 0.2 : 0.1));
        osc.connect(gain);
        gain.connect(this.sfxGain);
        osc.start();
        osc.stop(this.ctx.currentTime + (isTriple ? 0.2 : 0.1));
    },

    playEnemyDeath: function () {
        if (!this.ctx) return;
        const t = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(200, t);
        osc.frequency.exponentialRampToValueAtTime(50, t + 0.1);
        gain.gain.setValueAtTime(0.2, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
        osc.connect(gain);
        gain.connect(this.sfxGain);
        osc.start(t);
        osc.stop(t + 0.1);
    },

    playStomp: function () {
        if (!this.ctx) return;
        const t = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(150, t);
        osc.frequency.exponentialRampToValueAtTime(50, t + 0.1);
        gain.gain.setValueAtTime(0.1, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
        osc.connect(gain);
        gain.connect(this.sfxGain);
        osc.start(t);
        osc.stop(t + 0.1);
    },

    playShoot: function () {
        if (!this.ctx) return;
        const t = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(800, t);
        osc.frequency.exponentialRampToValueAtTime(400, t + 0.1);
        gain.gain.setValueAtTime(0.1, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
        osc.connect(gain);
        gain.connect(this.sfxGain);
        osc.start(t);
        osc.stop(t + 0.1);
    },

    playPowerUp: function () {
        if (!this.ctx) return;
        const t = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(440, t);
        osc.frequency.setValueAtTime(554, t + 0.1);
        osc.frequency.setValueAtTime(659, t + 0.2);
        osc.frequency.setValueAtTime(880, t + 0.3);
        gain.gain.setValueAtTime(0.1, t);
        gain.gain.linearRampToValueAtTime(0, t + 0.5);
        osc.connect(gain);
        gain.connect(this.sfxGain);
        osc.start(t);
        osc.stop(t + 0.5);
    },

    playCoin: function () {
        if (!this.ctx) return;
        const t = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(988, t); // B5
        osc.frequency.setValueAtTime(1318, t + 0.05); // E6
        gain.gain.setValueAtTime(0.1, t);
        gain.gain.linearRampToValueAtTime(0, t + 0.3);
        osc.connect(gain);
        gain.connect(this.sfxGain);
        osc.start(t);
        osc.stop(t + 0.3);
    },

    playDeath: function () {
        if (!this.ctx) return;
        const t = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(400, t);
        osc.frequency.linearRampToValueAtTime(100, t + 0.5);
        gain.gain.setValueAtTime(0.2, t);
        gain.gain.linearRampToValueAtTime(0, t + 0.5);
        osc.connect(gain);
        gain.connect(this.sfxGain);
        osc.start(t);
        osc.stop(t + 0.5);
    },

    playWin: function () {
        if (!this.ctx) return;
        const now = this.ctx.currentTime;
        const notes = [523.25, 659.25, 783.99, 1046.50];
        notes.forEach((freq, i) => {
            this.playNote(freq, now + i * 0.2, 0.5, 'square', this.sfxGain);
        });
    },

    playNote: function (freq, time, duration, type, output) {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = type;
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.1, time);
        gain.gain.exponentialRampToValueAtTime(0.001, time + duration);
        osc.connect(gain);
        gain.connect(output);
        osc.start(time);
        osc.stop(time + duration);
    }
};

// iOS Audio Unlock
document.addEventListener('touchstart', function () {
    if (audioSys.ctx && audioSys.ctx.state === 'suspended') {
        audioSys.ctx.resume();
    }
}, { once: true });
document.addEventListener('click', function () {
    if (audioSys.ctx && audioSys.ctx.state === 'suspended') {
        audioSys.ctx.resume();
    }
}, { once: true });

// --- Level Configuration ---
const LEVELS = [
    {
        type: 'grassland',
        width: 30000,
        skyColor: '#5c94fc',
        groundColor: '#805300',
        groundTopColor: '#00b300',
        platformColor: '#B8860B',
        hillColor: '#228B22',
        enemyType: 'turtle'
    },
    {
        type: 'desert',
        width: 30000,
        skyColor: '#FF4500',
        groundColor: '#C2B280',
        groundTopColor: '#E6C288',
        platformColor: '#8B4513',
        hillColor: '#D2B48C',
        enemyType: 'crab'
    },
    {
        type: 'forest',
        width: 30000,
        skyColor: '#003300',
        groundColor: '#2d1a0e',
        groundTopColor: '#006400',
        platformColor: '#3e2723',
        hillColor: '#1B5E20',
        enemyType: 'bear'
    }
];

class Level {
    constructor(config) {
        this.config = config;
        this.width = config.width;
        this.platforms = [];
        this.movingPlatforms = []; // Moving platforms array
        this.blocks = [];
        this.enemies = [];
        this.items = [];
        this.projectiles = [];
        this.scenery = [];
        this.hills = [];
        this.goal = { x: this.width - 300, y: 0, w: 20, h: 150 };

        this.generate();
    }

    generate() {
        this.platforms = [];
        this.movingPlatforms = [];
        this.blocks = [];
        this.enemies = [];
        this.items = [];
        this.scenery = [];
        this.hills = [];

        let currentX = 0;
        const groundY = canvas.height - 50;
        this.goal.y = groundY - 150;

        // Start with safe ground
        this.platforms.push({ x: 0, y: groundY, w: 800, h: 50, type: 'ground' });
        currentX = 800;

        // Star Block Location
        const starX = 1000 + Math.random() * (this.width - 2000);
        let starPlaced = false;

        while (currentX < this.width - 800) {
            const rand = Math.random();

            if (rand < 0.25) {
                // Gap (Pit)
                const gapWidth = 120 + Math.random() * 150;

                // ALWAYS add one moving platform per pit
                const y = groundY - 50 - Math.random() * 100;
                const platformWidth = 100;
                const moveRange = Math.max(0, gapWidth - platformWidth);
                this.movingPlatforms.push(new MovingPlatform(currentX, y, platformWidth, 20, 2, moveRange));

                currentX += gapWidth;

            } else if (rand < 0.5) {
                // Pillar / Pipe Platform with progressive height
                const w = 80 + Math.random() * 80;

                // Progressive height: Low (40%), Medium (30%), High (30%)
                let h;
                const heightRand = Math.random();
                if (heightRand < 0.4) {
                    h = 80 + Math.random() * 40; // Low: 80-120px
                } else if (heightRand < 0.7) {
                    h = 120 + Math.random() * 60; // Medium: 120-180px
                } else {
                    h = 180 + Math.random() * 70; // High: 180-250px
                }

                const platY = groundY - h;
                this.platforms.push({ x: currentX, y: platY, w: w, h: h + 50, type: 'pillar' });

                // Add stepping blocks for medium/high pipes
                if (h > 120 && Math.random() < 0.7) {
                    const numBlocks = h > 180 ? 2 : 1;
                    const blockSpacing = 60;

                    for (let i = 0; i < numBlocks; i++) {
                        const blockX = currentX - (numBlocks - i) * blockSpacing;
                        const blockY = groundY - 120 - (i * 60);
                        if (blockX > 0) {
                            this.blocks.push(new Block(blockX, blockY, 'brick'));
                        }
                    }
                }

                // Enemy on top
                if (Math.random() < 0.5) {
                    this.enemies.push(new Enemy(currentX + w / 2, platY - 30, this.config.enemyType));
                }

                currentX += w;

            } else {
                // Normal Ground Segment
                const w = 300 + Math.random() * 500;
                this.platforms.push({ x: currentX, y: groundY, w: w, h: 50, type: 'ground' });

                // Hills (Only on solid ground)
                const numHills = Math.floor(Math.random() * 3);
                for (let i = 0; i < numHills; i++) {
                    const hillW = 150 + Math.random() * 250;
                    const hillH = 80 + Math.random() * 120;
                    const hillX = currentX + Math.random() * Math.max(1, w - hillW);
                    this.hills.push({ x: hillX, y: groundY, w: hillW, h: hillH });
                }

                // Scenery (Trees/Cactus)
                if (Math.random() < 0.7) {
                    this.scenery.push({
                        x: currentX + Math.random() * (w - 50),
                        y: groundY,
                        type: this.config.type === 'grassland' ? 'tree' : (this.config.type === 'desert' ? 'cactus' : 'forest_tree')
                    });
                }

                // Enemies
                if (Math.random() < 0.5) {
                    this.enemies.push(new Enemy(currentX + w / 2, groundY - 30, this.config.enemyType));
                }

                // Blocks
                if (Math.random() < 0.4) {
                    const blockY = groundY - 120 - Math.random() * 50;
                    const blockCount = 1 + Math.floor(Math.random() * 3);
                    const startBlockX = currentX + 50 + Math.random() * (w - 150);

                    for (let i = 0; i < blockCount; i++) {
                        let type = Math.random() < 0.3 ? 'question' : 'brick';
                        if (!starPlaced && (startBlockX + i * 40) > starX) {
                            type = 'question_star';
                            starPlaced = true;
                        }
                        this.blocks.push(new Block(startBlockX + i * 40, blockY, type));
                    }
                }

                currentX += w;
            }
        }

        // End Zone
        this.platforms.push({ x: currentX, y: groundY, w: this.width - currentX, h: 50, type: 'ground' });

        // Ensure Star Block
        if (!starPlaced) {
            this.blocks.push(new Block(currentX + 100, groundY - 150, 'question_star'));
        }

        // Bowser Boss
        if (this.config.type === 'grassland') {
            this.enemies.push(new Bowser(this.width - 800, groundY - 120));
        }
    }

    drawBackground(ctx, cameraX) {
        // Sky
        ctx.fillStyle = this.config.skyColor;
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        // Parallax Layer 1: Far Clouds (Moves slowly)
        ctx.save();
        ctx.translate(-cameraX * 0.2, 0);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
        for (let i = 0; i < this.width / 500; i++) {
            ctx.beginPath();
            ctx.arc(i * 500 + 100, 100, 40, 0, Math.PI * 2);
            ctx.arc(i * 500 + 140, 100, 50, 0, Math.PI * 2);
            ctx.arc(i * 500 + 180, 100, 40, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.restore();

        // Parallax Layer 2: Hills (Moves at 50% speed)
        ctx.save();
        ctx.translate(-cameraX * 0.5, 0);
        this.hills.forEach(h => {
            if (h.x + h.w > cameraX * 0.5 && h.x < cameraX * 0.5 + canvas.width) {
                ctx.fillStyle = '#228B22';
                ctx.beginPath();
                ctx.arc(h.x + h.w / 2, h.y, h.w / 2, Math.PI, 0);
                ctx.fill();
            }
        });
        ctx.restore();

        // Main Layer
        ctx.save();
        ctx.translate(-cameraX, 0);

        // Scenery (Trees/Cactus)
        this.scenery.forEach(s => {
            if (s.x > cameraX - 100 && s.x < cameraX + canvas.width + 100) {
                if (s.type === 'tree' || s.type === 'forest_tree') {
                    // Trunk
                    ctx.fillStyle = '#8B4513';
                    ctx.fillRect(s.x, s.y - 60, 20, 60);
                    // Leaves
                    ctx.fillStyle = '#006400';
                    ctx.beginPath();
                    ctx.arc(s.x + 10, s.y - 80, 40, 0, Math.PI * 2);
                    ctx.fill();
                } else if (s.type === 'cactus') {
                    ctx.fillStyle = '#2E8B57';
                    ctx.fillRect(s.x, s.y - 60, 20, 60);
                    ctx.fillRect(s.x - 15, s.y - 40, 15, 15);
                    ctx.fillRect(s.x + 20, s.y - 50, 15, 15);
                }
            }
        });

        // Platforms (Ground & Pillars)
        this.platforms.forEach(p => {
            if (p.x + p.w > cameraX && p.x < cameraX + canvas.width) {
                if (p.type === 'pillar') {
                    // Pillar Visuals
                    // Brown Trunk
                    ctx.fillStyle = '#8B4513'; // SaddleBrown
                    ctx.fillRect(p.x + 5, p.y + 30, p.w - 10, p.h - 30);
                    // Pattern
                    ctx.fillStyle = '#A0522D'; // Sienna
                    for (let i = 0; i < (p.h - 30) / 20; i++) {
                        ctx.fillRect(p.x + 15, p.y + 40 + i * 20, 10, 10);
                        ctx.fillRect(p.x + p.w - 25, p.y + 50 + i * 20, 10, 10);
                    }
                    // Green Top
                    ctx.fillStyle = '#228B22'; // Forest Green
                    ctx.fillRect(p.x, p.y, p.w, 30);
                    ctx.strokeStyle = 'black';
                    ctx.lineWidth = 2;
                    ctx.strokeRect(p.x, p.y, p.w, 30);

                } else {
                    // Ground Visuals
                    ctx.fillStyle = this.config.groundColor;
                    ctx.fillRect(p.x, p.y, p.w, p.h);
                    ctx.fillStyle = this.config.groundTopColor;
                    ctx.fillRect(p.x, p.y, p.w, 10);
                }
            }
        });

        // Blocks
        this.blocks.forEach(b => {
            if (b.x > cameraX - 100 && b.x < cameraX + canvas.width + 100) {
                b.draw(ctx);
            }
        });

        // Goal
        drawFlag(ctx, this.goal.x, this.goal.y);

        // Items
        this.items.forEach(i => i.draw(ctx));

        // Projectiles
        this.projectiles.forEach(p => p.draw(ctx));

        ctx.restore();
    }
}

// --- Entities ---

const player = {
    x: 100,
    y: 400,
    width: 40,
    height: 40,
    vx: 0,
    vy: 0,
    speed: 6,
    jumpPower: -12,
    gravity: 0.6,
    grounded: false,
    jumpCount: 0,
    maxJumps: 2,
    facingRight: true,
    hasFireFlower: false,
    canTripleJump: false,
    invincible: false,
    invincibleTimer: 0,
    hasWings: false,
    wingActive: false,
    wingTimer: 0,
    wingCooldown: 0,
    shootCooldown: 0,

    update: function () {
        // Horizontal
        if (keys.left) { this.vx = -this.speed; this.facingRight = false; }
        else if (keys.right) { this.vx = this.speed; this.facingRight = true; }
        else { this.vx = 0; }

        this.x += this.vx;

        // Boundaries
        if (this.x < 0) this.x = 0;
        if (this.x + this.width > currentLevel.width) this.x = currentLevel.width - this.width;

        // Horizontal Platform Collision (X-axis)
        currentLevel.platforms.forEach(p => {
            if (this.x < p.x + p.w && this.x + this.width > p.x &&
                this.y < p.y + p.h && this.y + this.height > p.y) {

                if (this.vx > 0) {
                    this.x = p.x - this.width;
                } else if (this.vx < 0) {
                    this.x = p.x + p.w;
                }
                this.vx = 0;
            }
        });

        // Vertical
        if (this.wingActive) {
            // Flight Logic
            if (keys.up) {
                this.vy -= 1.0; // Fly up
                if (this.vy < -8) this.vy = -8;
            } else {
                this.vy += 0.3; // Gentle gravity
            }

            this.wingTimer--;
            if (this.wingTimer <= 0) {
                this.wingActive = false;
                this.wingCooldown = 1800; // 30 seconds
            }
        } else {
            // Normal Gravity
            this.vy += this.gravity;
        }

        this.y += this.vy;

        this.grounded = false;

        // Death if falling into pit
        if (this.y > canvas.height + 100) {
            lives = 0; // Lose all lives
            gameOver();
            return;
        }



        // Platform Collision
        currentLevel.platforms.forEach(p => {
            if (this.vy >= 0 &&
                this.x + this.width > p.x &&
                this.x < p.x + p.w &&
                this.y + this.height >= p.y &&
                this.y + this.height <= p.y + p.h + this.vy) {

                this.y = p.y - this.height;
                this.vy = 0;
                this.grounded = true;
                this.jumpCount = 0;
            }
        });

        // Moving Platform Collision
        currentLevel.movingPlatforms.forEach(p => {
            if (this.vy >= 0 &&
                this.x + this.width > p.x &&
                this.x < p.x + p.w &&
                this.y + this.height >= p.y &&
                this.y + this.height <= p.y + p.h + this.vy) {

                this.y = p.y - this.height;
                this.vy = 0;
                this.grounded = true;
                this.jumpCount = 0;
                // Move with platform
                this.x += p.speed * p.direction;
            }
        });

        // Block Collision
        currentLevel.blocks.forEach(b => {
            if (this.x < b.x + b.w && this.x + this.width > b.x &&
                this.y < b.y + b.h && this.y + this.height > b.y) {

                const dx = (this.x + this.width / 2) - (b.x + b.w / 2);
                const dy = (this.y + this.height / 2) - (b.y + b.h / 2);
                const width = (this.width + b.w) / 2;
                const height = (this.height + b.h) / 2;
                const crossWidth = width * dy;
                const crossHeight = height * dx;

                if (Math.abs(dx) <= width && Math.abs(dy) <= height) {
                    if (crossWidth > crossHeight) {
                        if (crossWidth > -crossHeight) {
                            // Bottom
                            this.y = b.y + b.h;
                            this.vy = 0;
                            b.hit();
                        } else {
                            // Left
                            this.x = b.x - this.width;
                            this.vx = 0;
                        }
                    } else {
                        if (crossWidth > -crossHeight) {
                            // Right
                            this.x = b.x + b.w;
                            this.vx = 0;
                        } else {
                            // Top
                            this.y = b.y - this.height;
                            this.vy = 0;
                            this.grounded = true;
                            this.jumpCount = 0;
                        }
                    }
                }
            }
        });

        // Invincibility
        if (this.invincible) {
            this.invincibleTimer--;
            if (this.invincibleTimer <= 0) {
                this.invincible = false;
            }
        }

        // Cooldown
        if (this.wingCooldown > 0) this.wingCooldown--;
        if (this.shootCooldown > 0) this.shootCooldown--;
    },

    jump: function () {
        if (this.wingActive) return; // No jump in flight

        if (this.jumpCount < this.maxJumps) {
            if (this.canTripleJump && this.jumpCount === 0) {
                this.vy = this.jumpPower * 1.5;
                audioSys.playJump(true);
                this.canTripleJump = false;
            } else {
                this.vy = this.jumpPower;
                audioSys.playJump(false);
            }
            this.jumpCount++;
            return true;
        }
        return false;
    },

    shoot: function () {
        if (this.hasFireFlower && this.shootCooldown <= 0) {
            const vx = this.facingRight ? 10 : -10;
            currentLevel.projectiles.push(new Fireball(this.x + this.width / 2, this.y + 10, vx));
            audioSys.playShoot();
            this.shootCooldown = 60; // 1 second at 60fps
        }
    },

    draw: function () {
        drawMario(ctx, this.x, this.y, this.width, this.height, this.facingRight, this.hasFireFlower, this.invincible, this.wingActive);
    }
};

class Block {
    constructor(x, y, type) {
        this.x = x;
        this.y = y;
        this.w = 40;
        this.h = 40;
        this.type = type;
        this.active = true;
    }

    hit() {
        if (!this.active) return;

        if (this.type === 'question' || this.type === 'question_star') {
            const isStar = this.type === 'question_star';
            this.type = 'empty';

            if (isStar) {
                currentLevel.items.push(new Item(this.x, this.y - 40, 'star'));
            } else {
                const rand = Math.random();
                if (rand < 0.7) {
                    currentLevel.items.push(new Item(this.x, this.y - 40, 'coin'));
                } else {
                    currentLevel.items.push(new Item(this.x, this.y - 40, 'fireflower'));
                }
            }
            audioSys.playPowerUp();
        } else if (this.type === 'brick') {
            // Bump
        }
    }

    draw(ctx) {
        if (this.type === 'question' || this.type === 'question_star') {
            // Gold Background
            ctx.fillStyle = '#FFD700';
            ctx.fillRect(this.x, this.y, this.w, this.h);
            // Orange Dots (Corners)
            ctx.fillStyle = '#FFA500';
            ctx.fillRect(this.x + 3, this.y + 3, 3, 3);
            ctx.fillRect(this.x + 34, this.y + 3, 3, 3);
            ctx.fillRect(this.x + 3, this.y + 34, 3, 3);
            ctx.fillRect(this.x + 34, this.y + 34, 3, 3);
            // Question Mark
            ctx.fillStyle = 'black';
            ctx.font = 'bold 24px monospace';
            ctx.fillText('?', this.x + 13, this.y + 28);
            // Border
            ctx.strokeStyle = '#B8860B';
            ctx.lineWidth = 2;
            ctx.strokeRect(this.x, this.y, this.w, this.h);

        } else if (this.type === 'brick') {
            // Brick Color
            ctx.fillStyle = '#B22222';
            ctx.fillRect(this.x, this.y, this.w, this.h);
            // Mortar Lines (Black)
            ctx.fillStyle = 'black';
            // Horizontal lines
            ctx.fillRect(this.x, this.y + 9, this.w, 2);
            ctx.fillRect(this.x, this.y + 19, this.w, 2);
            ctx.fillRect(this.x, this.y + 29, this.w, 2);
            // Vertical lines (staggered)
            ctx.fillRect(this.x + 19, this.y, 2, 9);
            ctx.fillRect(this.x + 9, this.y + 11, 2, 8);
            ctx.fillRect(this.x + 29, this.y + 11, 2, 8);
            ctx.fillRect(this.x + 19, this.y + 21, 2, 8);
            ctx.fillRect(this.x + 9, this.y + 31, 2, 9);
            ctx.fillRect(this.x + 29, this.y + 31, 2, 9);

        } else {
            // Empty/Used Block
            ctx.fillStyle = '#654321';
            ctx.fillRect(this.x, this.y, this.w, this.h);
            ctx.strokeStyle = 'black';
            ctx.lineWidth = 1;
            ctx.strokeRect(this.x, this.y, this.w, this.h);
        }
    }
}

class Item {
    constructor(x, y, type) {
        this.x = x;
        this.y = y;
        this.w = 30;
        this.h = 30;
        this.type = type;
        this.vx = type === 'star' ? 3 : 0;
        this.vy = -5;
        this.grounded = false;
        if (type === 'coin') {
            this.vy = -8;
            this.vx = 0;
        }
    }

    update() {
        this.vy += 0.5;
        this.y += this.vy;
        this.x += this.vx;

        if (this.y + this.h > canvas.height - 50) {
            this.y = canvas.height - 50 - this.h;
            this.vy = this.type === 'star' ? -8 : 0;
            this.grounded = true;
        }

        currentLevel.platforms.forEach(p => {
            if (this.y + this.h > p.y && this.y + this.h < p.y + p.h + 10 && this.x > p.x && this.x < p.x + p.w) {
                this.y = p.y - this.h;
                this.vy = this.type === 'star' ? -8 : 0;
            }
        });
    }

    draw(ctx) {
        if (this.type === 'fireflower') {
            ctx.fillStyle = 'green'; ctx.fillRect(this.x + 12, this.y + 15, 6, 15);
            ctx.fillStyle = 'orange'; ctx.beginPath(); ctx.arc(this.x + 15, this.y + 10, 10, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = 'red'; ctx.beginPath(); ctx.arc(this.x + 15, this.y + 10, 5, 0, Math.PI * 2); ctx.fill();
        } else if (this.type === 'star') {
            ctx.fillStyle = '#FFFF00';
            ctx.beginPath(); ctx.arc(this.x + 15, this.y + 15, 15, 0, Math.PI * 2); ctx.fill();
        } else if (this.type === 'coin') {
            ctx.fillStyle = '#FFD700';
            ctx.beginPath(); ctx.ellipse(this.x + 15, this.y + 15, 10, 15, 0, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#FFA500'; ctx.font = '20px Arial'; ctx.fillText('$', this.x + 8, this.y + 22);
        }
    }
}

class Fireball {
    constructor(x, y, vx) {
        this.x = x; this.y = y; this.w = 15; this.h = 15; this.vx = vx; this.vy = 0; this.active = true;
    }
    update() {
        this.x += this.vx; this.vy += 0.5; this.y += this.vy;
        if (this.y + this.h > canvas.height - 50) { this.y = canvas.height - 50 - this.h; this.vy = -8; }
        if (this.x < cameraX || this.x > cameraX + canvas.width) this.active = false;
    }
    draw(ctx) {
        ctx.fillStyle = 'orange'; ctx.beginPath(); ctx.arc(this.x + 7, this.y + 7, 7, 0, Math.PI * 2); ctx.fill();
    }
}

class Enemy {
    constructor(x, y, type) {
        this.x = x; this.y = y;
        this.width = type === 'bear' ? 60 : 40;
        this.height = type === 'bear' ? 50 : 30;
        this.vx = type === 'bear' ? -1.5 : -2;
        this.vy = 0; this.gravity = 0.6; this.alive = true; this.type = type; this.grounded = false;
    }
    update() {
        // Horizontal Movement
        this.x += this.vx;

        // Horizontal Collision (Walls/Pipes)
        currentLevel.platforms.forEach(p => {
            if (this.x < p.x + p.w && this.x + this.width > p.x &&
                this.y < p.y + p.h && this.y + this.height > p.y) {

                // Hit side
                if (this.vx > 0) { // Moving Right
                    this.x = p.x - this.width;
                    this.vx *= -1;
                } else if (this.vx < 0) { // Moving Left
                    this.x = p.x + p.w;
                    this.vx *= -1;
                }
            }
        });

        // Vertical Movement
        this.vy += this.gravity;
        this.y += this.vy;
        this.grounded = false;

        // Platform collision (Vertical)
        currentLevel.platforms.forEach(p => {
            // STRICTER CHECK: Only snap if feet are near the top (within 15px + velocity)
            // This prevents snapping to top when walking into the side (teleport bug)
            if (this.vy >= 0 &&
                this.x + this.width > p.x && this.x < p.x + p.w &&
                this.y + this.height >= p.y &&
                this.y + this.height <= p.y + this.vy + 15) {

                this.y = p.y - this.height;
                this.vy = 0;
                this.grounded = true;
            }
        });

        // Death if falling
        if (this.y > canvas.height + 100) {
            this.alive = false;
        }

        // Ledge Detection (Turn at pits)
        if (this.grounded) {
            const lookAheadDist = 20;
            const lookX = this.vx > 0 ? this.x + this.width + lookAheadDist : this.x - lookAheadDist;
            const checkY = this.y + this.height + 5; // Check slightly below feet

            let groundAhead = false;

            // Check if platform exists ahead
            currentLevel.platforms.forEach(p => {
                if (lookX >= p.x && lookX <= p.x + p.w &&
                    checkY >= p.y && checkY <= p.y + p.h) { // Check if point is inside platform
                    groundAhead = true;
                }
            });

            if (!groundAhead) {
                this.vx *= -1;
                // Push back slightly to avoid getting stuck on edge
                if (this.vx > 0) this.x += 2; else this.x -= 2;
            }
        }

        // World boundaries
        if (this.x <= 0) {
            this.x = 0;
            this.vx *= -1;
        }
        if (this.x + this.width >= currentLevel.width) {
            this.x = currentLevel.width - this.width;
            this.vx *= -1;
        }
    }
    draw() {
        if (!this.alive) return;
        if (this.type === 'turtle') drawTurtle(ctx, this.x, this.y, this.width, this.height, this.vx > 0);
        if (this.type === 'crab') drawCrab(ctx, this.x, this.y, this.width, this.height, this.vx > 0);
        if (this.type === 'bear') drawBear(ctx, this.x, this.y, this.width, this.height, this.vx > 0);
    }
}

// MovingPlatform Class - platforms that move left and right
class MovingPlatform {
    constructor(x, y, w, h, speed, range) {
        this.x = x;
        this.y = y;
        this.w = w;
        this.h = h;
        this.speed = speed || 2;
        this.range = range || 200; // How far it moves from start
        this.startX = x;
        this.direction = 1; // 1 = right, -1 = left
        this.isMoving = true;
    }

    update() {
        if (!this.isMoving) return;

        this.x += this.speed * this.direction;

        // Reverse direction at boundaries
        if (this.x >= this.startX + this.range) {
            this.x = this.startX + this.range;
            this.direction = -1;
        } else if (this.x <= this.startX - this.range) {
            this.x = this.startX - this.range;
            this.direction = 1;
        }
    }

    draw(ctx) {
        // Orange platform like in Super Mario
        ctx.fillStyle = '#FF8C00';
        ctx.fillRect(this.x, this.y, this.w, this.h);

        // Add some detail - dots
        ctx.fillStyle = '#FFA500';
        for (let i = 10; i < this.w - 10; i += 20) {
            ctx.fillRect(this.x + i, this.y + 5, 8, 8);
        }

        // Border
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 2;
        ctx.strokeRect(this.x, this.y, this.w, this.h);
    }
}

// Bowser Boss Class
class Bowser {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.w = 100; // 2.5x larger than player (40 * 2.5)
        this.h = 100;
        this.hp = 3;
        this.alive = true;
        this.facingRight = false;
        this.fireTimer = 0;
        this.jumpTimer = 0;
        this.vy = 0;
        this.grounded = false;

        // Random movement AI
        this.behaviorTimer = 480; // 8 seconds initial wait (60fps * 8)
        this.currentBehavior = 'idle'; // 'idle', 'walkLeft', 'walkRight'
        this.moveSpeed = 2;
    }

    update() {
        if (!this.alive) return;

        // Random movement AI
        this.behaviorTimer--;
        if (this.behaviorTimer <= 0) {
            // Pick random behavior
            const behaviors = ['idle', 'walkLeft', 'walkRight'];
            this.currentBehavior = behaviors[Math.floor(Math.random() * behaviors.length)];

            // Random duration: 1-8 seconds (60-480 frames)
            this.behaviorTimer = Math.floor(Math.random() * 420) + 60;
        }

        // Apply current behavior
        if (this.currentBehavior === 'walkLeft') {
            this.x -= this.moveSpeed;
            this.facingRight = false;
        } else if (this.currentBehavior === 'walkRight') {
            this.x += this.moveSpeed;
            this.facingRight = true;
        }
        // 'idle' does nothing

        // Level boundary check - don't walk off screen
        const levelLeftBound = 0;
        const levelRightBound = currentLevel.width - this.w;

        if (this.x <= levelLeftBound) {
            this.x = levelLeftBound;
            // Force change direction to right
            this.currentBehavior = 'walkRight';
            this.facingRight = true;
            // Reset timer to change direction after 8 seconds
            this.behaviorTimer = 480; // 8 seconds
        } else if (this.x >= levelRightBound) {
            this.x = levelRightBound;
            // Force change direction to left
            this.currentBehavior = 'walkLeft';
            this.facingRight = false;
            // Reset timer to change direction after 8 seconds
            this.behaviorTimer = 480; // 8 seconds
        }

        // Gravity
        this.vy += 0.6;
        this.y += this.vy;

        // Ground collision
        if (this.y + this.h > canvas.height - 50) {
            this.y = canvas.height - 50 - this.h;
            this.vy = 0;
            this.grounded = true;
        }

        // AI: Jump occasionally
        this.jumpTimer++;
        if (this.jumpTimer > 120 && this.grounded) {
            this.vy = -10;
            this.grounded = false;
            this.jumpTimer = 0;
        }

        // AI: Shoot fire
        this.fireTimer++;
        if (this.fireTimer > 180) {
            const vx = this.facingRight ? 7 : -7;
            const fireX = this.facingRight ? this.x + this.w : this.x;
            const fireY = this.y + 40;
            currentLevel.projectiles.push(new BowserFire(fireX, fireY, vx));
            this.fireTimer = 0;
        }
    }

    draw() {
        if (!this.alive) return;

        const palette = PALETTES['bowser'];
        const frame = BOWSER_IDLE;
        const h = frame.length;
        const w = frame[0].length;
        const pixelSize = this.w / w;

        ctx.save();
        if (!this.facingRight) {
            ctx.translate(this.x + this.w, this.y);
            ctx.scale(-1, 1);
            for (let r = 0; r < h; r++) {
                for (let c = 0; c < w; c++) {
                    const pixel = frame[r][c];
                    if (pixel !== 0 && palette[pixel]) {
                        ctx.fillStyle = palette[pixel];
                        ctx.fillRect(c * pixelSize, r * pixelSize, pixelSize, pixelSize);
                    }
                }
            }
        } else {
            ctx.translate(this.x, this.y);
            for (let r = 0; r < h; r++) {
                for (let c = 0; c < w; c++) {
                    const pixel = frame[r][c];
                    if (pixel !== 0 && palette[pixel]) {
                        ctx.fillStyle = palette[pixel];
                        ctx.fillRect(c * pixelSize, r * pixelSize, pixelSize, pixelSize);
                    }
                }
            }
        }
        ctx.restore();
    }
}

// Bowser Fire Projectile
class BowserFire {
    constructor(x, y, vx) {
        this.x = x;
        this.y = y;
        this.w = 40;
        this.h = 20;
        this.vx = vx;
        this.active = true;
        this.isBowserFire = true;
    }

    update() {
        this.x += this.vx;
        if (this.x < cameraX - 100 || this.x > cameraX + canvas.width + 100) {
            this.active = false;
        }
    }

    draw() {
        ctx.fillStyle = '#FF4500';
        ctx.beginPath();
        ctx.ellipse(this.x + this.w / 2, this.y + this.h / 2, this.w / 2, this.h / 2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFFF00';
        ctx.beginPath();
        ctx.ellipse(this.x + this.w / 2 - 5, this.y + this.h / 2, this.w / 4, this.h / 4, 0, 0, Math.PI * 2);
        ctx.fill();
    }
}


function updateUI() {
    document.getElementById('score').innerText = '🏆 ' + score;
    document.getElementById('coins').innerText = '🪙 ' + coins;

    let hearts = '';
    for (let i = 0; i < lives; i++) {
        hearts += '❤️';
    }
    document.getElementById('lives').innerText = hearts;
}

function drawMario(ctx, x, y, w, h, facingRight, hasFireFlower, invincible, wingActive, skin = null) {
    const activeSkin = skin || currentSkin;
    const palette = PALETTES[activeSkin] || PALETTES['raba'];

    // Handle Fire Flower Palette Swap (White/Red)
    let currentPalette = { ...palette };
    if (hasFireFlower && activeSkin !== 'yoshi' && activeSkin !== 'diddy' && activeSkin !== 'dk') {
        currentPalette[1] = '#FFFFFF'; // Primary -> White
        currentPalette[3] = '#FF0000'; // Secondary -> Red
    }

    // Handle Invincibility (Rainbow)
    if (invincible) {
        const colors = ['#FF0000', '#FF7F00', '#FFFF00', '#00FF00', '#0000FF', '#4B0082', '#9400D3'];
        const colorIndex = Math.floor(Date.now() / 50) % colors.length;
        currentPalette[1] = colors[colorIndex];
        currentPalette[3] = colors[(colorIndex + 1) % colors.length];
    }

    // Select Sprite
    const isMoving = (typeof player !== 'undefined' && Math.abs(player.vx) > 0.5) || (skin !== null && false); // Preview is idle
    const spriteSet = sprites[activeSkin] || sprites['raba'];
    const sprite = isMoving ? spriteSet.run : spriteSet.idle;

    // Update Animation (only for main player)
    if (skin === null) sprite.update();

    // Draw
    // Mario/Luigi/Diddy/Toad/Yoshi are 16x16, DK is 20x20, others are 8x8
    let gridSize;
    if (activeSkin === 'raba' || activeSkin === 'luigi' || activeSkin === 'diddy' || activeSkin === 'toad' || activeSkin === 'yoshi') {
        gridSize = 16;
    } else if (activeSkin === 'dk') {
        gridSize = 20;
    } else {
        gridSize = 8;
    }
    const pixelSize = w / gridSize;

    sprite.draw(ctx, x, y, pixelSize, facingRight, currentPalette);

    // Wings
    if (wingActive || (typeof player !== 'undefined' && player.hasWings)) {
        drawWings(ctx, x, y, w, facingRight);
    }
}

function drawWings(ctx, x, y, w, facingRight) {
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 1;
    const wingX = facingRight ? x + 5 : x + w - 5;
    const wingDir = facingRight ? -1 : 1;
    ctx.beginPath();
    ctx.moveTo(wingX, y + 20);
    ctx.lineTo(wingX + (15 * wingDir), y + 5);
    ctx.lineTo(wingX + (20 * wingDir), y + 15);
    ctx.lineTo(wingX + (10 * wingDir), y + 25);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
}

function drawTurtle(ctx, x, y, w, h, facingRight) {
    // Modern Pixel Art Turtle
    const p = 5; // Pixel size
    // Shell
    ctx.fillStyle = '#008000';
    ctx.fillRect(x + 5, y + 10, w - 10, h - 15);
    // Shell Pattern
    ctx.fillStyle = '#006400';
    ctx.fillRect(x + 15, y + 15, 10, 10);

    // Head
    ctx.fillStyle = '#90ee90';
    const headX = facingRight ? x + w - 10 : x - 5;
    ctx.fillRect(headX, y + 5, 15, 15);

    // Eye
    ctx.fillStyle = 'black';
    const eyeX = facingRight ? headX + 10 : headX + 2;
    ctx.fillRect(eyeX, y + 8, 3, 3);

    // Legs
    ctx.fillStyle = '#90ee90';
    ctx.fillRect(x + 5, y + h - 5, 10, 5);
    ctx.fillRect(x + w - 15, y + h - 5, 10, 5);
}

function drawCrab(ctx, x, y, w, h, facingRight) {
    // Modern Pixel Art Crab
    ctx.fillStyle = '#FF4500';
    ctx.fillRect(x + 5, y + 10, w - 10, h - 15); // Body

    // Claws
    ctx.fillStyle = '#8B0000';
    ctx.fillRect(x, y, 10, 10);
    ctx.fillRect(x + w - 10, y, 10, 10);

    // Eyes
    ctx.fillStyle = 'white';
    ctx.fillRect(x + 10, y - 5, 5, 5);
    ctx.fillRect(x + w - 15, y - 5, 5, 5);
    ctx.fillStyle = 'black';
    ctx.fillRect(x + 12, y - 3, 2, 2);
    ctx.fillRect(x + w - 13, y - 3, 2, 2);

    // Legs
    ctx.fillStyle = '#FF4500';
    ctx.fillRect(x, y + h - 5, 5, 5);
    ctx.fillRect(x + 10, y + h - 5, 5, 5);
    ctx.fillRect(x + w - 15, y + h - 5, 5, 5);
    ctx.fillRect(x + w - 5, y + h - 5, 5, 5);
}

function drawBear(ctx, x, y, w, h, facingRight) {
    // Modern Pixel Art Bear
    ctx.fillStyle = '#4A3728'; // Dark Brown
    ctx.fillRect(x, y + 10, w, h - 10); // Body

    // Texture (Fur)
    ctx.fillStyle = '#5D4037';
    ctx.fillRect(x + 10, y + 20, 5, 5);
    ctx.fillRect(x + 30, y + 30, 5, 5);
    ctx.fillRect(x + 50, y + 15, 5, 5);

    // Head
    ctx.fillStyle = '#4A3728';
    const headX = facingRight ? x + w - 20 : x;
    ctx.fillRect(headX, y, 20, 20);

    // Ears
    ctx.fillStyle = '#3E2723';
    ctx.fillRect(headX, y - 5, 5, 5);
    ctx.fillRect(headX + 15, y - 5, 5, 5);

    // Eye
    ctx.fillStyle = 'black';
    const eyeX = facingRight ? headX + 12 : headX + 4;
    ctx.fillRect(eyeX, y + 5, 3, 3);

    // Snout
    ctx.fillStyle = '#D7CCC8';
    const snoutX = facingRight ? headX + 15 : headX;
    ctx.fillRect(snoutX, y + 10, 5, 5);
}

function drawShop(ctx, x, y) {
    ctx.fillStyle = '#8B4513'; // Wood
    ctx.fillRect(x, y, 150, 150);
    ctx.fillStyle = '#654321'; // Roof
    ctx.beginPath(); ctx.moveTo(x - 20, y); ctx.lineTo(x + 170, y); ctx.lineTo(x + 75, y - 80); ctx.fill();

    ctx.fillStyle = '#FFD700'; // Sign
    ctx.fillRect(x + 20, y + 20, 110, 40);
    ctx.fillStyle = 'black';
    ctx.font = '16px Arial';
    ctx.fillText('WINGS SHOP', x + 25, y + 45);
    ctx.font = '12px Arial';
    ctx.fillText('3 Coins', x + 55, y + 100);
    ctx.fillText('Press ENTER', x + 40, y + 120);
}

function drawTree(ctx, x, y) {
    ctx.fillStyle = '#8B4513'; ctx.fillRect(x, y - 60, 20, 60);
    ctx.fillStyle = '#228B22'; ctx.beginPath(); ctx.moveTo(x - 20, y - 60); ctx.lineTo(x + 40, y - 60); ctx.lineTo(x + 10, y - 140); ctx.fill();
}
function drawForestTree(ctx, x, y) {
    ctx.fillStyle = '#3E2723'; ctx.fillRect(x, y - 150, 30, 150);
    ctx.fillStyle = '#1B5E20'; ctx.beginPath(); ctx.moveTo(x - 40, y - 100); ctx.lineTo(x + 70, y - 100); ctx.lineTo(x + 15, y - 250); ctx.fill();
}
function drawCactus(ctx, x, y) {
    ctx.fillStyle = '#2E8B57'; ctx.fillRect(x, y - 60, 20, 60);
}
function drawFlag(ctx, x, y) {
    ctx.fillStyle = '#C0C0C0'; ctx.fillRect(x, y, 5, 150);
    ctx.fillStyle = '#FFD700'; ctx.beginPath(); ctx.arc(x + 2.5, y, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#FF0000'; ctx.beginPath(); ctx.moveTo(x + 5, y + 10); ctx.lineTo(x + 50, y + 30); ctx.lineTo(x + 5, y + 50); ctx.fill();
}

// --- Game Logic ---

function loadLevel(index) {
    console.log("loadLevel called with index", index);
    if (index >= LEVELS.length) {
        document.querySelector('#game-over-screen h1').innerText = "YOU WIN!";
        document.querySelector('#game-over-screen button').innerText = "Play Again";
        gameOver();
        return;
    }

    currentLevelIndex = index;
    currentLevel = new Level(LEVELS[index]);

    player.x = 100;
    player.y = 400;
    player.vx = 0;
    player.vy = 0;
    cameraX = 0;

    updateUI();
}

function showLevelTransition(nextIndex) {
    isTransitioning = true;
    audioSys.playWin();
    const screen = document.getElementById('level-transition-screen');
    screen.classList.remove('hidden');
    setTimeout(() => {
        screen.classList.add('hidden');
        isTransitioning = false;
        loadLevel(nextIndex);
    }, 3000);
}

function checkCollisions() {
    if (isTransitioning) return;

    // Items
    currentLevel.items.forEach(item => {
        item.update();
        if (player.x < item.x + item.w && player.x + player.width > item.x &&
            player.y < item.y + item.h && player.y + player.height > item.y) {

            if (item.type === 'fireflower') {
                player.hasFireFlower = true;
                audioSys.playPowerUp();
            } else if (item.type === 'star') {
                player.invincible = true;
                player.invincibleTimer = 600;
            } else if (item.type === 'coin') {
                score += 50;
                coins++;
                audioSys.playCoin();
            }
            currentLevel.items = currentLevel.items.filter(i => i !== item);
            updateUI();
        }
    });

    // Projectiles
    currentLevel.projectiles.forEach(p => {
        p.update();

        // Bowser Fire vs Player
        if (p.isBowserFire && p.active) {
            if (player.x < p.x + p.w && player.x + player.width > p.x &&
                player.y < p.y + p.h && player.y + player.height > p.y) {
                if (!player.invincible) {
                    takeDamage();
                    p.active = false;
                }
            }
        }

        // Player Fireball vs Enemies (not Bowser fire)
        if (!p.isBowserFire) {
            currentLevel.enemies.forEach(e => {
                if (e.alive && p.active &&
                    p.x < e.x + e.width && p.x + p.w > e.x &&
                    p.y < e.y + e.height && p.y + p.h > e.y) {

                    e.alive = false;
                    p.active = false;
                    score += 100;
                    audioSys.playEnemyDeath();

                    // Juice
                    screenShake = 10;
                    for (let i = 0; i < 10; i++) {
                        particles.push(new Particle(e.x + e.width / 2, e.y + e.height / 2, '#FF0000', (Math.random() - 0.5) * 5, (Math.random() - 0.5) * 5, 30));
                    }
                    floatingTexts.push(new FloatingText(e.x, e.y, "100", "#FFFF00"));

                    if (currentLevelIndex >= 2) player.canTripleJump = true;
                    updateUI();
                }
            });
        }
    });
    currentLevel.projectiles = currentLevel.projectiles.filter(p => p.active);

    // Enemies
    currentLevel.enemies.forEach(enemy => {
        if (!enemy.alive) return;

        // Bowser Boss Logic
        if (enemy instanceof Bowser) {
            if (player.x < enemy.x + enemy.w && player.x + player.width > enemy.x &&
                player.y < enemy.y + enemy.h && player.y + player.height > enemy.y) {

                // Head stomp (top 30% of Bowser)
                if (player.vy > 0 && player.y + player.height < enemy.y + enemy.h * 0.3) {
                    player.vy = -12;
                    enemy.hp--;
                    audioSys.playStomp();
                    screenShake = 15;
                    for (let i = 0; i < 15; i++) {
                        particles.push(new Particle(enemy.x + enemy.w / 2, enemy.y + 20, '#FF0000', (Math.random() - 0.5) * 8, (Math.random() - 0.5) * 8, 40));
                    }

                    if (enemy.hp <= 0) {
                        enemy.alive = false;
                        score += 5000;
                        audioSys.playEnemyDeath();
                        floatingTexts.push(new FloatingText(enemy.x, enemy.y, "BOWSER DEFEATED!", "#FFD700"));
                    }
                } else {
                    // Body damage
                    if (!player.invincible) {
                        takeDamage();
                    }
                }
            }
            return; // Skip standard enemy processing
        }

        if (player.x < enemy.x + enemy.width &&
            player.x + player.width > enemy.x &&
            player.y < enemy.y + enemy.height &&
            player.y + player.height > enemy.y) {

            if (player.invincible) {
                enemy.alive = false;
                score += 100;
                audioSys.playEnemyDeath();

                // Juice
                screenShake = 10;
                for (let i = 0; i < 10; i++) {
                    particles.push(new Particle(enemy.x + enemy.width / 2, enemy.y + enemy.height / 2, '#FF0000', (Math.random() - 0.5) * 5, (Math.random() - 0.5) * 5, 30));
                }
                floatingTexts.push(new FloatingText(enemy.x, enemy.y, "100", "#FFFF00"));

                updateUI();
            } else if (player.vy > 0 && player.y + player.height - player.vy <= enemy.y + enemy.height / 2 + 10) {
                enemy.alive = false;
                player.vy = -8;
                score += 100;
                updateUI();
                audioSys.playEnemyDeath();

                // Juice
                screenShake = 5;
                for (let i = 0; i < 5; i++) {
                    particles.push(new Particle(enemy.x + enemy.width / 2, enemy.y + enemy.height / 2, '#555', (Math.random() - 0.5) * 3, (Math.random() - 0.5) * 3, 20));
                }
                floatingTexts.push(new FloatingText(enemy.x, enemy.y, "100", "#FFFFFF"));

                if (currentLevelIndex >= 2) player.canTripleJump = true;
            } else {
                if (player.hasFireFlower) {
                    player.hasFireFlower = false;
                    player.invincible = true;
                    player.invincibleTimer = 120; // 2 seconds invincibility
                    audioSys.playDeath(); // Use death sound as "hurt" sound for now, or add a specific one
                    screenShake = 20; // Big shake on hurt
                    updateUI();
                } else {
                    takeDamage();
                }
            }
        }
    });

    // Goal
    const g = currentLevel.goal;

    // Check if Bowser is alive (Level 1 only)
    let bowserAlive = false;
    if (currentLevelIndex === 0) {
        bowserAlive = currentLevel.enemies.some(e => e instanceof Bowser && e.alive);
    }

    if (player.x < g.x + g.w &&
        player.x + player.width > g.x &&
        player.y < g.y + g.h &&
        player.y + player.height > g.y) {

        if (bowserAlive) {
            // Block goal with message
            if (Math.random() < 0.02) {
                floatingTexts.push(new FloatingText(player.x, player.y - 50, "Defeat Bowser first!", "#FF0000"));
            }
        } else {
            showLevelTransition(currentLevelIndex + 1);
        }
    }
}

function takeDamage() {
    if (player.invincible) return;

    lives--;
    updateUI();
    audioSys.playDeath();
    player.x = Math.max(0, player.x - 100);
    player.y = 400;
    player.vy = 0;
    if (lives <= 0) {
        gameOver();
    }
}

function gameOver() {
    gameRunning = false;
    document.getElementById('game-over-screen').classList.remove('hidden');
    audioSys.playDeath();
}

function resetGame() {
    lives = 3;
    score = 0;
    coins = 0;
    player.hasWings = false;
    gameRunning = true;
    document.getElementById('game-over-screen').classList.add('hidden');
    loadLevel(0);
    loop();
}

// Main Loop
// Main Loop
// Main Loop
function loop() {
    if (!gameRunning) return;

    // Day/Night Cycle - DISABLED (always daytime)
    // gameTime = (gameTime + 1) % 24000;
    const isNight = false;

    // Screen Shake Decay
    if (screenShake > 0) {
        screenShake *= 0.9;
        if (screenShake < 0.5) screenShake = 0;
    }

    if (!isTransitioning) {
        // Update Camera
        cameraX = player.x - canvas.width / 2;
        if (cameraX < 0) cameraX = 0;
        if (cameraX > currentLevel.width - canvas.width) cameraX = currentLevel.width - canvas.width;

        // Update Entities
        player.update();
        currentLevel.enemies.forEach(enemy => {
            if (enemy.x > cameraX - 100 && enemy.x < cameraX + canvas.width + 100) {
                enemy.update();
            }
        });
        // Update Moving Platforms
        currentLevel.movingPlatforms.forEach(p => p.update());
        // Update Particles
        particles.forEach(p => p.update());
        particles = particles.filter(p => p.life > 0);
        // Update Floating Texts
        floatingTexts.forEach(t => t.update());
        floatingTexts = floatingTexts.filter(t => t.life > 0);
        // Collisions
        checkCollisions();
        if (player.wingActive || player.hasWings) updateUI(); // timer UI
    }

    // Clear Canvas
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Draw Background
    currentLevel.drawBackground(ctx, cameraX);

    // Draw Scene with Camera Shake
    ctx.save();
    ctx.translate(-cameraX + ((Math.random() - 0.5) * screenShake), ((Math.random() - 0.5) * screenShake));

    // Draw Player
    player.draw();

    // Draw Enemies
    currentLevel.enemies.forEach(enemy => {
        if (enemy.x > cameraX - 100 && enemy.x < cameraX + canvas.width + 100) {
            enemy.draw();
        }
    });

    // Draw Moving Platforms
    currentLevel.movingPlatforms.forEach(p => p.draw(ctx));

    // Draw Particles
    particles.forEach(p => p.draw(ctx));

    // Draw Floating Texts
    floatingTexts.forEach(t => t.draw(ctx));

    // Level Progress Bar
    const progress = Math.min(1, player.x / (currentLevel.width - canvas.width));
    ctx.fillStyle = '#00FF00';
    ctx.fillRect(0, 0, canvas.width * progress, 5);

    ctx.restore();

    // Night Overlay
    if (isNight) {
        const darkness = Math.min(0.6, (gameTime - 12000) / 2000);
        ctx.fillStyle = `rgba(0, 0, 0, ${darkness})`;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        // Player glow
        const playerScreenX = player.x - cameraX + player.width / 2;
        const playerScreenY = player.y + player.height / 2;
        const gradient = ctx.createRadialGradient(playerScreenX, playerScreenY, 20, playerScreenX, playerScreenY, 150);
        gradient.addColorStop(0, 'rgba(255, 255, 200, 0.1)');
        gradient.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
    }

    // Request next frame
    requestAnimationFrame(loop);
}





try {
    loadLevel(0);
    loop();
} catch (e) {
    console.error(e);
    window.onerror(e.message, 'game.js', 'N/A', 'N/A', e);
}

// --- END OF FILE ---
