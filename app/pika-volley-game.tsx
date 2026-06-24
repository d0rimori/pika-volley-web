'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

type Player = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
  cheek: string;
  facing: 1 | -1;
};

type Ball = { x: number; y: number; vx: number; vy: number; radius: number };

type GameState = {
  left: Player;
  right: Player;
  ball: Ball;
  leftScore: number;
  rightScore: number;
  message: string;
  servingTo: 'left' | 'right';
  particles: Array<{ x: number; y: number; vx: number; vy: number; life: number }>;
};

const WIDTH = 960;
const HEIGHT = 540;
const GROUND = 456;
const NET_X = WIDTH / 2;
const NET_TOP = 292;
const NET_WIDTH = 18;
const GRAVITY = 0.72;
const MAX_SCORE = 10;

const keys = new Set<string>();

function makeState(servingTo: 'left' | 'right' = 'left', leftScore = 0, rightScore = 0): GameState {
  const ballX = servingTo === 'left' ? 265 : 695;
  return {
    left: { x: 220, y: GROUND, vx: 0, vy: 0, radius: 42, color: '#ffe34f', cheek: '#ff5c7a', facing: 1 },
    right: { x: 740, y: GROUND, vx: 0, vy: 0, radius: 42, color: '#fff176', cheek: '#ff6d6d', facing: -1 },
    ball: { x: ballX, y: 210, vx: servingTo === 'left' ? 3.4 : -3.4, vy: -3.5, radius: 22 },
    leftScore,
    rightScore,
    servingTo,
    message: '공을 떨어뜨리지 말고 10점 먼저 따면 승리!',
    particles: [],
  };
}

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

function circleHit(ball: Ball, player: Player) {
  const dx = ball.x - player.x;
  const dy = ball.y - (player.y - 25);
  const dist = Math.hypot(dx, dy);
  return { hit: dist < ball.radius + player.radius, dx, dy, dist: dist || 1 };
}

