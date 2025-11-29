// COMPLETE Enemy.update() method with HORIZONTAL collision to prevent pipe-climbing

update() {
    // Move horizontally
    this.x += this.vx;

    // HORIZONTAL Collision - Check BEFORE vertical movement
    currentLevel.platforms.forEach(p => {
        // Check if enemy is overlapping with platform horizontally
        if (this.x < p.x + p.w && this.x + this.width > p.x &&
            this.y < p.y + p.h && this.y + this.height > p.y) {

            // Enemy hit the SIDE of platform/pipe - STOP and TURN
            if (this.vx > 0) { // Moving right, hit left side of platform
                this.x = p.x - this.width;
                this.vx *= -1; // Turn around
            } else if (this.vx < 0) { // Moving left, hit right side of platform
                this.x = p.x + p.w;
                this.vx *= -1; // Turn around
            }
        }
    });

    // Apply gravity and move vertically
    this.vy += this.gravity;
    this.y += this.vy;
    this.grounded = false;

    // Ground collision
    if (this.y + this.height > canvas.height - 50) {
        this.y = canvas.height - 50 - this.height;
        this.vy = 0;
        this.grounded = true;
    }

    // VERTICAL Platform collision - Only for landing on TOP
    currentLevel.platforms.forEach(p => {
        if (this.vy >= 0 && this.x + this.width > p.x && this.x < p.x + p.w &&
            this.y + this.height >= p.y && this.y + this.height <= p.y + p.h + this.vy) {
            this.y = p.y - this.height;
            this.vy = 0;
            this.grounded = true;
        }
    });

    // Ledge Detection - Look ahead
    if (this.grounded) {
        const lookAheadDist = 20;
        const lookX = this.vx > 0 ? this.x + this.width + lookAheadDist : this.x - lookAheadDist;
        const checkY = this.y + this.height;

        let groundAhead = false;

        // Check main floor
        if (checkY >= canvas.height - 50) {
            groundAhead = true;
        }

        // Check platforms ahead
        currentLevel.platforms.forEach(p => {
            if (lookX >= p.x && lookX <= p.x + p.w &&
                Math.abs(checkY - p.y) < 20) {
                groundAhead = true;
            }
        });

        // If no ground ahead, turn around
        if (!groundAhead) {
            this.vx *= -1;
        }
    }

    // World boundaries
    if (this.x <= 0) {
        this.x = 1;
        this.vx *= -1;
    }
    if (this.x + this.width >= currentLevel.width) {
        this.x = currentLevel.width - this.width - 1;
        this.vx *= -1;
    }
}
