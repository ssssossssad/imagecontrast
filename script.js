// ── Manual mode elements ──────────────────────────────────────────────────────
const bgColorInput  = document.getElementById('bgColor');
const textColorInput = document.getElementById('textColor');
const previewBox    = document.getElementById('previewBox');
const previewText   = document.getElementById('previewText');
const resultBox     = document.getElementById('resultBox');
const wcagBadges    = document.getElementById('wcagBadges');
const bgHex         = document.getElementById('bgHex');
const textHex       = document.getElementById('textHex');

// ── Image mode elements ───────────────────────────────────────────────────────
const uploadArea        = document.getElementById('uploadArea');
const uploadBtn         = document.getElementById('uploadBtn');
const imageInput        = document.getElementById('imageInput');
const imageCanvas       = document.getElementById('imageCanvas');
const overlayCanvas     = document.getElementById('overlayCanvas');
const imagePreviewWrap  = document.getElementById('imagePreviewWrap');
const uploadedImage     = document.getElementById('uploadedImage');
const imageStats        = document.getElementById('imageStats');
const avgContrastEl     = document.getElementById('avgContrast');
const maxContrastEl     = document.getElementById('maxContrast');
const pickedContrastEl  = document.getElementById('pickedContrast');
const wcagBadgesImage   = document.getElementById('wcagBadgesImage');
const pickedColorsBox   = document.getElementById('pickedColors');
const colorPicker1      = document.getElementById('colorPicker1');
const colorPicker2      = document.getElementById('colorPicker2');
const color1Label       = document.getElementById('color1Label');
const color2Label       = document.getElementById('color2Label');

// ── Tabs ──────────────────────────────────────────────────────────────────────
document.querySelectorAll('.tab').forEach(tab => {
    tab.addEventListener('click', () => {
        document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
        document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
        tab.classList.add('active');
        document.getElementById('tab-' + tab.dataset.tab).classList.add('active');
    });
});

// ── Color utilities ───────────────────────────────────────────────────────────
function hexToRgb(hex) {
    return [
        parseInt(hex.slice(1, 3), 16),
        parseInt(hex.slice(3, 5), 16),
        parseInt(hex.slice(5, 7), 16)
    ];
}

function rgbToHex(r, g, b) {
    return '#' + [r, g, b].map(v => v.toString(16).padStart(2, '0')).join('');
}

function luminance(r, g, b) {
    return [r, g, b].map(v => {
        v /= 255;
        return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    }).reduce((acc, v, i) => acc + v * [0.2126, 0.7152, 0.0722][i], 0);
}

function contrastRatio(lum1, lum2) {
    const bright = Math.max(lum1, lum2);
    const dark   = Math.min(lum1, lum2);
    return (bright + 0.05) / (dark + 0.05);
}

function contrastFromRgb(rgb1, rgb2) {
    return contrastRatio(luminance(...rgb1), luminance(...rgb2));
}

// ── WCAG badge renderer ───────────────────────────────────────────────────────
function renderWcagBadges(container, ratio) {
    const levels = [
        { label: 'AA — звичайний текст',  threshold: 4.5 },
        { label: 'AA — великий текст',    threshold: 3.0 },
        { label: 'AAA — звичайний текст', threshold: 7.0 },
        { label: 'AAA — великий текст',   threshold: 4.5 },
    ];
    container.innerHTML = levels.map(l => {
        const pass = ratio >= l.threshold;
        return `<span class="badge ${pass ? 'badge-pass' : 'badge-fail'}">
            ${pass ? '✅' : '❌'} ${l.label} (мін. ${l.threshold}:1)
        </span>`;
    }).join('');
}

// ── Manual contrast calculation ───────────────────────────────────────────────
function calculateContrast() {
    const bgRgb   = hexToRgb(bgColorInput.value);
    const textRgb = hexToRgb(textColorInput.value);
    const ratio   = contrastFromRgb(bgRgb, textRgb);

    previewBox.style.backgroundColor = bgColorInput.value;
    previewText.style.color          = textColorInput.value;
    bgHex.textContent   = bgColorInput.value;
    textHex.textContent = textColorInput.value;

    const r = ratio.toFixed(2);
    if (ratio >= 4.5) {
        resultBox.className = 'result pass';
        resultBox.innerHTML = `✅ Коефіцієнт: ${r}:1 <br><small>Текст добре читається (Тест пройдено)</small>`;
    } else {
        resultBox.className = 'result fail';
        resultBox.innerHTML = `❌ Коефіцієнт: ${r}:1 <br><small>Низький контраст! Порушення правил UX</small>`;
    }
    renderWcagBadges(wcagBadges, ratio);
}

bgColorInput.addEventListener('input',  calculateContrast);
textColorInput.addEventListener('input', calculateContrast);
calculateContrast();

// ── Image upload & analysis ───────────────────────────────────────────────────
let imageCtx = null;
let imgWidth = 0, imgHeight = 0;
let pickedPoints = [];

uploadBtn.addEventListener('click', () => imageInput.click());
uploadArea.addEventListener('click', () => imageInput.click());

uploadArea.addEventListener('dragover', e => {
    e.preventDefault();
    uploadArea.classList.add('drag-over');
});
uploadArea.addEventListener('dragleave', () => uploadArea.classList.remove('drag-over'));
uploadArea.addEventListener('drop', e => {
    e.preventDefault();
    uploadArea.classList.remove('drag-over');
    const file = e.dataTransfer.files[0];
    if (file && file.type.startsWith('image/')) processImage(file);
});

imageInput.addEventListener('change', () => {
    if (imageInput.files[0]) processImage(imageInput.files[0]);
});

