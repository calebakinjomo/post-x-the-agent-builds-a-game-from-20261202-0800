import { chromium } from "playwright-core";
import path from "node:path";
import fs from "node:fs";

const R = "/home/hatch/workspace/makefun/post-x-the-agent-builds-a-game-from-20261202-0800-scratch/render";
const GAME = "/home/hatch/workspace/makefun/post-x-the-agent-builds-a-game-from-20261202-0800/game/index.html";
const EXE = "/home/hatch/.cache/ms-playwright/chromium-1148/chrome-linux/chrome";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await chromium.launch({ executablePath: EXE, args: ["--no-sandbox"] });

// ---- shot 1: the prompt typing (4 s) ----
{
  const ctx = await browser.newContext({
    viewport: { width: 1080, height: 1920 },
    recordVideo: { dir: path.join(R, "s1"), size: { width: 1080, height: 1920 } },
  });
  const page = await ctx.newPage();
  await page.goto("file://" + path.join(R, "shot1.html"));
  await sleep(4200);
  await ctx.close();
  console.log("shot1 done");
}

// ---- shot 2: agent working terminal (10 s) ----
{
  const ctx = await browser.newContext({
    viewport: { width: 1080, height: 1920 },
    recordVideo: { dir: path.join(R, "s2"), size: { width: 1080, height: 1920 } },
  });
  const page = await ctx.newPage();
  await page.goto("file://" + path.join(R, "shot2.html"));
  await sleep(10200);
  await ctx.close();
  console.log("shot2 done");
}

// ---- shot 3: real gameplay, scripted driver (16 s) ----
{
  const ctx = await browser.newContext({
    viewport: { width: 540, height: 960 },
    recordVideo: { dir: path.join(R, "s3"), size: { width: 540, height: 960 } },
  });
  const page = await ctx.newPage();
  await page.goto("file://" + GAME);
  await sleep(600);
  await page.keyboard.press("Space"); // start the game
  const held = new Set();
  async function setKeys(want) {
    for (const k of ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"]) {
      if (want.has(k) && !held.has(k)) { await page.keyboard.down(k); held.add(k); }
      if (!want.has(k) && held.has(k)) { await page.keyboard.up(k); held.delete(k); }
    }
  }
  const t0 = Date.now();
  let lastScore = 0;
  while (Date.now() - t0 < 16000) {
    const st = await page.evaluate(() => window.__starfall.state());
    if (!st.alive) break;
    const elapsed = Date.now() - t0;
    const want = new Set();
    if (elapsed > 13000) {
      // finale: steer INTO the meteor about to reach the ship's height
      let bestM = null, bt = 1e9;
      for (const m of st.meteors) {
        if (m.y >= st.ship.y - 40) continue;
        const tt = (st.ship.y - m.y) / m.vy;
        if (tt < bt) { bt = tt; bestM = m; }
      }
      if (bestM) {
        const px = bestM.x + (bestM.vx || 0) * bt;
        if (px < st.ship.x - 8) want.add("ArrowLeft");
        else if (px > st.ship.x + 8) want.add("ArrowRight");
      }
    } else {
      // dodge: predict each meteor's x when it reaches the ship's height
      let threat = null, threatPx = 0;
      for (const m of st.meteors) {
        if (m.y >= st.ship.y - 40) continue;
        const tt = (st.ship.y - m.y) / m.vy;
        if (tt > 130) continue;
        const px = m.x + (m.vx || 0) * tt;
        if (Math.abs(px - st.ship.x) < m.r + 55) { threat = m; threatPx = px; break; }
      }
      if (threat) {
        // run to the side with more room
        const leftRoom = st.ship.x - 50, rightRoom = 1080 - 50 - st.ship.x;
        if (threatPx >= st.ship.x) { if (leftRoom > 120) want.add("ArrowLeft"); else want.add("ArrowRight"); }
        else { if (rightRoom > 120) want.add("ArrowRight"); else want.add("ArrowLeft"); }
      } else {
        // chase the lowest star (closest to arriving)
        let bestS = null;
        for (const s of st.stars) { if (!bestS || s.y > bestS.y) bestS = s; }
        if (bestS) {
          if (bestS.x < st.ship.x - 25) want.add("ArrowLeft");
          else if (bestS.x > st.ship.x + 25) want.add("ArrowRight");
        }
      }
    }
    await setKeys(want);
    if (st.score !== lastScore) { lastScore = st.score; console.log("score:", st.score, "t:", ((Date.now() - t0) / 1000).toFixed(1)); }
    await sleep(40);
  }
  const end = await page.evaluate(() => window.__starfall.state());
  console.log("gameplay end-state:", JSON.stringify({ alive: end.alive, score: end.score, best: end.best }));
  // hold the final frame (game over screen) for a beat
  await sleep(1500);
  await setKeys(new Set());
  await ctx.close();
  console.log("shot3 done");
}

await browser.close();
console.log("ALL SHOTS DONE");
