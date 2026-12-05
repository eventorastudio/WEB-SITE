import { canvasBlob, decodeImage } from './event-images.js?v=budget-1';
import { THEMES } from './raffle-themes.js?v=studio-1';

const WIDTH = 1080;
const HEIGHT = 1350;
const SERIF = '"Instrument Serif", Georgia, serif';
const SANS = '"DM Sans", system-ui, sans-serif';

function rounded(context, x, y, width, height, radius) {
  context.beginPath();
  context.roundRect(x, y, width, height, radius);
}

function cover(context, image, x, y, width, height) {
  const scale = Math.max(width / image.naturalWidth, height / image.naturalHeight);
  const drawnWidth = image.naturalWidth * scale;
  const drawnHeight = image.naturalHeight * scale;
  context.save();
  rounded(context, x, y, width, height, 24);
  context.clip();
  context.filter = 'blur(28px) brightness(.55)';
  context.drawImage(image, x + (width - drawnWidth) / 2, y + (height - drawnHeight) / 2, drawnWidth, drawnHeight);
  context.filter = 'none';
  const fit = Math.min(width / image.naturalWidth, height / image.naturalHeight);
  const fittedWidth = image.naturalWidth * fit;
  const fittedHeight = image.naturalHeight * fit;
  context.drawImage(image, x + (width - fittedWidth) / 2, y + (height - fittedHeight) / 2, fittedWidth, fittedHeight);
  context.restore();
}

function title(context, value, y, { max, min, width, rows, family, style = '400' }) {
  let size = max;
  let lines = [];
  for (; size >= min; size -= 2) {
    context.font = `${style} ${size}px ${family}`;
    lines = [];
    let line = '';
    for (const word of value.split(/\s+/)) {
      const candidate = line ? `${line} ${word}` : word;
      if (line && context.measureText(candidate).width > width) {
        lines.push(line);
        line = word;
      } else line = candidate;
    }
    if (line) lines.push(line);
    if (lines.length <= rows && lines.every(text => context.measureText(text).width <= width)) break;
  }
  const height = Math.max(min, size) * 1.04;
  for (const [index, text] of lines.entries()) {
    context.fillText(text, WIDTH / 2, y + (index - (lines.length - 1) / 2) * height, width);
  }
}

export async function downloadWinnerCard(draw) {
  const theme = THEMES[draw.theme] ?? THEMES.classic;
  const [logo, photo] = await Promise.all([
    draw.event.logo ? decodeImage(draw.event.logo) : null,
    draw.prize?.photo ? decodeImage(draw.prize.photo) : null,
  ]);
  await Promise.allSettled([document.fonts.load(`90px ${SERIF}`), document.fonts.load(`700 32px ${SANS}`)]);
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const context = canvas.getContext('2d');
  const gradient = context.createLinearGradient(0, 0, WIDTH, HEIGHT);
  gradient.addColorStop(0, '#111317');
  gradient.addColorStop(.55, '#19191f');
  gradient.addColorStop(1, theme.sectors[0]);
  context.fillStyle = gradient;
  context.fillRect(0, 0, WIDTH, HEIGHT);
  const glow = context.createRadialGradient(520, 515, 15, 520, 515, 670);
  glow.addColorStop(0, `${theme.highlight}2c`);
  glow.addColorStop(1, `${theme.highlight}00`);
  context.fillStyle = glow;
  context.fillRect(0, 0, WIDTH, HEIGHT);
  context.strokeStyle = `${theme.highlight}90`;
  context.lineWidth = 2;
  rounded(context, 43, 43, WIDTH - 86, HEIGHT - 86, 32);
  context.stroke();
  context.strokeStyle = `${theme.highlight}38`;
  rounded(context, 58, 58, WIDTH - 116, HEIGHT - 116, 25);
  context.stroke();
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillStyle = '#fff5e8';

  if (logo) {
    const ratio = Math.min(205 / logo.naturalWidth, 85 / logo.naturalHeight);
    const width = logo.naturalWidth * ratio;
    const height = logo.naturalHeight * ratio;
    context.drawImage(logo, (WIDTH - width) / 2, 124 - height / 2, width, height);
  } else {
    context.fillStyle = theme.highlight;
    context.font = `700 24px ${SANS}`;
    context.fillText('EVENTORA STUDIO', WIDTH / 2, 119);
  }
  if (draw.event.name) {
    context.fillStyle = '#fff5e8';
    title(context, draw.event.name, 190, { max: 37, min: 25, width: 880, rows: 2, family: SANS });
  }
  if (photo) {
    cover(context, photo, 104, 241, 872, 362);
  } else {
    context.beginPath();
    context.arc(WIDTH / 2, 434, 117, 0, Math.PI * 2);
    context.fillStyle = `${theme.highlight}17`;
    context.fill();
    context.strokeStyle = `${theme.highlight}aa`;
    context.stroke();
    context.fillStyle = theme.highlight;
    context.font = `130px ${SERIF}`;
    context.fillText(theme.symbol, WIDTH / 2, 429);
  }

  context.fillStyle = theme.highlight;
  context.font = `700 28px ${SANS}`;
  context.fillText('GANADOR DEL SORTEO', WIDTH / 2, 675);
  context.fillStyle = '#fff5e8';
  title(context, draw.winner.label, 796, { max: 112, min: 62, width: 884, rows: 2, family: SERIF });
  if (draw.winner.name) {
    context.font = `500 27px ${SANS}`;
    context.fillStyle = theme.highlight;
    context.fillText(`Boleto ${draw.winner.code}`, WIDTH / 2, 907, 844);
  }
  if (draw.prize) {
    context.fillStyle = `${theme.highlight}21`;
    rounded(context, 104, 960, 872, 168, 25);
    context.fill();
    context.fillStyle = theme.highlight;
    context.font = `700 22px ${SANS}`;
    context.fillText('PREMIO', WIDTH / 2, 995);
    context.fillStyle = '#fff5e8';
    title(context, draw.prize.name, 1064, { max: 54, min: 34, width: 800, rows: 2, family: SERIF });
  }
  context.fillStyle = '#e8dcc9';
  context.font = `500 24px ${SANS}`;
  const date = new Intl.DateTimeFormat('es-MX', { dateStyle: 'long' }).format(new Date(draw.timestamp));
  context.fillText(date, WIDTH / 2, 1204);
  context.fillStyle = theme.highlight;
  context.font = `700 20px ${SANS}`;
  context.fillText('eventorastudio.com/ruletas/rifas', WIDTH / 2, 1246);

  const blob = await canvasBlob(canvas, 'image/png');
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const filename = (draw.event.name || 'eventora').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 50) || 'eventora';
  link.href = url;
  link.download = `${filename}-ganador-${draw.round}.png`;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
