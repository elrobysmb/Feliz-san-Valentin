const canvas = document.getElementById('treeCanvas');
const ctx = canvas.getContext('2d');
const envelopeContainer = document.getElementById('envelope-container');
const messageContainer = document.getElementById('message-container');
const letterText = document.getElementById('letter-text');
const nextArrow = document.getElementById('next-arrow');

// Configuration
canvas.width = window.innerWidth;
canvas.height = window.innerHeight;

const config = {
    floorY: canvas.height - 50,
    treeCreateX: canvas.width / 2,
    treeFinalX: canvas.width * 0.75,
    woodColor: '#8B4513', // SaddleBrown
    // 3 Solid Burgundy shades for leaves
    leafColors: ['#800020', '#66001a', '#4d0013'],
    startDate: new Date('2025-11-08T22:00:00')
};

// Application State
let state = {
    phase: 'initial', // initial, dropping, growing, moving, typing
    dropY: canvas.height / 2,
    floorWidth: 0,
    treeX: config.treeCreateX,
    typingStarted: false,
    branches: [],
    leaves: [],
    fallingParticles: []
};

// Utils
// Seeded RNG for Deterministic Tree
let seed = 12345;
function random(min, max) {
    // Simple Mulberry32-style or Sin-based PRNG for visual consistnecy
    var t = seed += 0x6D2B79F5;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    const r = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    return r * (max - min) + min;
}


// Override Math.random usage where we want determinism

// Override Math.random usage where we want determinism
// (Note: We'll use our custom random() function everywhere for tree features)

// ...

class Branch {
    constructor(x, y, angle, length, finished, thickness, generation) {
        this.x = x;
        this.y = y;
        this.angle = angle;
        this.finalLength = length;
        this.currentLength = 0;
        this.finished = finished;
        this.thickness = thickness;
        this.generation = generation;
        this.curveOffset = random(-10, 10);
    }

    update() {
        if (this.currentLength < this.finalLength) {
            this.currentLength += 2;
            if (this.currentLength > this.finalLength) this.currentLength = this.finalLength;
        } else if (!this.finished) {
            this.finished = true;
            if (this.generation < 8) {
                this.spawnChildren();
            }

            // Dense foliage on unexpected levels (gen 5+)
            if (this.generation >= 5) {
                const density = (this.generation - 4) * 5; // Denser as we go up
                for (let k = 0; k < density; k++) {
                    this.spawnLeaf();
                }
            }
        }
    }

    // In Branch Class check for seed usage in split logic
    // ...

    spawnChildren() {
        const rad = this.angle * Math.PI / 180;
        const endX = this.x + Math.sin(rad) * this.finalLength;
        const endY = this.y - Math.cos(rad) * this.finalLength;

        // Seeded random for consistency
        const r = random(0, 1);
        const branchCount = r < 0.1 ? 1 : (r < 0.7 ? 2 : 3);

        for (let i = 0; i < branchCount; i++) {
            const angleDev = random(-35, 35);
            const finalAngle = this.angle + angleDev;

            const lengthFactor = random(0.7, 0.9);
            const newThickness = this.thickness * 0.7;

            state.branches.push(new Branch(endX, endY, finalAngle, this.finalLength * lengthFactor, false, newThickness, this.generation + 1));
        }
    }
    spawnLeaf() {
        // Deterministic leaf spawning
        const rad = this.angle * Math.PI / 180;
        const endX = this.x + Math.sin(rad) * this.finalLength;
        const endY = this.y - Math.cos(rad) * this.finalLength;

        // Simple random spread around the branch end
        // No heart constraint, just ensure coverage
        const offsetX = random(-50, 50);
        const offsetY = random(-50, 50);

        state.leaves.push(new Leaf(endX + offsetX, endY + offsetY));
    }

    draw(offsetX) {
        // Round coordinates to prevent sub-pixel shimmering
        const drawX = Math.floor(this.x + offsetX);
        const drawY = Math.floor(this.y);

        ctx.beginPath();
        ctx.strokeStyle = config.woodColor;
        ctx.lineWidth = this.thickness;
        ctx.lineCap = 'round';
        ctx.moveTo(drawX, drawY);

        const rad = this.angle * Math.PI / 180;
        const endX = drawX + Math.sin(rad) * this.currentLength;
        const endY = drawY - Math.cos(rad) * this.currentLength;

        // Quadratic curve for organic shape
        const midX = (drawX + endX) / 2 + this.curveOffset;
        const midY = (drawY + endY) / 2 + this.curveOffset;

        ctx.quadraticCurveTo(Math.floor(midX), Math.floor(midY), Math.floor(endX), Math.floor(endY));
        ctx.stroke();
    }
}