function processImage(file) {
    const reader = new FileReader();
    reader.onload = e => {
        uploadedImage.onload = () => {
            imgWidth  = uploadedImage.naturalWidth;
            imgHeight = uploadedImage.naturalHeight;

            // Draw to hidden canvas for pixel reading
            imageCanvas.width  = imgWidth;
            imageCanvas.height = imgHeight;
            imageCtx = imageCanvas.getContext('2d');
            imageCtx.drawImage(uploadedImage, 0, 0);

            // Set up overlay canvas
            overlayCanvas.width  = imgWidth;
            overlayCanvas.height = imgHeight;

            imagePreviewWrap.hidden = false;
            imageStats.hidden = false;
            pickedPoints = [];
            pickedColorsBox.hidden = true;
            overlayCanvas.getContext('2d').clearRect(0, 0, imgWidth, imgHeight);

            analyzeImageContrast();
        };
        uploadedImage.src = e.target.result;
    };
    reader.readAsDataURL(file);
}

// Sample the image and compute average & max contrast
function analyzeImageContrast() {
    const data = imageCtx.getImageData(0, 0, imgWidth, imgHeight).data;
    const step = Math.max(1, Math.floor(Math.sqrt(imgWidth * imgHeight) / 80));

    let luminances = [];
    for (let y = 0; y < imgHeight; y += step) {
        for (let x = 0; x < imgWidth; x += step) {
            const idx = (y * imgWidth + x) * 4;
            const r = data[idx], g = data[idx+1], b = data[idx+2], a = data[idx+3];
            if (a < 128) continue; // skip transparent
            luminances.push(luminance(r, g, b));
        }
    }

    if (luminances.length < 2) return;

    // Sort luminances
    luminances.sort((a, b) => a - b);

    // Max contrast = darkest vs brightest
    const maxC = contrastRatio(luminances[0], luminances[luminances.length - 1]);

    // Average contrast: sample pairs of adjacent bins
    let total = 0, count = 0;
    const bins = 20;
    const binSize = Math.floor(luminances.length / bins);
    for (let i = 0; i < bins - 1; i++) {
        const l1 = luminances[i * binSize];
        const l2 = luminances[(i + 1) * binSize];
        total += contrastRatio(l1, l2);
        count++;
    }
    const avgC = count > 0 ? total / count : 1;

    avgContrastEl.textContent = avgC.toFixed(2) + ':1';
    maxContrastEl.textContent = maxC.toFixed(2) + ':1';
    pickedContrastEl.textContent = '—';
    renderWcagBadges(wcagBadgesImage, maxC);
}

// Pick colors by clicking on the image
overlayCanvas.addEventListener('click', e => {
    const rect = overlayCanvas.getBoundingClientRect();
    const scaleX = imgWidth  / rect.width;
    const scaleY = imgHeight / rect.height;
    const x = Math.round((e.clientX - rect.left) * scaleX);
    const y = Math.round((e.clientY - rect.top)  * scaleY);

    if (!imageCtx) return;

    const pixel = imageCtx.getImageData(x, y, 1, 1).data;
    const rgb = [pixel[0], pixel[1], pixel[2]];

    pickedPoints.push({ x, y, rgb });
    if (pickedPoints.length > 2) pickedPoints.shift();

    drawPickedMarkers();

    if (pickedPoints.length === 2) {
        const c = contrastFromRgb(pickedPoints[0].rgb, pickedPoints[1].rgb);
        pickedContrastEl.textContent = c.toFixed(2) + ':1';
        renderWcagBadges(wcagBadgesImage, c);
        showPickedColors();
    }
});

function drawPickedMarkers() {
    const ctx = overlayCanvas.getContext('2d');
    ctx.clearRect(0, 0, imgWidth, imgHeight);
    pickedPoints.forEach((pt, i) => {
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 12, 0, Math.PI * 2);
        ctx.fillStyle = rgbToHex(...pt.rgb);
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#fff';
        ctx.stroke();
        ctx.fillStyle = '#fff';
        ctx.font = `bold ${14}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(i + 1, pt.x, pt.y);
    });
}

function showPickedColors() {
    pickedColorsBox.hidden = false;
    const [p1, p2] = pickedPoints;
    const hex1 = rgbToHex(...p1.rgb).toUpperCase();
    const hex2 = rgbToHex(...p2.rgb).toUpperCase();
    colorPicker1.value = hex1.toLowerCase();
    colorPicker2.value = hex2.toLowerCase();
    color1Label.value  = hex1;
    color2Label.value  = hex2;
}

function recalcPickedContrast() {
    const hex1 = colorPicker1.value;
    const hex2 = colorPicker2.value;
    const c = contrastFromRgb(hexToRgb(hex1), hexToRgb(hex2));
    pickedContrastEl.textContent = c.toFixed(2) + ':1';
    renderWcagBadges(wcagBadgesImage, c);
}

// Sync color wheel → hex text
colorPicker1.addEventListener('input', () => {
    color1Label.value = colorPicker1.value.toUpperCase();
    recalcPickedContrast();
});
colorPicker2.addEventListener('input', () => {
    color2Label.value = colorPicker2.value.toUpperCase();
    recalcPickedContrast();
});

// Sync hex text → color wheel (on valid 7-char hex)
color1Label.addEventListener('input', () => {
    const v = color1Label.value.trim();
    if (/^#[0-9a-fA-F]{6}$/.test(v)) {
        colorPicker1.value = v;
        recalcPickedContrast();
    }
});
color2Label.addEventListener('input', () => {
    const v = color2Label.value.trim();
    if (/^#[0-9a-fA-F]{6}$/.test(v)) {
        colorPicker2.value = v;
        recalcPickedContrast();
    }
});