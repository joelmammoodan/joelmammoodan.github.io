/**
 * ASCIIChristmasBackground - Snowfall, Snowy Landscape & Interactive Santa Sleigh with Reindeers
 */
class ASCIIChristmasBackground extends ASCIIBackgroundBase {
    constructor(options = {}) {
        super(options);

        this.snowflakes = [];
        this.stars = [];
        this.sparkles = [];
        this.gifts = [];
        this.hillOffsets = [];

        this.hasPlayedGiftAudio = false;
        this.giftAudio = new Audio();
        const supportsOggOpus = this.giftAudio.canPlayType('audio/ogg; codecs="opus"');
        this.giftAudio.src = supportsOggOpus
            ? "images/santa-claus-flies-on-a-sleigh-through-the-sky.ogg"
            : "images/santa-claus-flies-on-a-sleigh-through-the-sky.mp3";
        this.giftAudio.volume = 1.0;

        // Interactive cursor tracking (same as cloudy_background.js)
        this.mousePos = { col: -100, row: -100 };
        this.lastMousePos = { col: -100, row: -100 };
        this.mouseSpeed = 0;
        this.hasUserInteractedMouse = false;

        // Interactive Sleigh & Reindeers State (mirrors UP house evasion & click logic)
        this.sleigh = {
            xCol: Math.floor(this.columns * 0.5),
            yRow: Math.floor(this.rows * 0.28),
            bobOffset: 0,
            tilt: 0,
            facing: 1, // 1 = right, -1 = left
            pitch: 0,  // -1 = up, 0 = level, 1 = down
            baseSpeedX: 0.025,
            baseSpeedY: 0.020
        };

        // Gyroscope / Device orientation tilt offsets
        this.gyroOffset = { x: 0, y: 0 };
        this.hasGyro = false;

        this.initSnow();
        this.initStars();
        this.initGround();

        // Bind interactive event handlers
        this.onPointerMove = this.handlePointerMove.bind(this);
        this.onPointerDown = this.handlePointerDown.bind(this);
        this.onDeviceOrientation = this.handleDeviceOrientation.bind(this);

        window.addEventListener("mousemove", this.onPointerMove, { passive: true });
        window.addEventListener("touchmove", this.onPointerMove, { passive: true });
        window.addEventListener("mousedown", this.onPointerDown, { passive: true });
        window.addEventListener("touchstart", this.onPointerDown, { passive: true });

        if (window.DeviceOrientationEvent && typeof DeviceOrientationEvent.requestPermission !== "function") {
            window.addEventListener("deviceorientation", this.onDeviceOrientation, { passive: true });
        }
    }

    handleDeviceOrientation(e) {
        if (e.gamma === null || e.beta === null) return;
        this.hasGyro = true;
        const maxTiltX = 12;
        const maxTiltY = 6;
        const gamma = Math.max(-45, Math.min(45, e.gamma));
        const beta = Math.max(-45, Math.min(45, e.beta - 45));
        this.gyroOffset.x = (gamma / 45) * maxTiltX;
        this.gyroOffset.y = (beta / 45) * maxTiltY;
    }

    handlePointerMove(e) {
        const clientX = e.touches ? e.touches[0].clientX : e.clientX;
        const clientY = e.touches ? e.touches[0].clientY : e.clientY;
        if (clientX === undefined || clientY === undefined) return;

        const newCol = Math.floor(clientX / this.characterWidth);
        const newRow = Math.floor(clientY / this.characterHeight);

        if (this.hasUserInteractedMouse) {
            const dx = newCol - this.lastMousePos.col;
            const dy = newRow - this.lastMousePos.row;
            const dist = Math.sqrt(dx * dx + dy * dy);
            this.mouseSpeed = Math.min(12, this.mouseSpeed * 0.6 + dist * 0.4);
        }

        this.lastMousePos.col = newCol;
        this.lastMousePos.row = newRow;
        this.mousePos.col = newCol;
        this.mousePos.row = newRow;
        this.hasUserInteractedMouse = true;
    }

