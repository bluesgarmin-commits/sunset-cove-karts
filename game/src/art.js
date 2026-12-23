// Kart and prop painting: chunky top-down karts with long sunset shadows,
// a golden Nailong at the wheel of the player's kart, helmeted rivals,
// glowing item boxes and banana peels.

export const KART_COLORS = [
  { body: '#f2b63c', dark: '#c47f1d', trim: '#7c2d3e' }, // player: golden
  { body: '#e4573d', dark: '#b23a26', trim: '#f6ead2' },
  { body: '#4ea5c9', dark: '#2f7ba0', trim: '#123c52' },
  { body: '#7fb069', dark: '#54824a', trim: '#f6ead2' },
  { body: '#c97fb8', dark: '#9c5790', trim: '#4a2144' },
  { body: '#3e6fb0', dark: '#2a4f82', trim: '#ffd94d' },
  { body: '#e8e2d2', dark: '#b8ae96', trim: '#e4573d' },
  { body: '#5a4a8a', dark: '#3e3166', trim: '#8fe3d4' },
];

// The player's driver: pixel Nailong — golden pear-shaped body, cream
// belly, orange chin, big teal eyes, small dark-brown hands on the wheel.
function drawNailong(ctx, t) {
  ctx.save();
  ctx.translate(-4, 0);
  const bob = Math.sin(t * 9) * 1.1;
  ctx.translate(0, bob * 0.4);
  // Pear body (head and body in one), nose pointing +x.
  const body = ctx.createRadialGradient(6, -8, 4, 0, 0, 30);
  body.addColorStop(0, '#ffd968'); body.addColorStop(0.7, '#f2b63c'); body.addColorStop(1, '#dd9a26');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(24, 0);
  ctx.bezierCurveTo(24, -17, 8, -25, -6, -23);
  ctx.bezierCurveTo(-24, -20, -30, -9, -30, 0);
  ctx.bezierCurveTo(-30, 9, -24, 20, -6, 23);
  ctx.bezierCurveTo(8, 25, 24, 17, 24, 0);
  ctx.fill();
  // Cream belly patch.
  ctx.fillStyle = '#fdf3d8';
  ctx.beginPath(); ctx.ellipse(-9, 0, 15, 13.5, 0, 0, Math.PI * 2); ctx.fill();
  // Orange chin at the front.
  ctx.fillStyle = '#f08a2e';
  ctx.beginPath(); ctx.ellipse(19, 0, 8.5, 10, 0, 0, Math.PI * 2); ctx.fill();
  // Big teal eyes with cross pupils, looking down the track.
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.ellipse(11, side * 10.5, 7.6, 6.4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#159a8c';
    ctx.beginPath(); ctx.arc(13.5, side * 10.5, 4.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#0d3f3a';
    ctx.fillRect(12.6, side * 10.5 - 3.4, 1.9, 6.8);
    ctx.fillRect(10.4, side * 10.5 - 0.95, 6.4, 1.9);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(15.2, side * 10.5 - 2, 1.5, 0, Math.PI * 2); ctx.fill();
  }
  // Small dark-brown hands gripping the wheel.
  ctx.fillStyle = '#5b3a24';
  for (const side of [-1, 1]) {
    ctx.beginPath(); ctx.arc(17, side * 17, 5.4, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawHelmetDriver(ctx, color, ears) {
  ctx.save();
  ctx.translate(-4, 0);
  // Suit shoulders.
  ctx.fillStyle = color.trim;
  ctx.beginPath(); ctx.ellipse(-8, 0, 17, 19, 0, 0, Math.PI * 2); ctx.fill();
  // Helmet dome with a stripe and visor.
  const dome = ctx.createRadialGradient(6, -8, 3, 0, 0, 24);
  dome.addColorStop(0, '#ffffff'); dome.addColorStop(0.35, color.body); dome.addColorStop(1, color.dark);
  ctx.fillStyle = dome;
  ctx.beginPath(); ctx.arc(2, 0, 19, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = color.trim;
  ctx.fillRect(-16, -4.5, 37, 9);
  ctx.fillStyle = 'rgba(18,28,44,0.92)';
  ctx.beginPath(); ctx.ellipse(13, 0, 8, 13, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(160,220,255,0.75)';
  ctx.beginPath(); ctx.ellipse(15.5, -4, 3.4, 6, 0.3, 0, Math.PI * 2); ctx.fill();
  if (ears === 'cat') {
    ctx.fillStyle = color.dark;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(-12, side * 12); ctx.lineTo(-22, side * 24); ctx.lineTo(-2, side * 18);
      ctx.closePath(); ctx.fill();
    }
  } else if (ears === 'fin') {
    ctx.fillStyle = color.dark;
    ctx.beginPath();
    ctx.moveTo(-14, 0); ctx.lineTo(-30, -7); ctx.lineTo(-27, 7);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

// One kart, drawn facing +x at the origin. `kart` carries colour index,
// steering lean, boost flame and spin state from the simulation.
export function drawKart(ctx, kart, t) {
  const color = KART_COLORS[kart.colorIndex % KART_COLORS.length];
  ctx.save();
  ctx.translate(kart.x, kart.y);
  // Long sunset shadow, cast to the south-east.
  ctx.save();
  ctx.translate(17, 21); ctx.rotate(kart.angle);
  ctx.fillStyle = 'rgba(26,34,40,0.34)';
  ctx.beginPath(); ctx.ellipse(0, 0, 47, 30, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  ctx.rotate(kart.angle + (kart.spinAngle || 0));
  const lean = (kart.steerVisual || 0) * 0.10;
  ctx.transform(1, lean * 0.35, 0, 1, 0, 0);

  // Boost flames from the exhausts.
  if (kart.boostTime > 0) {
    const flick = 0.75 + Math.sin(t * 47 + kart.colorIndex * 9) * 0.3;
    for (const side of [-1, 1]) {
      const grad = ctx.createLinearGradient(-40, side * 11, -40 - 58 * flick, side * 11);
      grad.addColorStop(0, 'rgba(255,240,180,0.95)');
      grad.addColorStop(0.35, 'rgba(255,150,50,0.9)');
      grad.addColorStop(1, 'rgba(230,70,40,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(-40, side * 11 - 7);
      ctx.lineTo(-40 - 58 * flick, side * 11);
      ctx.lineTo(-40, side * 11 + 7);
      ctx.closePath(); ctx.fill();
    }
  }

  // Wheels with hubcaps; front pair steers.
  const wheel = (x, y, steer) => {
    ctx.save(); ctx.translate(x, y); ctx.rotate(steer);
    ctx.fillStyle = '#22242b';
    ctx.beginPath(); ctx.roundRect(-13, -8.5, 26, 17, 6); ctx.fill();
    ctx.fillStyle = '#3a3d47';
    ctx.beginPath(); ctx.roundRect(-13, -8.5, 26, 6, 3); ctx.fill();
    ctx.fillStyle = '#c9ccd4';
    ctx.beginPath(); ctx.arc(0, 0, 5.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#7d828f';
    ctx.beginPath(); ctx.arc(0, 0, 2.4, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  };
  const steer = (kart.steerVisual || 0) * 0.42;
  wheel(27, -27, steer); wheel(27, 27, steer);
  wheel(-28, -28, 0); wheel(-28, 28, 0);

  // Chassis: floor pan, side pods, nose cone.
  ctx.fillStyle = '#2b2b33';
  ctx.beginPath(); ctx.roundRect(-40, -25, 82, 50, 13); ctx.fill();
  const bodyGrad = ctx.createLinearGradient(0, -26, 0, 26);
  bodyGrad.addColorStop(0, color.body); bodyGrad.addColorStop(0.55, color.body); bodyGrad.addColorStop(1, color.dark);
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(48, 0);
  ctx.bezierCurveTo(46, -15, 34, -21, 16, -22);
  ctx.lineTo(-26, -24);
  ctx.bezierCurveTo(-40, -24, -44, -14, -44, 0);
  ctx.bezierCurveTo(-44, 14, -40, 24, -26, 24);
  ctx.lineTo(16, 22);
  ctx.bezierCurveTo(34, 21, 46, 15, 48, 0);
  ctx.fill();
  // Racing stripe down the nose.
  ctx.fillStyle = color.trim;
  ctx.beginPath();
  ctx.moveTo(47, 0); ctx.lineTo(18, -6.5); ctx.lineTo(18, 6.5);
  ctx.closePath(); ctx.fill();
  // Side pods and rear spoiler.
  ctx.fillStyle = color.dark;
  ctx.beginPath(); ctx.roundRect(-18, -29, 34, 11, 5); ctx.fill();
  ctx.beginPath(); ctx.roundRect(-18, 18, 34, 11, 5); ctx.fill();
  ctx.fillStyle = color.trim;
  ctx.beginPath(); ctx.roundRect(-50, -27, 11, 54, 4); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.save(); ctx.translate(-44.5, 0); ctx.rotate(Math.PI / 2);
  ctx.fillText(String(kart.number), 0, 0);
  ctx.restore();
  // Seat and steering wheel.
  ctx.fillStyle = '#33333d';
  ctx.beginPath(); ctx.ellipse(-13, 0, 19, 17, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#191b21'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(13, 0, 10.5, 0, Math.PI * 2); ctx.stroke();
  ctx.lineWidth = 3.4;
  ctx.beginPath(); ctx.moveTo(13, -10); ctx.lineTo(13, 10); ctx.stroke();

  if (kart.isPlayer) drawNailong(ctx, t);
  else drawHelmetDriver(ctx, color, kart.ears);

  // Exhaust pipes.
  ctx.fillStyle = '#9aa0ab';
  for (const side of [-1, 1]) {
    ctx.beginPath(); ctx.roundRect(-46, side * 11 - 4, 9, 8, 3); ctx.fill();
  }
  ctx.restore();

  // Shield bubble over the whole kart.
  if (kart.shieldTime > 0) {
    ctx.save();
    ctx.translate(kart.x, kart.y);
    const pulse = 1 + Math.sin(t * 6 + kart.colorIndex) * 0.035;
    const bubble = ctx.createRadialGradient(-16, -18, 8, 0, 0, 62 * pulse);
    bubble.addColorStop(0, 'rgba(190,240,255,0.10)');
    bubble.addColorStop(0.8, 'rgba(110,205,255,0.20)');
    bubble.addColorStop(1, 'rgba(110,205,255,0.45)');
    ctx.fillStyle = bubble;
    ctx.beginPath(); ctx.arc(0, 0, 62 * pulse, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(200,245,255,0.85)'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.arc(0, 0, 62 * pulse, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(0, 0, 54 * pulse, Math.PI * 1.08, Math.PI * 1.42); ctx.stroke();
    ctx.restore();
  }
}

// A floating, spinning item box with a question mark and a soft glow.
export function drawItemBox(ctx, x, y, t, phase = 0) {
  const bob = Math.sin(t * 3.1 + phase) * 4;
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = 'rgba(26,34,40,0.30)';
  ctx.beginPath(); ctx.ellipse(7, 17, 24, 9, 0, 0, Math.PI * 2); ctx.fill();
  const glow = ctx.createRadialGradient(0, bob, 4, 0, bob, 46);
  glow.addColorStop(0, 'rgba(255,220,130,0.55)');
  glow.addColorStop(1, 'rgba(255,220,130,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(0, bob, 46, 0, Math.PI * 2); ctx.fill();
  ctx.translate(0, bob);
  ctx.rotate(Math.sin(t * 2.2 + phase) * 0.16);
  const box = ctx.createLinearGradient(-21, -21, 21, 21);
  box.addColorStop(0, '#ffe9a8'); box.addColorStop(0.5, '#f7b733'); box.addColorStop(1, '#e08a1e');
  ctx.fillStyle = box;
  ctx.beginPath(); ctx.roundRect(-21, -21, 42, 42, 9); ctx.fill();
  ctx.strokeStyle = '#fff3cf'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.roundRect(-21, -21, 42, 42, 9); ctx.stroke();
  ctx.strokeStyle = 'rgba(146,84,16,0.65)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(-15, -15, 30, 30, 6); ctx.stroke();
  ctx.fillStyle = '#7c2d3e';
  ctx.font = 'bold 30px Georgia, serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('?', 0, 2);
  ctx.restore();
}

// A dropped banana peel, bright enough to read at speed.
export function drawBanana(ctx, x, y, angle, t) {
  ctx.save();
  ctx.translate(x, y); ctx.rotate(angle);
  ctx.fillStyle = 'rgba(26,34,40,0.30)';
  ctx.beginPath(); ctx.ellipse(5, 8, 20, 8, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffd94d';
  for (const a of [-0.85, 0, 0.85]) {
    ctx.save(); ctx.rotate(a);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(16, -7, 24, 3);
    ctx.quadraticCurveTo(13, 3, 2, 6);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = '#e8a91c';
  ctx.beginPath(); ctx.arc(0, 0, 6.4, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#7a5230'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(-4, -8, -2, -14); ctx.stroke();
  if (Math.sin(t * 5 + x) > 0.72) {
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.beginPath(); ctx.arc(12, -10, 2.6, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

// Item icons for the HUD slot.
export function drawItemIcon(ctx, kind, x, y, size) {
  ctx.save();
  ctx.translate(x, y);
  const s = size / 44;
  ctx.scale(s, s);
  if (kind === 'turbo') {
    const grad = ctx.createLinearGradient(0, -20, 0, 20);
    grad.addColorStop(0, '#ffd94d'); grad.addColorStop(1, '#e4573d');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(4, -21); ctx.lineTo(-13, 5); ctx.lineTo(-2, 5);
    ctx.lineTo(-7, 21); ctx.lineTo(14, -6); ctx.lineTo(2, -6);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(255,243,207,0.9)'; ctx.lineWidth = 2; ctx.stroke();
  } else if (kind === 'shield') {
    const grad = ctx.createRadialGradient(-6, -8, 3, 0, 0, 21);
    grad.addColorStop(0, 'rgba(210,248,255,0.95)');
    grad.addColorStop(0.7, 'rgba(110,205,255,0.75)');
    grad.addColorStop(1, 'rgba(70,150,220,0.9)');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(0, 0, 19, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#e6fbff'; ctx.lineWidth = 2.4; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = 3.6;
    ctx.beginPath(); ctx.arc(0, 0, 13.5, Math.PI * 1.05, Math.PI * 1.45); ctx.stroke();
  } else if (kind === 'banana') {
    ctx.rotate(-0.5);
    drawBanana(ctx, 0, 2, 0, 0);
  }
  ctx.restore();
}