class Leaf {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.size = random(12, 22);
        this.color = config.leafColors[Math.floor(random(0, config.leafColors.length))];
        this.scale = 1; // Solid size, no population animation
        this.angle = random(-45, 45);
    }

    update() {
        // No animation, static leaf
    }

    draw(offsetX) {
        const dx = Math.floor(this.x + offsetX);
        const dy = Math.floor(this.y);

        ctx.save();
        ctx.translate(dx, dy);
        ctx.rotate(this.angle * Math.PI / 180);
        ctx.scale(this.scale, this.scale);
        drawHeart(0, 0, this.size, this.color);
        ctx.restore();
    }
}

class FallingParticle {
    constructor(x, y, color) {
        this.x = x;
        this.y = y;
        this.color = color;
        this.size = random(8, 12);
        this.vy = random(1, 3);
        this.amplitude = random(0.5, 2);
        this.frequency = random(0.02, 0.05);
        this.phase = random(0, Math.PI * 2);
        this.frameCount = 0;
    }

    update() {
        this.y += this.vy;
        this.x += Math.sin(this.frameCount * this.frequency + this.phase) * this.amplitude;
        this.frameCount++;
    }

    draw() {
        ctx.save();
        ctx.translate(Math.floor(this.x), Math.floor(this.y));
        drawHeart(0, 0, this.size, this.color);
        ctx.restore();
    }
}

// Phase 1: Interaction
document.getElementById('envelope-container').addEventListener('click', startSequence);

function startSequence() {
    if (state.phase !== 'initial') return;

    state.phase = 'dropping';

    // Hide envelope
    envelopeContainer.style.opacity = '0';
    setTimeout(() => {
        envelopeContainer.style.display = 'none';
    }, 1000);

    state.dropY = canvas.height / 2;
    state.treeX = config.treeCreateX;

    animate();
}

// Animation Loop
function animate() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (state.phase === 'dropping') {
        drawDrop();
        updateDrop();
    } else if (state.phase === 'growing' || state.phase === 'moving' || state.phase === 'finished') {
        drawFloor();

        let offsetX = 0;
        // Handle Movement
        if (state.phase === 'moving' || state.phase === 'finished') {
            offsetX = state.treeX - config.treeCreateX;

            if (state.phase === 'moving') {
                state.treeX += (config.treeFinalX - state.treeX) * 0.05;
                if (Math.abs(state.treeX - config.treeFinalX) < 1) {
                    state.phase = 'finished';
                    state.treeX = config.treeFinalX;
                    if (!state.typingStarted) {
                        state.typingStarted = true;
                        startTyping();
                    }
                }
            }
        }

        // Draw and Update Tree
        let growing = false;
        state.branches.forEach(branch => {
            branch.update();
            branch.draw(offsetX);
            if (!branch.finished) growing = true;
        });

        // Draw and Update Leaves
        state.leaves.forEach(leaf => {
            leaf.update();
            leaf.draw(offsetX);
        });

        // Check growth finish
        if (state.phase === 'growing' && !growing && state.branches.length > 0) {
            setTimeout(() => {
                if (state.phase === 'growing') {
                    state.phase = 'moving';
                    messageContainer.classList.remove('hidden');
                }
            }, 500);
        }

        // Falling Particles
        if (state.phase === 'moving' || state.phase === 'finished') {
            if (state.leaves.length > 0 && Math.random() < 0.05) {
                const spawnSource = state.leaves[Math.floor(random(0, state.leaves.length))];
                state.fallingParticles.push(new FallingParticle(spawnSource.x + offsetX, spawnSource.y, spawnSource.color));
            }

            state.fallingParticles.forEach((p, i) => {
                p.update();
                p.draw();
                if (p.y > canvas.height) state.fallingParticles.splice(i, 1);
            });
        }
    }

    if (state.phase !== 'complete') {
        requestAnimationFrame(animate);
    }
}

function drawDrop() {
    ctx.beginPath();
    ctx.fillStyle = config.woodColor;
    ctx.arc(canvas.width / 2, state.dropY, 10, 0, Math.PI * 2);
    ctx.fill();
}

function updateDrop() {
    state.dropY += 5;
    if (state.dropY >= config.floorY) {
        state.phase = 'growing';
        expandFloor();
        // Root Branch
        state.branches.push(new Branch(config.treeCreateX, config.floorY, 0, 100, false, 14, 1));
    }
}