    handlePointerDown(e) {
        if (window.DeviceOrientationEvent && typeof DeviceOrientationEvent.requestPermission === "function" && !this.hasGyro) {
            DeviceOrientationEvent.requestPermission().then(state => {
                if (state === "granted") {
                    window.addEventListener("deviceorientation", this.onDeviceOrientation, { passive: true });
                }
            }).catch(() => {});
        }

        const clientX = e.touches ? e.touches[0].clientX : e.clientX;
        const clientY = e.touches ? e.touches[0].clientY : e.clientY;
        const isTouch = !!e.touches || e.pointerType === "touch";

        const clickCol = Math.floor(clientX / this.characterWidth);
        const clickRow = Math.floor(clientY / this.characterHeight);

        // Track touch position as well for evasion
        this.hasUserInteractedMouse = true;
        this.mousePos.col = clickCol;
        this.mousePos.row = clickRow;
        this.mouseSpeed = 4.0; // trigger immediate evasion impulse

        const rootCol = Math.floor(this.sleigh.xCol);
        const rootRow = Math.floor(this.sleigh.yRow + this.sleigh.bobOffset);

        // Sleigh + Reindeers hitbox (touch gets larger comfortable hitbox)
        const touchMultiplier = isTouch ? 1.6 : 1.0;
        const halfWidth = 14 * touchMultiplier;
        const halfHeight = 4.5 * touchMultiplier;

        const dCol = (clickCol - rootCol) / halfWidth;
        const dRow = (clickRow - rootRow) / halfHeight;
        const distSq = dCol * dCol + dRow * dRow;

        if (distSq <= 1.0) {
            this.handleSleighClick(clickCol, clickRow);
        }
    }

    triggerHapticRumble(type = "drop") {
        if (!navigator.vibrate) return;
        try {
            if (type === "drop") {
                navigator.vibrate([25, 20, 35]);
            } else if (type === "land") {
                navigator.vibrate([30, 20, 20]);
            }
        } catch (_) {}
    }

    handleSleighClick(clickCol, clickRow) {
        this.triggerHapticRumble("drop");

        if (!this.hasPlayedGiftAudio && this.giftAudio) {
            this.giftAudio.play().then(() => {
                this.hasPlayedGiftAudio = true;
            }).catch(() => {});
        }

        const giftThemes = [
            { box: "#FF5252", ribbon: "#FFD740" },
            { box: "#4CAF50", ribbon: "#FF5252" },
            { box: "#42A5F5", ribbon: "#FFFFFF" },
            { box: "#AB47BC", ribbon: "#FFD740" }
        ];
        const theme = giftThemes[Math.floor(Math.random() * giftThemes.length)];

        // Drop a gift from the sleigh
        this.gifts.push({
            xCol: this.sleigh.xCol - 6 * this.sleigh.facing + (Math.random() - 0.5) * 2,
            yRow: this.sleigh.yRow + this.sleigh.bobOffset + 2,
            vy: 2 + Math.random() * 2,
            vx: (Math.random() - 0.5) * 2,
            swayPhase: Math.random() * Math.PI * 2,
            isGrounded: false,
            boxColor: theme.box,
            ribbonColor: theme.ribbon,
            age: 0,
            maxAge: 18
        });

        // Cap active gifts on screen
        if (this.gifts.length > 20) {
            this.gifts.shift();
        }

        // Festive sparkle burst
        const popChars = ["*", "+", "°", "·", "❄"];
        const colors = ["#FF5252", "#FFD740", "#4CAF50", "#FFFFFF", "#80D8FF"];
        for (let i = 0; i < 10; i++) {
            const angle = (Math.PI * 2 * i) / 10 + Math.random() * 0.4;
            const speed = 4 + Math.random() * 7;
            this.sparkles.push({
                x: clickCol,
                y: clickRow,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed - 2,
                char: popChars[Math.floor(Math.random() * popChars.length)],
                color: colors[Math.floor(Math.random() * colors.length)],
                alpha: 1.0,
                age: 0,
                maxAge: 0.5 + Math.random() * 0.3
            });
        }

        // Slight recoil on sleigh
        this.sleigh.bobOffset -= 1.5;
    }

    initSnow() {
        const count = Math.floor((this.columns * this.rows) / 45);
        const chars = ["*", "·", "°", "+"];
        this.snowflakes = [];
        for (let i = 0; i < count; i++) {
            this.snowflakes.push({
                x: Math.random() * this.columns,
                y: Math.random() * this.rows,
                vy: 3 + Math.random() * 5,
                vx: -1.5 + Math.random() * 1.0,
                swayPhase: Math.random() * Math.PI * 2,
                char: chars[Math.floor(Math.random() * chars.length)],
                alpha: 0.35 + Math.random() * 0.55
            });
        }
    }

    initStars() {
        const count = Math.floor((this.columns * this.rows) / 80);
        this.stars = [];
        for (let i = 0; i < count; i++) {
            this.stars.push({
                col: Math.floor(Math.random() * this.columns),
                row: Math.floor(Math.random() * (this.rows * 0.6)),
                phase: Math.random() * Math.PI * 2,
                speed: 1 + Math.random() * 2,
                char: Math.random() < 0.7 ? "." : "*"
            });
        }
    }

