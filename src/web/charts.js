(() => {
  'use strict';

  const VARIANT_META = {
    helmet_original: { name: '战损头盔 · 原版基准', short: '头盔 原版基准', groupZh: '战损头盔', methodZh: '原版基准', kind: 'baseline' },
    helmet_remesh_dense_uvproj: { name: '战损头盔 · 加密重网格 1.3%', short: '头盔 加密 1.3%', groupZh: '战损头盔', methodZh: '重网格+重投影', kind: 'remesh' },
    helmet_remesh_matched_raw: { name: '战损头盔 · 重网格 1.9% 直接采样', short: '重网格 1.9% 原生', groupZh: '战损头盔', methodZh: '重网格 (无修复)', kind: 'remesh_raw' },
    helmet_remesh_matched_uvproj: { name: '战损头盔 · 重网格 1.9% + 重投影', short: '重网格 1.9% + 重投影', groupZh: '战损头盔', methodZh: '重网格+重投影', kind: 'remesh' },
    helmet_remesh_coarse_uvproj: { name: '战损头盔 · 轻量重网格 2.6%', short: '轻量重网格 2.6%', groupZh: '战损头盔', methodZh: '重网格+重投影', kind: 'remesh' },
    helmet_qem_matched: { name: '战损头盔 · QEM 纹理保真 1.08 万面', short: '头盔 QEM 1.08万', groupZh: '战损头盔', methodZh: 'QEM 简化', kind: 'qem' },
    helmet_qem_low: { name: '战损头盔 · QEM 极限 5,000 面', short: '头盔 QEM 5千面', groupZh: '战损头盔', methodZh: 'QEM 简化', kind: 'qem' },
    apollo_original: { name: '阿波罗登月舱 · 原版 CAD', short: '阿波罗 原版 CAD', groupZh: '阿波罗 CAD', methodZh: '原版基准', kind: 'baseline' },
    'apollo_remesh_1.5pct': { name: '阿波罗登月舱 · 重网格 1.5%', short: '阿波罗 重网格 1.5%', groupZh: '阿波罗 CAD', methodZh: '均匀重网格', kind: 'remesh' },
    apollo_qem_30k: { name: '阿波罗登月舱 · QEM 3.00 万面', short: '阿波罗 QEM 3万', groupZh: '阿波罗 CAD', methodZh: 'QEM 简化', kind: 'qem' },
  };

  let sortState = { col: 'triangles_count', dir: 'desc' };
  let spotlightState = { key: 'helmet_qem_matched', pass: 'shaded' };
  let dashCtx = null;

  function getTooltipEl() {
    return document.getElementById('chart-tooltip');
  }

  function showTooltip(evt, title, rows) {
    const tt = getTooltipEl();
    if (!tt) return;
    tt.innerHTML = `<div class="tt-title">${title}</div>` +
      rows.map(([k, v]) => `<div class="tt-row"><span>${k}</span><strong>${v}</strong></div>`).join('');
    tt.classList.remove('hidden');

    const pad = 14;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const rect = tt.getBoundingClientRect();
    let x = evt.clientX + 14;
    let y = evt.clientY + 14;
    if (x + rect.width > vw - pad) x = evt.clientX - rect.width - 14;
    if (y + rect.height > vh - pad) y = evt.clientY - rect.height - 14;
    tt.style.left = `${Math.max(pad, x)}px`;
    tt.style.top = `${Math.max(pad, y)}px`;
  }

  function hideTooltip() {
    const tt = getTooltipEl();
    if (tt) tt.classList.add('hidden');
  }

  function kindColor(kind) {
    if (kind === 'qem') return 'var(--good)';
    if (kind === 'remesh') return 'var(--accent)';
    if (kind === 'remesh_raw') return 'var(--bad)';
    return 'var(--text-secondary)';
  }

  function parseRows(metricsMap, filterGroup) {
    const all = Object.values(metricsMap || {});
    return all
      .filter((r) => filterGroup === 'all' || r.model_group === filterGroup)
      .map((r) => {
        const meta = VARIANT_META[r.model_variant] || {
          name: r.model_variant,
          short: r.model_variant,
          groupZh: r.model_group,
          methodZh: r.method,
          kind: 'baseline',
        };
        return {
          raw: r,
          key: r.model_variant,
          group: r.model_group,
          meta,
          verts: Number(r.vertices_count),
          tris: Number(r.triangles_count),
          timeMs: Number(r.render_time_1024_1x_ms),
          minAngle: Number(r.min_angle_mean_deg),
          ar: Number(r.aspect_ratio_mean),
          rms: Number(r.hausdorff_rms_units),
          uvPct: r.uv_corrupt_pct === 'NA' ? null : Number(r.uv_corrupt_pct),
        };
      });
  }

  function renderRibbon(rows, filterGroup) {
    const el = document.getElementById('analytics-kpis');
    if (!el) return;

    const minT = rows.length ? Math.min(...rows.map((r) => r.tris)) : 0;
    const maxT = rows.length ? Math.max(...rows.map((r) => r.tris)) : 0;
    const bestAngleRow = rows.slice().sort((a, b) => b.minAngle - a.minAngle)[0];
    const fastestRow = rows.slice().sort((a, b) => a.timeMs - b.timeMs)[0];

    const c2 = filterGroup === 'apollo_lm'
      ? {
          label: 'QEM 硬边几何优势',
          val: '-35%',
          delta: 'RMS 0.003395',
          deltaCls: 'good',
          barCls: 'good',
          pct: 82,
          foot: '3.00 万面却比 4.65 万面重网格误差更低',
        }
      : {
          label: '同面数 QEM 误差优势',
          val: '4.5×',
          delta: '0.001188 vs 0.005389',
          deltaCls: 'good',
          barCls: 'good',
          pct: 88,
          foot: '同为 10,796 面时，QEM 几何误差显著更低',
        };

    const c3 = filterGroup === 'apollo_lm'
      ? {
          label: 'CAD 面数压缩幅度',
          val: '-69.3%',
          delta: '97.6k → 30.0k',
          deltaCls: 'accent',
          barCls: '',
          pct: 69,
          foot: '保留太阳能板与天线硬折边特征',
        }
      : {
          label: 'UV 重投影漂移降幅',
          val: '-79.5%',
          delta: '30.12% → 6.18%',
          deltaCls: 'warn',
          barCls: 'warn',
          pct: 80,
          foot: '同 1.53 万面下完整救回面罩全息标线',
        };

    el.innerHTML = `
      <div class="mr-cell">
        <div class="mr-label">实验矩阵规模</div>
        <div class="mr-val-row">
          <span class="mr-val">${rows.length} 组</span>
          <span class="mr-delta accent">${minT.toLocaleString()}~${maxT.toLocaleString()} 面</span>
        </div>
        <div class="mr-bar"><span style="width:100%"></span></div>
        <div class="mr-foot">覆盖基准、均匀重网格与 QEM 简化对比</div>
      </div>

      <div class="mr-cell">
        <div class="mr-label">${c2.label}</div>
        <div class="mr-val-row">
          <span class="mr-val">${c2.val}</span>
          <span class="mr-delta ${c2.deltaCls}">${c2.delta}</span>
        </div>
        <div class="mr-bar ${c2.barCls}"><span style="width:${c2.pct}%"></span></div>
        <div class="mr-foot">${c2.foot}</div>
      </div>

      <div class="mr-cell">
        <div class="mr-label">${c3.label}</div>
        <div class="mr-val-row">
          <span class="mr-val">${c3.val}</span>
          <span class="mr-delta ${c3.deltaCls}">${c3.delta}</span>
        </div>
        <div class="mr-bar ${c3.barCls}"><span style="width:${c3.pct}%"></span></div>
        <div class="mr-foot">${c3.foot}</div>
      </div>

      <div class="mr-cell">
        <div class="mr-label">极值表现（规整角 / 最快渲染）</div>
        <div class="mr-val-row">
          <span class="mr-val">${bestAngleRow ? bestAngleRow.minAngle.toFixed(1) + '°' : '--'} · ${fastestRow ? fastestRow.timeMs.toFixed(1) + 'ms' : '--'}</span>
          <span class="mr-delta good">1024px CPU</span>
        </div>
        <div class="mr-bar good"><span style="width:92%"></span></div>
        <div class="mr-foot">${bestAngleRow ? bestAngleRow.meta.short : '--'} / ${fastestRow ? fastestRow.meta.short : '--'}</div>
      </div>
    `;
  }

  // ==================== 5-AXIS RADAR & VARIANT SPOTLIGHT ====================
  function computeRadarScores(row, allRows) {
    const groupRows = allRows.filter((r) => r.group === row.group);
    const minT = Math.min(...groupRows.map((r) => r.tris));
    const maxT = Math.max(...groupRows.map((r) => r.tris));
    const minTime = Math.min(...groupRows.map((r) => r.timeMs));
    const maxTime = Math.max(...groupRows.map((r) => r.timeMs));

    const fidelity = Math.max(12, Math.round(100 * (1 - row.rms / 0.0072)));
    const regularity = Math.max(15, Math.min(100, Math.round((row.minAngle / 44) * 100)));
    const thirdScore = row.group === 'apollo_lm'
      ? Math.max(16, Math.round(100 * (1 - row.rms / 0.0065)))
      : Math.max(8, Math.round(100 * (1 - (row.uvPct || 0) / 34)));
    const leanScore = maxT > minT
      ? Math.round(20 + 80 * (1 - (row.tris - minT) / (maxT - minT)))
      : 60;
    const speedScore = maxTime > minTime
      ? Math.round(32 + 68 * (1 - (row.timeMs - minTime) / (maxTime - minTime)))
      : 75;

    return [
      { label: '几何保真', val: fidelity },
      { label: '网格规整', val: regularity },
      { label: row.group === 'apollo_lm' ? '结构保边' : '贴图完好', val: thirdScore },
      { label: '面数精简', val: leanScore },
      { label: '渲染速度', val: speedScore },
    ];
  }

  function buildRadarSvg(row, allRows) {
    const baseKey = row.group === 'apollo_lm' ? 'apollo_original' : 'helmet_original';
    const baseRow = allRows.find((r) => r.key === baseKey) || row;
    const scores = computeRadarScores(row, allRows);
    const baseScores = computeRadarScores(baseRow, allRows);

    const W = 210;
    const H = 176;
    const cx = 105;
    const cy = 92;
    const R = 52;
    const n = 5;

    const pt = (idx, pct) => {
      const ang = -Math.PI / 2 + (idx * 2 * Math.PI) / n;
      const rad = (pct / 100) * R;
      return [cx + Math.cos(ang) * rad, cy + Math.sin(ang) * rad];
    };

    const rings = [33, 66, 100].map((lv) => {
      const coords = Array.from({ length: n }, (_, i) => pt(i, lv).map((v) => v.toFixed(1)).join(',')).join(' ');
      return `<polygon points="${coords}" fill="none" stroke="var(--border-subtle)" stroke-width="1" />`;
    }).join('');

    const spokes = scores.map((s, i) => {
      const [px, py] = pt(i, 100);
      const [lx, ly] = pt(i, 130);
      const anchor = Math.abs(lx - cx) < 8 ? 'middle' : (lx > cx ? 'start' : 'end');
      return `
        <line x1="${cx}" y1="${cy}" x2="${px.toFixed(1)}" y2="${py.toFixed(1)}" stroke="var(--border-subtle)" stroke-width="1" />
        <text x="${lx.toFixed(1)}" y="${(ly + 3).toFixed(1)}" fill="var(--text-muted)" font-size="10" text-anchor="${anchor}">${s.label}</text>
      `;
    }).join('');

    const baseCoords = baseScores.map((s, i) => pt(i, s.val).map((v) => v.toFixed(1)).join(',')).join(' ');
    const valCoords = scores.map((s, i) => pt(i, s.val).map((v) => v.toFixed(1)).join(',')).join(' ');
    const color = kindColor(row.meta.kind);

    const dots = scores.map((s, i) => {
      const [px, py] = pt(i, s.val);
      return `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="2.7" fill="${color}" stroke="var(--bg-surface)" stroke-width="1.2" />`;
    }).join('');

    return `
      <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${row.meta.name} 五维能力雷达">
        ${rings}
        ${spokes}
        ${row.key !== baseRow.key ? `<polygon points="${baseCoords}" fill="none" stroke="var(--text-muted)" stroke-width="1.2" stroke-dasharray="3,3" opacity="0.65" />` : ''}
        <polygon points="${valCoords}" fill="${color}" fill-opacity="0.18" stroke="${color}" stroke-width="1.8" stroke-linejoin="round" />
        ${dots}
      </svg>
    `;
  }

  function renderSpotlight(key) {
    if (!dashCtx) return;
    const { allRows, onSelectModel } = dashCtx;
    const row = allRows.find((r) => r.key === key) || allRows[0];
    const host = document.getElementById('variant-spotlight');
    if (!host || !row) return;

    spotlightState.key = row.key;
    const thumbSrc = `../../experiments/renders/${row.key}/${spotlightState.pass}.png`;
    const badgeCls = row.meta.kind === 'qem' ? 'qem' : (row.meta.kind === 'remesh_raw' ? 'raw' : (row.meta.kind === 'remesh' ? 'remesh' : ''));
    const thirdLabel = row.uvPct === null ? '最小角 ↑' : '贴图漂移 ↓';
    const thirdVal = row.uvPct === null ? `${row.minAngle.toFixed(1)}°` : `${row.uvPct.toFixed(2)}%`;
    const thirdCls = row.uvPct === null ? (row.minAngle >= 35 ? 'good' : '') : (row.uvPct > 15 ? 'bad' : (row.uvPct <= 3 ? 'good' : ''));
    const rmsCls = row.rms > 0 && row.rms <= 0.0015 ? 'good' : '';

    host.innerHTML = `
      <div class="spot-head">
        <div>
          <div class="spot-eyebrow">实时焦点变体 · 对比虚线为原版基准</div>
          <div class="spot-title">${row.meta.name}</div>
        </div>
        <div class="spot-pass-seg" role="group" aria-label="缩略图通道">
          <button class="spot-pass-btn ${spotlightState.pass === 'shaded' ? 'active' : ''}" data-spass="shaded" type="button">着色</button>
          <button class="spot-pass-btn ${spotlightState.pass === 'wireframe_overlay' ? 'active' : ''}" data-spass="wireframe_overlay" type="button">线框</button>
        </div>
      </div>

      <div class="spot-visual">
        <div class="spot-thumb-frame">
          <img class="spot-thumb" src="${thumbSrc}" alt="${row.meta.name} 渲染缩略图" />
        </div>
        <div class="spot-radar-host">
          ${buildRadarSvg(row, allRows)}
        </div>
      </div>

      <div class="spot-metrics">
        <div class="sm-cell">
          <span class="sm-k">算法 / 面数</span>
          <span class="sm-v"><span class="method-badge ${badgeCls}">${row.tris.toLocaleString()} 面</span></span>
        </div>
        <div class="sm-cell">
          <span class="sm-k">几何误差 RMS ↓</span>
          <span class="sm-v ${rmsCls}">${row.rms === 0 ? '0.0000（基准）' : row.rms.toFixed(6)}</span>
        </div>
        <div class="sm-cell">
          <span class="sm-k">${thirdLabel}</span>
          <span class="sm-v ${thirdCls}">${thirdVal}</span>
        </div>
      </div>

      <button id="spot-open-stage" class="spot-cta" type="button">在 3D 渲染舞台中打开此版本 →</button>
    `;

    host.querySelectorAll('.spot-pass-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        spotlightState.pass = btn.dataset.spass;
        renderSpotlight(row.key);
      });
    });

    host.querySelector('#spot-open-stage')?.addEventListener('click', () => {
      onSelectModel(row.key);
    });
  }

  // ==================== HERO TRAJECTORY PARETO SCATTER ====================
  function renderScatter(rows, activeModelKey, onSelectModel) {
    const host = document.getElementById('chart-scatter');
    if (!host) return;
    if (!rows.length) {
      host.innerHTML = '<div class="track-empty">暂无匹配数据</div>';
      return;
    }

    const W = 780;
    const H = 318;
    const pad = { l: 74, r: 28, t: 22, b: 44 };
    const pw = W - pad.l - pad.r;
    const ph = H - pad.t - pad.b;

    const minX = 16;
    const maxX = 44;
    const minY = -0.0005;
    const maxY = 0.0072;

    const sx = (v) => pad.l + ((v - minX) / (maxX - minX)) * pw;
    const sy = (v) => pad.t + ph - ((v - minY) / (maxY - minY)) * ph;

    const byKey = Object.fromEntries(rows.map((r) => [r.key, r]));

    let gridSvg = '';
    for (let xVal = 20; xVal <= 40; xVal += 5) {
      const x = sx(xVal).toFixed(1);
      gridSvg += `<line x1="${x}" y1="${pad.t}" x2="${x}" y2="${pad.t + ph}" stroke="var(--border-subtle)" stroke-dasharray="2,4" />`;
      gridSvg += `<text x="${x}" y="${pad.t + ph + 18}" fill="var(--text-muted)" font-size="11" text-anchor="middle">${xVal}°</text>`;
    }
    const yTicks = [0, 0.0015, 0.0030, 0.0045, 0.0060];
    for (const yVal of yTicks) {
      const y = sy(yVal).toFixed(1);
      gridSvg += `<line x1="${pad.l}" y1="${y}" x2="${pad.l + pw}" y2="${y}" stroke="var(--border-subtle)" stroke-dasharray="${yVal === 0 ? 'none' : '2,4'}" />`;
      gridSvg += `<text x="${pad.l - 10}" y="${Number(y) + 4}" fill="var(--text-muted)" font-size="11" text-anchor="end">${yVal.toFixed(4)}</text>`;
    }

    const labelOffsets = {
      helmet_original: { dx: -13, dy: -13, anchor: 'end' },
      apollo_original: { dx: 13, dy: -13, anchor: 'start' },
      helmet_remesh_dense_uvproj: { dx: -11, dy: -13, anchor: 'end' },
      helmet_remesh_matched_raw: { dx: -11, dy: -11, anchor: 'end', jx: -4 },
      helmet_remesh_matched_uvproj: { dx: 11, dy: 14, anchor: 'start', jx: 4 },
      helmet_remesh_coarse_uvproj: { dx: 11, dy: -9, anchor: 'start' },
      helmet_qem_matched: { dx: 11, dy: -9, anchor: 'start' },
      helmet_qem_low: { dx: 11, dy: 4, anchor: 'start' },
      'apollo_remesh_1.5pct': { dx: -13, dy: -10, anchor: 'end' },
      apollo_qem_30k: { dx: -11, dy: -11, anchor: 'end' },
    };

    const getCoord = (key) => {
      const r = byKey[key];
      if (!r) return null;
      const off = labelOffsets[key] || { jx: 0 };
      return [sx(r.minAngle) + (off.jx || 0), sy(r.rms)];
    };

    const buildPath = (keys, stroke, dashed, width) => {
      const coords = keys.map(getCoord).filter(Boolean);
      if (coords.length < 2) return '';
      const d = coords.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
      return `<path d="${d}" fill="none" stroke="${stroke}" stroke-opacity="0.48" stroke-width="${width}" ${dashed ? 'stroke-dasharray="5,4"' : ''} stroke-linecap="round" stroke-linejoin="round" />`;
    };

    const trajectoriesSvg =
      buildPath(['helmet_original', 'helmet_remesh_dense_uvproj', 'helmet_remesh_matched_uvproj', 'helmet_remesh_coarse_uvproj'], 'var(--accent)', true, 1.6) +
      buildPath(['helmet_original', 'helmet_qem_matched', 'helmet_qem_low'], 'var(--good)', false, 1.8) +
      buildPath(['apollo_original', 'apollo_remesh_1.5pct'], 'var(--accent)', true, 1.4) +
      buildPath(['apollo_original', 'apollo_qem_30k'], 'var(--good)', false, 1.6);

    // Direct 10.8k budget bridge annotation
    let bridgeSvg = '';
    const cCoarse = getCoord('helmet_remesh_coarse_uvproj');
    const cQem = getCoord('helmet_qem_matched');
    if (cCoarse && cQem) {
      const mx = (cCoarse[0] + cQem[0]) * 0.5;
      const my = (cCoarse[1] + cQem[1]) * 0.5;
      bridgeSvg = `
        <line x1="${cCoarse[0].toFixed(1)}" y1="${cCoarse[1].toFixed(1)}" x2="${cQem[0].toFixed(1)}" y2="${cQem[1].toFixed(1)}"
              stroke="var(--text-muted)" stroke-opacity="0.55" stroke-width="1" stroke-dasharray="2,3" />
        <rect x="${(mx - 58).toFixed(1)}" y="${(my - 10).toFixed(1)}" width="116" height="19" rx="9.5"
              fill="var(--bg-surface)" stroke="var(--border-strong)" stroke-width="1" />
        <text x="${mx.toFixed(1)}" y="${(my + 3).toFixed(1)}" fill="var(--good)" font-size="10.5" font-weight="600" text-anchor="middle">同 10.8k 面 · 误差差 4.5×</text>
      `;
    }

    const maxSqrt = Math.sqrt(97588);
    let pointsSvg = '';
    for (const r of rows) {
      const off = labelOffsets[r.key] || { dx: 10, dy: -8, anchor: 'start', jx: 0 };
      const cx = sx(r.minAngle) + (off.jx || 0);
      const cy = sy(r.rms);
      const rad = Math.max(5.2, Math.min(13.5, 4.2 + (Math.sqrt(r.tris) / maxSqrt) * 9.5));
      const color = kindColor(r.meta.kind);
      const isStageActive = r.key === activeModelKey;

      pointsSvg += `
        <g class="svg-clickable scatter-pt" data-model="${r.key}">
          <circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${(rad + 4.5).toFixed(1)}" fill="${color}" fill-opacity="0.16" />
          ${isStageActive ? `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${(rad + 6.5).toFixed(1)}" fill="none" stroke="var(--text-primary)" stroke-width="1.3" stroke-dasharray="3,2" />` : ''}
          <circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${rad.toFixed(1)}"
                  fill="${color}" stroke="var(--bg-surface)" stroke-width="1.6" />
          <text x="${(cx + off.dx).toFixed(1)}" y="${(cy + off.dy).toFixed(1)}"
                fill="var(--text-secondary)" font-size="11" font-weight="${isStageActive ? '700' : '500'}"
                text-anchor="${off.anchor}">${r.meta.short}</text>
        </g>
      `;
    }

    host.innerHTML = `
      <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="算法权衡帕累托轨迹图">
        <defs>
          <radialGradient id="paretoGlow" cx="92%" cy="90%" r="52%">
            <stop offset="0%" stop-color="var(--good)" stop-opacity="0.13" />
            <stop offset="100%" stop-color="var(--good)" stop-opacity="0" />
          </radialGradient>
        </defs>
        <rect x="${sx(25).toFixed(1)}" y="${sy(0.0024).toFixed(1)}" width="${(sx(43.8) - sx(25)).toFixed(1)}" height="${(sy(-0.0004) - sy(0.0024)).toFixed(1)}" rx="10" fill="url(#paretoGlow)" />
        ${gridSvg}
        ${trajectoriesSvg}
        ${bridgeSvg}
        <text x="${(sx(43.2)).toFixed(1)}" y="${sy(-0.00016).toFixed(1)}" fill="var(--good)" font-size="11" font-weight="600" opacity="0.88" text-anchor="end">↘ 理想帕累托前沿（高规整 · 低误差）</text>
        <text x="${pad.l + pw / 2}" y="${H - 7}" fill="var(--text-muted)" font-size="11" text-anchor="middle">最小内角均值（°，越靠右三角形越规整）</text>
        <text x="15" y="${pad.t + ph / 2}" fill="var(--text-muted)" font-size="11" text-anchor="middle" transform="rotate(-90 15 ${pad.t + ph / 2})">Hausdorff RMS 误差 ↓</text>
        ${pointsSvg}
      </svg>
    `;

    const allPts = host.querySelectorAll('.scatter-pt');
    allPts.forEach((g) => {
      const r = byKey[g.dataset.model];
      if (!r) return;
      const tipRows = [
        ['算法策略', r.meta.methodZh],
        ['三角面数', `${r.tris.toLocaleString()} 面`],
        ['最小内角均值 ↑', `${r.minAngle.toFixed(2)}°`],
        ['几何误差 RMS ↓', r.rms.toFixed(6)],
        ['贴图漂移 >10px ↓', r.uvPct === null ? '无贴图' : `${r.uvPct.toFixed(2)}%`],
      ];
      g.addEventListener('mouseenter', (e) => {
        allPts.forEach((p) => p.classList.toggle('dimmed', p !== g));
        renderSpotlight(r.key);
        showTooltip(e, r.meta.name, tipRows);
      });
      g.addEventListener('mousemove', (e) => showTooltip(e, r.meta.name, tipRows));
      g.addEventListener('mouseleave', () => {
        allPts.forEach((p) => p.classList.remove('dimmed'));
        hideTooltip();
      });
      g.addEventListener('click', () => {
        hideTooltip();
        onSelectModel(r.key);
      });
    });
  }

  // ==================== PRECISION HORIZONTAL TRACK CHARTS ====================
  function renderUvChart(rows, activeModelKey, onSelectModel) {
    const host = document.getElementById('chart-uv');
    if (!host) return;
    const uvRows = rows.filter((r) => r.uvPct !== null).sort((a, b) => b.uvPct - a.uvPct);
    if (!uvRows.length) {
      host.innerHTML = `<div class="track-empty">阿波罗登月舱为纯多材质 CAD 几何体（无 UV 纹理贴图）。<br/>请切换到「全部」或「战损头盔」查看 UV 重投影修复定量对比。</div>`;
      return;
    }

    const maxV = 34;
    host.innerHTML = `<div class="track-list">${uvRows.map((r) => {
      const pct = Math.max(1.5, (r.uvPct / maxV) * 100);
      const cls = r.uvPct > 15 ? 'bad' : (r.uvPct <= 3 ? 'good' : (r.uvPct <= 7 ? '' : 'warn'));
      const valCls = r.uvPct > 15 ? 'bad' : (r.uvPct <= 3 ? 'good' : '');
      const tag = r.key === 'helmet_remesh_matched_raw'
        ? '撕裂警报'
        : (r.key === 'helmet_remesh_matched_uvproj' ? '已通过重投影修复 ↓79.5%' : r.meta.methodZh);
      return `
        <div class="track-row ${r.key === activeModelKey ? 'active' : ''}" data-model="${r.key}">
          <div class="track-meta">
            <span class="track-name">${r.meta.short} <span class="track-sub">${tag}</span></span>
            <span class="track-val ${valCls}">${r.uvPct.toFixed(2)}%</span>
          </div>
          <div class="track-rail">
            <div class="track-fill ${cls}" style="width:${pct.toFixed(1)}%"></div>
          </div>
        </div>
      `;
    }).join('')}</div>`;

    host.querySelectorAll('.track-row').forEach((el) => {
      const key = el.dataset.model;
      el.addEventListener('mouseenter', () => renderSpotlight(key));
      el.addEventListener('click', () => onSelectModel(key));
    });
  }

  function renderTimeChart(rows, activeModelKey, onSelectModel) {
    const host = document.getElementById('chart-time');
    if (!host) return;
    const sorted = rows.slice().sort((a, b) => b.timeMs - a.timeMs);
    const maxV = Math.max(110, ...sorted.map((r) => r.timeMs));

    host.innerHTML = `<div class="track-list">${sorted.map((r) => {
      const pct = Math.max(6, (r.timeMs / maxV) * 100);
      const cls = r.group === 'apollo_lm' ? 'good' : '';
      return `
        <div class="track-row ${r.key === activeModelKey ? 'active' : ''}" data-model="${r.key}">
          <div class="track-meta">
            <span class="track-name">${r.meta.short} <span class="track-sub">${r.tris.toLocaleString()} 面</span></span>
            <span class="track-val">${r.timeMs.toFixed(1)} ms</span>
          </div>
          <div class="track-rail">
            <div class="track-fill ${cls}" style="width:${pct.toFixed(1)}%"></div>
          </div>
        </div>
      `;
    }).join('')}</div>`;

    host.querySelectorAll('.track-row').forEach((el) => {
      const key = el.dataset.model;
      el.addEventListener('mouseenter', () => renderSpotlight(key));
      el.addEventListener('click', () => onSelectModel(key));
    });
  }

  // ==================== THUMBNAIL LEDGER TABLE ====================
  function renderTable(rows, activeModelKey, onSelectModel, onResort) {
    const tbody = document.getElementById('analytics-tbody');
    const table = document.getElementById('analytics-table');
    if (!tbody || !table) return;

    table.querySelectorAll('th[data-sort]').forEach((th) => {
      const col = th.dataset.sort;
      th.classList.toggle('sort-active', col === sortState.col);
      if (!th.dataset.baseText) th.dataset.baseText = th.textContent;
      th.textContent = col === sortState.col
        ? `${th.dataset.baseText} ${sortState.dir === 'asc' ? '▲' : '▼'}`
        : th.dataset.baseText;

      if (!th.dataset.bound) {
        th.dataset.bound = '1';
        th.addEventListener('click', () => {
          if (sortState.col === col) {
            sortState.dir = sortState.dir === 'asc' ? 'desc' : 'asc';
          } else {
            sortState.col = col;
            sortState.dir = col === 'model_variant' || col === 'method' ? 'asc' : 'desc';
          }
          onResort();
        });
      }
    });

    const sorted = rows.slice().sort((a, b) => {
      const col = sortState.col;
      const va = a.raw[col];
      const vb = b.raw[col];
      let cmp = 0;
      if (col === 'model_variant' || col === 'method') {
        cmp = String(va).localeCompare(String(vb));
      } else {
        const na = va === 'NA' ? 999999 : Number(va);
        const nb = vb === 'NA' ? 999999 : Number(vb);
        cmp = na - nb;
      }
      return sortState.dir === 'asc' ? cmp : -cmp;
    });

    tbody.innerHTML = sorted.map((r) => {
      const badgeCls = r.meta.kind === 'qem' ? 'qem' : (r.meta.kind === 'remesh_raw' ? 'raw' : (r.meta.kind === 'remesh' ? 'remesh' : ''));
      const uvText = r.uvPct === null ? '无贴图' : `${r.uvPct.toFixed(2)}%`;
      const uvCls = r.uvPct === null ? '' : (r.uvPct > 15 ? 'bad' : (r.uvPct <= 3 && r.rms > 0 ? 'good' : ''));
      const rmsCls = r.rms > 0 && r.rms <= 0.0015 ? 'good' : '';
      const angCls = r.minAngle >= 35 ? 'good' : '';
      const rmsMeterPct = Math.min(100, (r.rms / 0.007) * 100);
      const uvMeterPct = r.uvPct === null ? 0 : Math.min(100, (r.uvPct / 32) * 100);

      return `
        <tr class="${r.key === activeModelKey ? 'active-row' : ''}" data-row-model="${r.key}">
          <td>
            <div class="ledger-model">
              <img class="ledger-thumb" src="../../experiments/renders/${r.key}/shaded.png" alt="" loading="lazy" />
              <span class="ledger-title">${r.meta.name}</span>
            </div>
          </td>
          <td><span class="method-badge ${badgeCls}">${r.meta.methodZh}</span></td>
          <td class="num">${r.tris.toLocaleString()}</td>
          <td class="num ${angCls}">${r.minAngle.toFixed(2)}°</td>
          <td class="num">${r.ar.toFixed(2)}</td>
          <td class="num ${rmsCls}">
            <div class="cell-meter-wrap">
              <span>${r.rms.toFixed(6)}</span>
              <span class="cell-meter ${rmsCls}"><span style="width:${rmsMeterPct.toFixed(0)}%"></span></span>
            </div>
          </td>
          <td class="num ${uvCls}">
            ${r.uvPct === null ? '<span>无贴图</span>' : `
            <div class="cell-meter-wrap">
              <span>${uvText}</span>
              <span class="cell-meter ${uvCls}"><span style="width:${uvMeterPct.toFixed(0)}%"></span></span>
            </div>`}
          </td>
          <td class="num">${r.timeMs.toFixed(2)} ms</td>
          <td class="num"><button class="row-view-btn" data-view-model="${r.key}" type="button">3D 舞台</button></td>
        </tr>
      `;
    }).join('');

    tbody.querySelectorAll('tr[data-row-model]').forEach((tr) => {
      tr.addEventListener('mouseenter', () => renderSpotlight(tr.dataset.rowModel));
    });

    tbody.querySelectorAll('.row-view-btn').forEach((btn) => {
      btn.addEventListener('click', () => onSelectModel(btn.dataset.viewModel));
    });
  }

  function renderDashboard(metricsMap, filterGroup, activeModelKey, onSelectModel) {
    const allRows = parseRows(metricsMap, 'all');
    const rows = parseRows(metricsMap, filterGroup);
    dashCtx = { allRows, rows, activeModelKey, onSelectModel };

    const preferredKey = rows.some((r) => r.key === spotlightState.key)
      ? spotlightState.key
      : (rows.some((r) => r.key === activeModelKey) ? activeModelKey : (rows[0]?.key || 'helmet_qem_matched'));

    renderRibbon(rows, filterGroup);
    renderScatter(rows, activeModelKey, onSelectModel);
    renderSpotlight(preferredKey);
    renderUvChart(rows, activeModelKey, onSelectModel);
    renderTimeChart(rows, activeModelKey, onSelectModel);
    renderTable(rows, activeModelKey, onSelectModel, () => renderDashboard(metricsMap, filterGroup, activeModelKey, onSelectModel));
  }

  function renderSparkline(svgEl, samplesMs) {
    if (!svgEl || !samplesMs || samplesMs.length === 0) return;
    const W = 212;
    const H = 36;
    const padX = 4;
    const padY = 5;
    const maxV = Math.max(110, ...samplesMs) * 1.08;
    const minV = 0;

    const pts = samplesMs.map((v, idx) => {
      const x = samplesMs.length === 1
        ? W - padX
        : padX + (idx / (samplesMs.length - 1)) * (W - padX * 2);
      const y = H - padY - ((v - minV) / (maxV - minV)) * (H - padY * 2);
      return [x, y];
    });

    const lineD = pts.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
    const areaD = `${lineD} L${pts[pts.length - 1][0].toFixed(1)},${H} L${pts[0][0].toFixed(1)},${H} Z`;
    const last = pts[pts.length - 1];

    svgEl.innerHTML = `
      <defs>
        <linearGradient id="sparkGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="var(--accent)" stop-opacity="0.32" />
          <stop offset="100%" stop-color="var(--accent)" stop-opacity="0.0" />
        </linearGradient>
      </defs>
      <line x1="0" y1="${H - padY}" x2="${W}" y2="${H - padY}" stroke="var(--border-subtle)" />
      <path d="${areaD}" fill="url(#sparkGrad)" />
      <path d="${lineD}" fill="none" stroke="var(--accent)" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" />
      <circle cx="${last[0].toFixed(1)}" cy="${last[1].toFixed(1)}" r="2.6" fill="var(--accent)" stroke="var(--bg-glass-strong)" stroke-width="1.2" />
    `;
  }

  window.TinyCharts = {
    renderDashboard,
    renderSparkline,
    VARIANT_META,
  };
})();