function expandFloor() {
    let width = 0;
    const expand = setInterval(() => {
        width += 40;
        state.floorWidth = width;
        if (width >= canvas.width) {
            clearInterval(expand);
            state.floorWidth = canvas.width;
        }
    }, 20);
}

function drawFloor() {
    ctx.beginPath();
    ctx.strokeStyle = 'black';
    ctx.lineWidth = 2;
    ctx.moveTo(canvas.width / 2 - state.floorWidth / 2, config.floorY);
    ctx.lineTo(canvas.width / 2 + state.floorWidth / 2, config.floorY);
    ctx.stroke();
}

function drawHeart(x, y, size, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = color;
    ctx.beginPath();
    const topCurveHeight = size * 0.3;
    ctx.moveTo(0, topCurveHeight);
    ctx.bezierCurveTo(0, 0, -size / 2, 0, -size / 2, topCurveHeight);
    ctx.bezierCurveTo(-size / 2, size / 2, 0, size / 2, 0, size);
    ctx.bezierCurveTo(0, size / 2, size / 2, size / 2, size / 2, topCurveHeight);
    ctx.bezierCurveTo(size / 2, 0, 0, 0, 0, topCurveHeight);
    ctx.fill();
    ctx.restore();
}

// Typing Logic
const fullMessage = "Para el amor de mi vida:\n\nAunque no te guste, quiero agradecerte\npor ser una mujer tan increíble,\nPor ser tan fuerte y maravillosa siempre,\nno tienes idea de cuanto te admiro,\nte amo mucho realmente,\ny quiero agradecerte por querer crecer a mi lado,\nQuiero pasar el resto de mi vida, contigo,\ny quisiera comenzar uno de muchos\nSan Valentín que tendremos haciéndote solo una pregunta...";

function startTyping() {
    messageContainer.classList.add('active');
    letterText.classList.add('cursor');
    letterText.textContent = '';

    let i = 0;
    const typeInterval = setInterval(() => {
        letterText.textContent += fullMessage.charAt(i);
        i++;
        if (i >= fullMessage.length) {
            clearInterval(typeInterval);
            letterText.classList.remove('cursor');
            nextArrow.classList.remove('hidden');
        }
    }, 50);

    startCounter();
}

function startCounter() {
    function updateCounter() {
        const now = new Date();
        const diff = now - config.startDate;
        const days = Math.floor(diff / (1000 * 60 * 60 * 24));
        const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
        const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
        const seconds = Math.floor((diff % (1000 * 60)) / 1000);

        document.getElementById('days').innerText = days;
        document.getElementById('hours').innerText = hours.toString().padStart(2, '0');
        document.getElementById('minutes').innerText = minutes.toString().padStart(2, '0');
        document.getElementById('seconds').innerText = seconds.toString().padStart(2, '0');
    }
    setInterval(updateCounter, 1000);
    updateCounter();
}

// Proposal Logic
const proposalContainer = document.getElementById('proposal-container');
const yesBtn = document.getElementById('yes-btn');
const noBtn = document.getElementById('no-btn');
const proposalImg = document.getElementById('meme-image');
const proposalQuestion = document.getElementById('proposal-question');
const successContainer = document.getElementById('success-container');

// Event Listener for Arrow
nextArrow.addEventListener('click', () => {
    // Hide letter and counter
    messageContainer.style.opacity = '0';

    // Hide Tree Canvas
    canvas.style.transition = 'opacity 1s';
    canvas.style.opacity = '0';

    setTimeout(() => {
        messageContainer.classList.add('hidden');
        canvas.classList.add('hidden'); // Fully remove
        proposalContainer.classList.remove('hidden');
    }, 500);
});