    initGround() {
        this.hillOffsets = [];
        for (let c = 0; c < this.columns + 10; c++) {
            const h = Math.sin(c * 0.05) * 2.0 + Math.cos(c * 0.12) * 1.0;
            this.hillOffsets[c] = h;
        }
    }

    getHillHeight(col) {
        const c = Math.max(0, Math.min(this.hillOffsets.length - 1, Math.floor(col)));
        const base = this.rows - 4;
        return Math.floor(base - (this.hillOffsets[c] || 0));
    }

    onResize() {
        this.initSnow();
        this.initStars();
        this.initGround();
        this.sleigh.xCol = Math.min(this.sleigh.xCol, this.columns - 12);
        this.sleigh.yRow = Math.min(this.sleigh.yRow, this.rows * 0.5);
    }

    update(deltaTime) {
        const seconds = deltaTime / 1000;
        const time = Date.now() * 0.001;

        // 1. Update Snowflakes
        for (const flake of this.snowflakes) {
            flake.y += flake.vy * seconds;
            flake.x += (flake.vx + Math.sin(time * 1.5 + flake.swayPhase) * 1.2) * seconds;

            if (flake.y >= this.rows) {
                flake.y = -1;
                flake.x = Math.random() * this.columns;
            }
            if (flake.x < 0) flake.x += this.columns;
            if (flake.x >= this.columns) flake.x -= this.columns;
        }

        // 2. Update Sparkles
        for (const p of this.sparkles) {
            p.x += p.vx * seconds;
            p.y += p.vy * seconds;
            p.vy += 15 * seconds;
            p.age += seconds;
            p.alpha = Math.max(0, 1 - p.age / p.maxAge);
        }
        this.sparkles = this.sparkles.filter(p => p.age < p.maxAge);

        // 3. Update Sleigh & Reindeers Physics & Cursor Evasion (same logic as UP house)
        this.sleigh.bobOffset = Math.sin(time * 1.5) * 1.2 + Math.cos(time * 0.7) * 0.6;

        let targetX = (this.columns * 0.5) + Math.sin(time * 0.35 + 1.2) * (this.columns * 0.30) + Math.cos(time * 0.18) * (this.columns * 0.12);
        let targetY = (this.rows * 0.26) + Math.cos(time * 0.42 + 0.8) * (this.rows * 0.13) + Math.sin(time * 0.2) * (this.rows * 0.05);

        if (this.hasGyro) {
            targetX += this.gyroOffset.x;
            targetY += this.gyroOffset.y;
        }

        let dynamicEaseSpeedX = this.sleigh.baseSpeedX;
        let dynamicEaseSpeedY = this.sleigh.baseSpeedY;

        if (this.hasUserInteractedMouse) {
            const dxCursor = this.sleigh.xCol - this.mousePos.col;
            const dyCursor = this.sleigh.yRow - this.mousePos.row;
            const distCursor = Math.sqrt(dxCursor * dxCursor + dyCursor * dyCursor);

            // Evasion boundary (triggers within ~24 character units)
            if (distCursor < 24 && distCursor > 0.01) {
                const proximityFactor = 1 - distCursor / 24;
                const speedFactor = Math.min(3.5, 1 + this.mouseSpeed * 0.35);

                const evadeForce = proximityFactor * 22 * speedFactor;
                targetX += (dxCursor / distCursor) * evadeForce;
                targetY += (dyCursor / distCursor) * (evadeForce * 0.7);

                dynamicEaseSpeedX = Math.min(0.16, this.sleigh.baseSpeedX * (1 + proximityFactor * 3 * speedFactor));
                dynamicEaseSpeedY = Math.min(0.12, this.sleigh.baseSpeedY * (1 + proximityFactor * 3 * speedFactor));
            }
        }

        this.mouseSpeed *= 0.92;

        // Keep sleigh inside viewable airspace
        targetX = Math.max(12, Math.min(this.columns - 12, targetX));
        targetY = Math.max(5, Math.min(this.rows * 0.52, targetY));

        const moveDx = (targetX - this.sleigh.xCol) * dynamicEaseSpeedX;
        const moveDy = (targetY - this.sleigh.yRow) * dynamicEaseSpeedY;
        if (moveDx > 0.02) {
            this.sleigh.facing = 1;
        } else if (moveDx < -0.02) {
            this.sleigh.facing = -1;
        }

        // Smoothly interpolate vertical pitch (-1 = climbing, 1 = diving)
        const targetPitch = Math.max(-1, Math.min(1, moveDy * 6));
        this.sleigh.pitch += (targetPitch - this.sleigh.pitch) * 0.15;

        this.sleigh.xCol += moveDx;
        this.sleigh.yRow += moveDy;

        const dx = targetX - this.sleigh.xCol;
        const gyroTiltInfluence = this.hasGyro ? (this.gyroOffset.x * 0.02) : 0;
        this.sleigh.tilt = Math.max(-0.4, Math.min(0.4, dx * 0.03 + gyroTiltInfluence));

        // 4. Update Falling Gifts
        for (const gift of this.gifts) {
            gift.age += seconds;
            if (!gift.isGrounded) {
                gift.vy += 26 * seconds; // gravity
                gift.yRow += gift.vy * seconds;
                gift.xCol += (gift.vx + Math.sin(time * 3 + gift.swayPhase) * 1.5) * seconds;
                gift.xCol = Math.max(2, Math.min(this.columns - 3, gift.xCol));

                const groundRow = this.getHillHeight(Math.floor(gift.xCol)) - 2;
                if (gift.yRow >= groundRow) {
                    gift.yRow = groundRow;
                    gift.isGrounded = true;
                    gift.vy = 0;
                    gift.vx = 0;
                    this.triggerHapticRumble("land");

                    // Snow puff on landing
                    for (let i = 0; i < 6; i++) {
                        const angle = Math.PI + (Math.random() - 0.5) * Math.PI * 0.8;
                        const spd = 3 + Math.random() * 5;
                        this.sparkles.push({
                            x: gift.xCol,
                            y: groundRow + 1,
                            vx: Math.cos(angle) * spd,
                            vy: Math.sin(angle) * spd,
                            char: ".",
                            color: "#FFFFFF",
                            alpha: 0.9,
                            age: 0,
                            maxAge: 0.45
                        });
                    }
                }
            }
        }
        this.gifts = this.gifts.filter(g => g.age < g.maxAge);
    }