function drawLightning(ctx: CanvasRenderingContext2D, x: number, y: number, flip = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(flip, 1);
  ctx.fillStyle = '#5b3600';
  ctx.beginPath();
  ctx.moveTo(0, -5);
  ctx.lineTo(22, 8);
  ctx.lineTo(8, 12);
  ctx.lineTo(30, 30);
  ctx.lineTo(-2, 13);
  ctx.lineTo(12, 8);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawPlayer(ctx: CanvasRenderingContext2D, p: Player, name: string) {
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  ctx.ellipse(0, 10, 50, 13, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = p.color;
  ctx.strokeStyle = '#5b3600';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(0, -26, p.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = p.color;
  ctx.beginPath();
  ctx.moveTo(-25, -62);
  ctx.lineTo(-12, -110);
  ctx.lineTo(2, -64);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(25, -62);
  ctx.lineTo(12, -110);
  ctx.lineTo(-2, -64);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#5b3600';
  ctx.beginPath();
  ctx.moveTo(-12, -103);
  ctx.lineTo(-9, -84);
  ctx.lineTo(-17, -88);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(12, -103);
  ctx.lineTo(9, -84);
  ctx.lineTo(17, -88);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#251500';
  ctx.beginPath();
  ctx.arc(-15, -35, 5, 0, Math.PI * 2);
  ctx.arc(15, -35, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = p.cheek;
  ctx.beginPath();
  ctx.arc(-29, -22, 9, 0, Math.PI * 2);
  ctx.arc(29, -22, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#251500';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, -22, 10, 0.15, Math.PI - 0.15);
  ctx.stroke();

  drawLightning(ctx, -53, -30, -1);
  drawLightning(ctx, 53, -30, 1);

  ctx.fillStyle = '#ffffff';
  ctx.font = '700 18px Arial';
  ctx.textAlign = 'center';
  ctx.fillText(name, 0, 42);
  ctx.restore();
}

function drawGame(ctx: CanvasRenderingContext2D, state: GameState) {
  const sky = ctx.createLinearGradient(0, 0, 0, HEIGHT);
  sky.addColorStop(0, '#7adfff');
  sky.addColorStop(0.58, '#b7ecff');
  sky.addColorStop(1, '#77c564');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  for (const cloud of [120, 360, 735]) {
    ctx.beginPath();
    ctx.arc(cloud, 92, 28, 0, Math.PI * 2);
    ctx.arc(cloud + 34, 84, 38, 0, Math.PI * 2);
    ctx.arc(cloud + 74, 98, 26, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = '#58b04b';
  ctx.fillRect(0, GROUND + 8, WIDTH, HEIGHT - GROUND);
  ctx.fillStyle = '#f1d175';
  ctx.fillRect(0, GROUND - 8, WIDTH, 28);
  ctx.strokeStyle = 'rgba(89,57,0,0.35)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, GROUND + 12);
  ctx.lineTo(WIDTH, GROUND + 12);
  ctx.stroke();

  ctx.fillStyle = '#6b4724';
  ctx.fillRect(NET_X - NET_WIDTH / 2, NET_TOP, NET_WIDTH, GROUND - NET_TOP + 18);
  ctx.fillStyle = 'rgba(255,255,255,0.72)';
  ctx.fillRect(NET_X - 5, NET_TOP + 9, 10, GROUND - NET_TOP - 3);
  ctx.strokeStyle = 'rgba(255,255,255,0.68)';
  ctx.lineWidth = 2;
  for (let y = NET_TOP + 20; y < GROUND; y += 24) {
    ctx.beginPath();
    ctx.moveTo(NET_X - 34, y);
    ctx.lineTo(NET_X + 34, y);
    ctx.stroke();
  }
  for (let x = NET_X - 30; x <= NET_X + 30; x += 15) {
    ctx.beginPath();
    ctx.moveTo(x, NET_TOP + 8);
    ctx.lineTo(x, GROUND);
    ctx.stroke();
  }

  state.particles.forEach((spark) => {
    ctx.fillStyle = `rgba(255, 247, 64, ${spark.life / 24})`;
    ctx.beginPath();
    ctx.arc(spark.x, spark.y, 3 + spark.life / 8, 0, Math.PI * 2);
    ctx.fill();
  });

  drawPlayer(ctx, state.left, '1P');
  drawPlayer(ctx, state.right, '2P');

  const ballGradient = ctx.createRadialGradient(state.ball.x - 8, state.ball.y - 9, 4, state.ball.x, state.ball.y, state.ball.radius + 8);
  ballGradient.addColorStop(0, '#ffffff');
  ballGradient.addColorStop(0.34, '#fff678');
  ballGradient.addColorStop(1, '#ff9d18');
  ctx.fillStyle = ballGradient;
  ctx.strokeStyle = '#9c5500';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(state.ball.x, state.ball.y, state.ball.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = 'rgba(156,85,0,0.7)';
  ctx.beginPath();
  ctx.arc(state.ball.x, state.ball.y, 11, -0.9, 0.9);
  ctx.stroke();

  ctx.fillStyle = 'rgba(20,13,48,0.72)';
  ctx.fillRect(0, 0, WIDTH, 46);
  ctx.fillStyle = '#ffe84d';
  ctx.font = '900 24px Arial';
  ctx.textAlign = 'center';
  ctx.fillText(`${state.leftScore}  :  ${state.rightScore}`, WIDTH / 2, 31);
}

function updateGame(state: GameState) {
  const players = [state.left, state.right];
  const leftInput = (keys.has('a') ? -1 : 0) + (keys.has('d') ? 1 : 0);
  const rightInput = (keys.has('arrowleft') ? -1 : 0) + (keys.has('arrowright') ? 1 : 0);

  state.left.vx = leftInput * 6;
  state.right.vx = rightInput * 6;
  if ((keys.has('w') || keys.has(' ')) && state.left.y >= GROUND - 1) state.left.vy = -14;
  if (keys.has('arrowup') && state.right.y >= GROUND - 1) state.right.vy = -14;

  players.forEach((p, index) => {
    p.vy += GRAVITY;
    p.x += p.vx;
    p.y += p.vy;
    p.y = Math.min(GROUND, p.y);
    if (p.y >= GROUND) p.vy = 0;
    const minX = index === 0 ? p.radius : NET_X + NET_WIDTH + p.radius;
    const maxX = index === 0 ? NET_X - NET_WIDTH - p.radius : WIDTH - p.radius;
    p.x = clamp(p.x, minX, maxX);
  });

  const ball = state.ball;
  ball.vy += GRAVITY * 0.64;
  ball.x += ball.vx;
  ball.y += ball.vy;
  ball.vx *= 0.997;

  if (ball.x < ball.radius) { ball.x = ball.radius; ball.vx = Math.abs(ball.vx) * 0.9; }
  if (ball.x > WIDTH - ball.radius) { ball.x = WIDTH - ball.radius; ball.vx = -Math.abs(ball.vx) * 0.9; }
  if (ball.y < ball.radius + 46) { ball.y = ball.radius + 46; ball.vy = Math.abs(ball.vy); }

  if (ball.x + ball.radius > NET_X - NET_WIDTH / 2 && ball.x - ball.radius < NET_X + NET_WIDTH / 2 && ball.y + ball.radius > NET_TOP) {
    if (ball.y < NET_TOP + 15 && ball.vy > 0) {
      ball.y = NET_TOP - ball.radius;
      ball.vy = -Math.abs(ball.vy) * 0.78;
    } else if (ball.x < NET_X) {
      ball.x = NET_X - NET_WIDTH / 2 - ball.radius;
      ball.vx = -Math.abs(ball.vx) * 0.8;
    } else {
      ball.x = NET_X + NET_WIDTH / 2 + ball.radius;
      ball.vx = Math.abs(ball.vx) * 0.8;
    }
  }

  players.forEach((p) => {
    const hit = circleHit(ball, p);
    if (!hit.hit) return;
    const nx = hit.dx / hit.dist;
    const ny = hit.dy / hit.dist;
    ball.x = p.x + nx * (ball.radius + p.radius + 2);
    ball.y = p.y - 25 + ny * (ball.radius + p.radius + 2);
    ball.vx = nx * 9.5 + p.vx * 0.45;
    ball.vy = Math.min(-7, ny * 9.5 + p.vy * 0.2 - 2);
    state.message = '짜릿한 리시브! ⚡';
    for (let i = 0; i < 9; i += 1) {
      state.particles.push({ x: ball.x, y: ball.y, vx: (Math.random() - 0.5) * 5, vy: (Math.random() - 0.5) * 5, life: 24 });
    }
  });

  state.particles = state.particles
    .map((p) => ({ ...p, x: p.x + p.vx, y: p.y + p.vy, vy: p.vy + 0.08, life: p.life - 1 }))
    .filter((p) => p.life > 0)
    .slice(-80);

  if (ball.y + ball.radius >= GROUND + 8) {
    const leftGetsPoint = ball.x > NET_X;
    if (leftGetsPoint) state.leftScore += 1;
    else state.rightScore += 1;
    const winner = state.leftScore >= MAX_SCORE ? '1P 승리!' : state.rightScore >= MAX_SCORE ? '2P 승리!' : '';
    const nextServing = leftGetsPoint ? 'right' : 'left';
    const newState = winner ? makeState('left', 0, 0) : makeState(nextServing, state.leftScore, state.rightScore);
    newState.message = winner || `${leftGetsPoint ? '1P' : '2P'} 득점! R 없이 바로 계속됩니다.`;
    Object.assign(state, newState);
  }
}

export default function PikaVolleyGame() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const gameRef = useRef<GameState>(makeState());
  const [score, setScore] = useState({ left: 0, right: 0, message: '공을 떨어뜨리지 말고 10점 먼저 따면 승리!' });

  const reset = useCallback(() => {
    gameRef.current = makeState();
    setScore({ left: 0, right: 0, message: gameRef.current.message });
  }, []);

  useEffect(() => {
    const down = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();
      if (['a', 'd', 'w', ' ', 'arrowleft', 'arrowright', 'arrowup', 'r'].includes(key)) event.preventDefault();
      if (key === 'r') reset();
      keys.add(key);
    };
    const up = (event: KeyboardEvent) => keys.delete(event.key.toLowerCase());
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      keys.clear();
    };
  }, [reset]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    let raf = 0;
    let tick = 0;
    const loop = () => {
      updateGame(gameRef.current);
      drawGame(ctx, gameRef.current);
      tick += 1;
      if (tick % 8 === 0) {
        const g = gameRef.current;
        setScore({ left: g.leftScore, right: g.rightScore, message: g.message });
      }
      raf = requestAnimationFrame(loop);
    };
    loop();
    return () => cancelAnimationFrame(raf);
  }, []);

  const pressKey = (key: string, pressed: boolean) => {
    if (pressed) keys.add(key);
    else keys.delete(key);
  };

  return (
    <main className="game-shell">
      <section className="hero">
        <div>
          <p className="kicker">BROWSER MINI VOLLEY</p>
          <h1>피카 배구</h1>
          <p className="subtitle">키보드 하나로 둘이 붙는 짜릿한 미니 배구. 먼저 10점을 따면 이깁니다.</p>
        </div>
        <div className="score-card" aria-label="현재 점수">
          <div><strong>1P</strong><span className="score-number">{score.left}</span></div>
          <span className="score-divider">:</span>
          <div><strong>2P</strong><span className="score-number">{score.right}</span></div>
        </div>
      </section>

      <section className="stage-wrap">
        <canvas ref={canvasRef} width={WIDTH} height={HEIGHT} aria-label="피카 배구 게임 화면" />
      </section>

      <section className="panel">
        <div className="status">
          <b>상태:</b> {score.message}
          <div className="controls" style={{ marginTop: 10 }}>
            <span className="key">1P: A/D 이동</span>
            <span className="key">1P: W 점프</span>
            <span className="key">2P: ←/→ 이동</span>
            <span className="key">2P: ↑ 점프</span>
            <span className="key">R 새 경기</span>
          </div>
        </div>
        <button className="restart" onClick={reset}>새 경기 시작</button>
      </section>

      <section className="mobile-pad" aria-label="모바일 보조 조작 버튼">
        <div className="pad-group">
          <button onPointerDown={() => pressKey('a', true)} onPointerUp={() => pressKey('a', false)} onPointerLeave={() => pressKey('a', false)}>◀</button>
          <button onPointerDown={() => pressKey('w', true)} onPointerUp={() => pressKey('w', false)} onPointerLeave={() => pressKey('w', false)}>점프</button>
          <button onPointerDown={() => pressKey('d', true)} onPointerUp={() => pressKey('d', false)} onPointerLeave={() => pressKey('d', false)}>▶</button>
        </div>
        <div className="pad-group">
          <button onPointerDown={() => pressKey('arrowleft', true)} onPointerUp={() => pressKey('arrowleft', false)} onPointerLeave={() => pressKey('arrowleft', false)}>◀</button>
          <button onPointerDown={() => pressKey('arrowup', true)} onPointerUp={() => pressKey('arrowup', false)} onPointerLeave={() => pressKey('arrowup', false)}>점프</button>
          <button onPointerDown={() => pressKey('arrowright', true)} onPointerUp={() => pressKey('arrowright', false)} onPointerLeave={() => pressKey('arrowright', false)}>▶</button>
        </div>
      </section>
    </main>
  );
}