let noClickCount = 0;
const noImages = [
    'tailong.jpeg',
    'wesker-no-wesker-no-no.gif',
    'avatarcayendo.gif'
];
const randomMemes = [
    'https://i.redd.it/uoay3b0xrcud1.jpeg', // Cat no
    'https://media.tenor.com/dDp7AttTuWMAAAAM/dante-devil-may-cry-5.gif', // DMC No
    'https://media.tenor.com/cVGtD99dJ-oAAAAM/doomguybot-dante-dance.gif', // RE Leon No
    'https://media.tenor.com/ovj4KsjMG3oAAAAj/dmc5-dance.gif', // Woods No
    // Resident Evil - Jill Sandwich
    'https://m.gjcdn.net/fireside-post-image/700/23636779-vnrgtr29-v4.webp',
    'https://media.tenor.com/TvMyKqnVLuEAAAAM/fnaf-fnaf1.gif',
    'https://i.kym-cdn.com/photos/images/original/001/006/145/6dc.jpg',
    // Resident Evil - Chris Boulder
    'weskerpalo.jpeg',
    'https://i.pinimg.com/1200x/c9/21/19/c92119e130fef7df4e96ea112176570e.jpg',
    'https://i.kym-cdn.com/photos/images/original/002/097/645/59c.jpg',
    // Resident Evil - Lady Dimitrescu
    'https://i.kym-cdn.com/photos/images/original/002/990/822/8bd.jpg',
    'https://i.kym-cdn.com/photos/images/original/002/929/760/0e4.png',
    'https://i.kym-cdn.com/photos/images/original/002/765/649/779.jpg',
    // Smudge the Cat
    'https://i.kym-cdn.com/photos/images/original/002/259/907/72f.jpg',
    'https://media.tenor.com/HjCwH_lzbfcAAAAm/dante.webp',
    'https://i.kym-cdn.com/photos/images/original/002/116/151/d95.jpg',
    // Devil May Cry
    'https://i.kym-cdn.com/photos/images/original/003/179/334/fd1.jpeg',
    'https://images7.memedroid.com/images/UPLOADED632/6750ad7e858c9.jpeg',
    'https://i.kym-cdn.com/photos/images/original/003/068/640/d28.png',
    // Weird Cats
    'https://i.kym-cdn.com/photos/images/original/003/214/115/3b8.jpg',
    'https://i.kym-cdn.com/photos/images/original/003/212/923/0a5.jpeg',
];

noBtn.addEventListener('click', () => {
    noClickCount++;

    // 1. Move Button to Random Position
    noBtn.style.position = 'fixed';

    // Super Safe Zone: Middle 40% of the screen
    // Margins: 30% from each side
    const marginX = window.innerWidth * 0.3;
    const marginY = window.innerHeight * 0.3;

    // Bounds
    const minX = marginX;
    const maxX = window.innerWidth - marginX - (noBtn.offsetWidth || 150);

    const minY = marginY;
    const maxY = window.innerHeight - marginY - (noBtn.offsetHeight || 60);

    // Clamp min/max in case window is very small
    const safeMaxX = Math.max(minX, maxX);
    const safeMaxY = Math.max(minY, maxY);

    const randomX = minX + Math.random() * (safeMaxX - minX);
    const randomY = minY + Math.random() * (safeMaxY - minY);

    noBtn.style.left = randomX + 'px';
    noBtn.style.top = randomY + 'px';

    noBtn.style.transform = 'none';

    // 2. Change Image
    document.getElementById('meme-container').classList.remove('hidden');
    proposalImg.classList.remove('hidden');

    let imgSrc = '';
    if (noClickCount === 1) imgSrc = 'tailong.jpeg';
    else if (noClickCount === 2) imgSrc = 'wesker-no-wesker-no-no.gif';
    else if (noClickCount === 3) imgSrc = 'avatarcayendo.gif';
    else {
        // Random generic "No" meme
        const allMemes = [...noImages, ...randomMemes];
        if (allMemes.length > 0) {
            imgSrc = allMemes[Math.floor(Math.random() * allMemes.length)];
        }
    }

    proposalImg.src = imgSrc;

    if (noClickCount >= 15) {
        noBtn.innerText = "YA DI QUE SÍ";
    }
});

yesBtn.addEventListener('click', () => {
    // Hide Proposal
    proposalContainer.classList.add('hidden');

    // Show Success
    successContainer.classList.remove('hidden');

    // Explosion of Kittens
    createKittenExplosion();
});

function createKittenExplosion() {
    const cx = window.innerWidth / 2;
    const cy = window.innerHeight / 2;

    for (let i = 0; i < 50; i++) {
        const kitten = document.createElement('div');
        kitten.innerText = '🐱';
        kitten.style.position = 'fixed';
        kitten.style.left = cx + 'px';
        kitten.style.top = cy + 'px';
        kitten.style.fontSize = Math.random() * 20 + 20 + 'px';
        kitten.style.pointerEvents = 'none';
        kitten.style.transition = 'transform 1s ease-out, opacity 1s ease-out';
        document.body.appendChild(kitten);

        const angle = Math.random() * Math.PI * 2;
        const velocity = Math.random() * 300 + 100;
        const tx = Math.cos(angle) * velocity;
        const ty = Math.sin(angle) * velocity;

        requestAnimationFrame(() => {
            kitten.style.transform = `translate(${tx}px, ${ty}px) rotate(${Math.random() * 360}deg)`;
            kitten.style.opacity = '0';
        });

        setTimeout(() => {
            kitten.remove();
        }, 1000);
    }
}