    drawSleighAndReindeers(time) {
        const rootX = Math.floor(this.sleigh.xCol) * this.characterWidth;
        const rootY = Math.floor(this.sleigh.yRow + this.sleigh.bobOffset) * this.characterHeight;
        const facingRight = this.sleigh.facing >= 0;

        const sleighLines = facingRight
            ? [
                "       *__                        \\|/        \\|/        \\|/   ",
                "      /o_ \\    _                 /o \\_      /o \\_      /o \\_  ",
                "   __|\\___/___/ |    ~~~~~~     (_____)====(_____)====(_____)*",
                "  /  (  *  )   /     /     \\     /|  |\\     /|  |\\     /|  |\\ ",
                " /____________/_____/       \\    \"   \"      \"   \"      \"   \"  ",
                " `=========================='                                 "
            ]
            : [
                "   \\|/        \\|/        \\|/                        __*       ",
                "  _/ o\\      _/ o\\      _/ o\\                 _    / _o\\      ",
                " *(_____)====(_____)====(_____)     ~~~~~~   | \\___/___/|__   ",
                "  /|  |\\     /|  |\\     /|  |\\     /     \\    \\   (  *  )  \\  ",
                "  \"   \"      \"   \"      \"   \"     /       \\____\\____________\\ ",
                "                                 '==========================` "
            ];

        const sleighColor = this.isNight ? "#FF5252" : "#D32F2F";
        const reindeerColor = this.isNight ? "#D7CCC8" : "#8D6E63";
        const runnerColor = "#FFD740";
        const noseColor = "#FF1744";
        const santaWhite = "#FFFFFF";
        const santaFace = "#FFCCBC";
        const lineWidth = sleighLines[0].length;
        const halfWidth = Math.floor(lineWidth / 2);

        const subFontSize = Math.max(8, Math.floor((this.fontSize || 14) * 0.65));
        const subW = this.characterWidth * 0.65;
        const subH = this.characterHeight * 0.65;

        // Diagonal slope: positive pitch (moving down) tilts the front lower than the back
        const pitchSlope = this.sleigh.pitch * 0.12 * (facingRight ? 1 : -1);

        this.ctx.save();
        this.ctx.font = `${subFontSize}px "JetBrains Mono", "Fira Code", monospace`;
        this.ctx.textBaseline = "top";

        for (let r = 0; r < sleighLines.length; r++) {
            const line = sleighLines[r];
            for (let c = 0; c < line.length; c++) {
                const ch = line[c];
                if (ch === " ") continue;

                const xPos = Math.floor(rootX + (c - halfWidth) * subW);
                const yPos = Math.floor(rootY + (r - 3 + Math.round((c - halfWidth) * pitchSlope)) * subH);
                if (xPos < 0 || xPos >= this.canvas.width || yPos < 0 || yPos >= this.canvas.height) continue;

                let color = sleighColor;
                let alpha = 0.95;

                const isReindeer = facingRight ? c >= 31 : c <= 30;
                const isReins = facingRight ? (r === 2 && c >= 20 && c <= 28) : (r === 2 && c >= 33 && c <= 41);

                if (isReindeer) {
                    if (ch === "*" && r === 2) {
                        color = noseColor;
                        alpha = 0.75 + 0.25 * Math.sin(time * 6);
                    } else {
                        color = reindeerColor;
                    }
                } else if (r === 5 || isReins) {
                    color = runnerColor;
                } else if (r === 0 && ch === "*") {
                    color = santaWhite;
                } else if (r === 1 && (ch === "o" || ch === "_")) {
                    color = ch === "o" ? santaFace : santaWhite;
                } else if (r === 3 && ch === "*") {
                    color = runnerColor;
                }

                this.ctx.globalAlpha = alpha * (this.options.opacity ?? 1);
                this.ctx.fillStyle = color;
                this.ctx.fillText(ch, xPos, yPos);
            }
        }

        this.ctx.restore();
    }

    drawGifts() {
        for (const gift of this.gifts) {
            const c = Math.floor(gift.xCol);
            const r = Math.floor(gift.yRow);
            const fade = gift.age > gift.maxAge - 2 ? Math.max(0, (gift.maxAge - gift.age) / 2) : 1.0;

            const lines = [
                " _v_ ",
                "[+|+]"
            ];

            for (let rowIdx = 0; rowIdx < lines.length; rowIdx++) {
                const line = lines[rowIdx];
                for (let colIdx = 0; colIdx < line.length; colIdx++) {
                    const ch = line[colIdx];
                    if (ch === " ") continue;
                    const drawC = c - 2 + colIdx;
                    const drawR = r + rowIdx;
                    if (drawC < 0 || drawC >= this.columns || drawR < 0 || drawR >= this.rows) continue;

                    const isRibbon = (ch === "v" || ch === "+" || ch === "|");
                    this.drawCharacter(ch, drawC, drawR, isRibbon ? gift.ribbonColor : gift.boxColor, fade);
                }
            }
        }
    }

    draw() {
        const time = Date.now() * 0.001;

        // 1. Draw Stars (Night only)
        if (this.isNight) {
            for (const s of this.stars) {
                const alpha = 0.3 + 0.5 * Math.sin(time * s.speed + s.phase);
                if (alpha > 0.1) {
                    this.drawCharacter(s.char, s.col, s.row, "#E3F2FD", alpha);
                }
            }
        }

        // 2. Draw Snowy Ground
        const snowSurfaceColor = this.isNight ? "#CFD8DC" : "#ECEFF1";
        const snowDeepColor = this.isNight ? "#90A4AE" : "#B0BEC5";
        for (let c = 0; c < this.columns; c++) {
            const hillRow = this.getHillHeight(c);
            for (let r = hillRow; r < this.rows; r++) {
                const isSurface = r === hillRow;
                const ch = isSurface ? "~" : ".";
                this.drawCharacter(ch, c, r, isSurface ? snowSurfaceColor : snowDeepColor, isSurface ? 0.85 : 0.45);
            }
        }

        // 3. Draw Snowflakes
        const flakeColor = this.isNight ? "#E1F5FE" : "#FFFFFF";
        for (const flake of this.snowflakes) {
            const c = Math.floor(flake.x);
            const r = Math.floor(flake.y);
            if (c >= 0 && c < this.columns && r >= 0 && r < this.rows) {
                this.drawCharacter(flake.char, c, r, flakeColor, flake.alpha);
            }
        }

        // 4. Draw Gifts
        this.drawGifts();

        // 5. Draw Sleigh & Reindeers
        this.drawSleighAndReindeers(time);

        // 6. Draw Sparkles
        for (const p of this.sparkles) {
            const c = Math.floor(p.x);
            const r = Math.floor(p.y);
            if (c >= 0 && c < this.columns && r >= 0 && r < this.rows) {
                this.drawCharacter(p.char, c, r, p.color, p.alpha);
            }
        }
    }

    destroy() {
        if (this.giftAudio) {
            this.giftAudio.pause();
            this.giftAudio.currentTime = 0;
        }
        window.removeEventListener("mousemove", this.onPointerMove);
        window.removeEventListener("touchmove", this.onPointerMove);
        window.removeEventListener("mousedown", this.onPointerDown);
        window.removeEventListener("touchstart", this.onPointerDown);
        window.removeEventListener("deviceorientation", this.onDeviceOrientation);
        super.destroy();
    }
}

window.ASCIIChristmasBackground = ASCIIChristmasBackground;
