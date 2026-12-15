(() => {
  'use strict';

  const TOUR_STEPS = [
    {
      selector: '#viewport-stage',
      title: '100% 纯 CPU 三维舞台',
      body: '你在画面里看到的每个像素都由 C++ 编译的 WASM 在 CPU 上直接算出（零 WebGL）。左键拖拽旋转、右键平移、滚轮缩放；拖拽时默认切换流畅预览、松手 0.18 秒后自动升清，也可直接把本地 .obj / .mtl / 贴图拖进舞台！',
      prefer: 'inside-right',
    },
    {
      selector: '.tabs',
      title: '三大独立工作区',
      body: '顶部一键切换三个视图：「3D 渲染舞台」负责实时交互观察；「算法对比实验」用像素对齐卷帘对比渲染差异；「数据与性能看板」把 10 组实验指标做成交互散点图与柱状图，点击图表还能直达对应 3D 模型。',
      prefer: 'bottom',
    },
    {
      selector: '#demo-grid',
      title: '一键看懂核心实验',
      body: '不知道先点什么？点击「快速体验」里的四个场景按钮，即可直观对比各向同性重网格导致的 UV 贴图撕裂、切线法线贴图的微表面细节，以及关闭 1/w 透视校正后的经典畸变。',
      prefer: 'left',
    },
    {
      selector: '#axis-gizmo',
      title: '交互式三维坐标球',
      body: '左下角方向球实时同步模型朝向。点击任意 X / Y / Z 颜色端点，镜头都会平滑飞过去对齐正视、侧视或俯视角度，方便构图检查。',
      prefer: 'top',
    },
    {
      selector: '.action-dock',
      title: '舞台打光与实时 X-Ray 剖切',
      body: '点击「舞台打光 (L)」或按住 Alt 键拖拽画面，可直接环绕控制主光源角度；开启「X-Ray 剖切 (X)」更能在同一只旋转模型上左半看质感、右半透视内部三角网或法线！',
      prefer: 'top',
    },
    {
      selector: '.topbar-actions',
      title: '全局命令面板与双色皮肤',
      body: '按 ⌘K（Ctrl+K）或点此打开快捷命令，搜模型、切换「流畅优先/始终高清」或标准机位一步直达；太阳/月亮按钮支持深色展厅与浅色画廊模式切换。',
      prefer: 'bottom-left',
    },
  ];

  const tourState = {
    active: false,
    step: 0,
    onEnsureStage: null,
  };

  function placeSpotlightAndCard(stepIdx) {
    const step = TOUR_STEPS[stepIdx];
    const target = document.querySelector(step.selector);
    const spot = document.getElementById('tour-spotlight');
    const card = document.getElementById('tour-card');
    if (!target || !spot || !card) return;

    const r = target.getBoundingClientRect();
    const pad = step.selector === '#viewport-stage' ? -6 : 6;
    const sTop = Math.max(4, r.top - pad);
    const sLeft = Math.max(4, r.left - pad);
    const sWidth = Math.min(window.innerWidth - sLeft - 4, r.width + pad * 2);
    const sHeight = Math.min(window.innerHeight - sTop - 4, r.height + pad * 2);

    spot.style.top = `${Math.round(sTop)}px`;
    spot.style.left = `${Math.round(sLeft)}px`;
    spot.style.width = `${Math.round(sWidth)}px`;
    spot.style.height = `${Math.round(sHeight)}px`;

    document.getElementById('tour-step-badge').textContent = `第 ${stepIdx + 1} / ${TOUR_STEPS.length} 步`;
    document.getElementById('tour-title').textContent = step.title;
    document.getElementById('tour-body').textContent = step.body;
    document.getElementById('tour-prev').disabled = stepIdx === 0;
    document.getElementById('tour-next').textContent = stepIdx === TOUR_STEPS.length - 1 ? '开始体验' : '下一步';

    const cardRect = card.getBoundingClientRect();
    const cw = cardRect.width || 336;
    const ch = cardRect.height || 200;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const gap = 14;

    let top = 80;
    let left = 40;

    if (step.prefer === 'inside-right') {
      top = Math.max(20, sTop + 28);
      left = Math.max(20, sLeft + sWidth - cw - 28);
    } else if (step.prefer === 'left') {
      left = sLeft - cw - gap;
      top = Math.min(vh - ch - 20, Math.max(20, sTop + 8));
      if (left < 16) left = Math.min(vw - cw - 16, sLeft + 16);
    } else if (step.prefer === 'bottom') {
      top = sTop + sHeight + gap;
      left = sLeft + sWidth / 2 - cw / 2;
    } else if (step.prefer === 'bottom-left') {
      top = sTop + sHeight + gap;
      left = sLeft + sWidth - cw;
    } else if (step.prefer === 'top') {
      top = sTop - ch - gap;
      left = sLeft + sWidth / 2 - cw / 2;
      if (top < 16) top = sTop + sHeight + gap;
    }

    left = Math.max(14, Math.min(vw - cw - 14, left));
    top = Math.max(14, Math.min(vh - ch - 14, top));
    card.style.left = `${Math.round(left)}px`;
    card.style.top = `${Math.round(top)}px`;
  }

  function startTour(initialStep = 0) {
    if (tourState.onEnsureStage) tourState.onEnsureStage();
    tourState.active = true;
    tourState.step = Math.max(0, Math.min(TOUR_STEPS.length - 1, initialStep));
    document.getElementById('tour-layer').classList.remove('hidden');
    requestAnimationFrame(() => placeSpotlightAndCard(tourState.step));
  }

  function closeTour() {
    tourState.active = false;
    document.getElementById('tour-layer').classList.add('hidden');
    document.getElementById('tour-kbd-drawer').classList.add('hidden');
  }

  function initTour({ ensureStageReady }) {
    tourState.onEnsureStage = ensureStageReady;

    document.getElementById('btn-tour')?.addEventListener('click', () => startTour(0));
    document.getElementById('tour-skip')?.addEventListener('click', closeTour);
    document.getElementById('tour-prev')?.addEventListener('click', () => {
      if (tourState.step > 0) {
        tourState.step -= 1;
        placeSpotlightAndCard(tourState.step);
      }
    });
    document.getElementById('tour-next')?.addEventListener('click', () => {
      if (tourState.step < TOUR_STEPS.length - 1) {
        tourState.step += 1;
        placeSpotlightAndCard(tourState.step);
      } else {
        closeTour();
      }
    });
    document.getElementById('tour-kbd-toggle')?.addEventListener('click', () => {
      document.getElementById('tour-kbd-drawer').classList.toggle('hidden');
      requestAnimationFrame(() => placeSpotlightAndCard(tourState.step));
    });
    document.getElementById('tour-layer')?.addEventListener('click', (e) => {
      if (e.target && e.target.id === 'tour-layer') closeTour();
    });

    window.addEventListener('resize', () => {
      if (tourState.active) placeSpotlightAndCard(tourState.step);
    });
    window.addEventListener('keydown', (e) => {
      if (!tourState.active) return;
      if (e.key === 'Escape') closeTour();
      else if (e.key === 'ArrowRight') document.getElementById('tour-next')?.click();
      else if (e.key === 'ArrowLeft') document.getElementById('tour-prev')?.click();
    });
  }

  // ==================== COMMAND PALETTE (⌘K) ====================
  const palState = {
    open: false,
    getActions: null,
    filtered: [],
    selectedIdx: 0,
  };

  function renderPaletteList() {
    const listEl = document.getElementById('cmdk-list');
    if (!listEl) return;
    if (!palState.filtered.length) {
      listEl.innerHTML = '<div class="cmdk-empty">未找到匹配的模型、模式或操作命令</div>';
      return;
    }
    listEl.innerHTML = palState.filtered.map((item, idx) => `
      <button class="cmdk-item ${idx === palState.selectedIdx ? 'active' : ''}" data-cmdk-idx="${idx}" type="button" role="option" aria-selected="${idx === palState.selectedIdx}">
        <span class="cmdk-item-title">${item.title}</span>
        <span class="cmdk-item-meta">${item.category}</span>
      </button>
    `).join('');

    listEl.querySelectorAll('.cmdk-item').forEach((btn) => {
      btn.addEventListener('click', () => executePaletteItem(Number(btn.dataset.cmdkIdx)));
    });
  }

  function filterPalette(query) {
    const all = palState.getActions ? palState.getActions() : [];
    const q = (query || '').trim().toLowerCase();
    if (!q) {
      palState.filtered = all.slice(0, 14);
    } else {
      const terms = q.split(/\s+/);
      palState.filtered = all.filter((item) => {
        const hay = `${item.title} ${item.category} ${item.keywords || ''}`.toLowerCase();
        return terms.every((t) => hay.includes(t));
      }).slice(0, 16);
    }
    palState.selectedIdx = 0;
    renderPaletteList();
  }

  function executePaletteItem(idx) {
    const item = palState.filtered[idx];
    if (!item) return;
    closePalette();
    item.run();
  }

  function openPalette() {
    const modal = document.getElementById('cmdk-modal');
    const input = document.getElementById('cmdk-input');
    if (!modal || !input) return;
    palState.open = true;
    modal.classList.remove('hidden');
    input.value = '';
    filterPalette('');
    requestAnimationFrame(() => input.focus());
  }

  function closePalette() {
    palState.open = false;
    document.getElementById('cmdk-modal')?.classList.add('hidden');
  }

  function initPalette(getActionsFn) {
    palState.getActions = getActionsFn;
    document.getElementById('btn-cmdk')?.addEventListener('click', openPalette);
    document.getElementById('cmdk-backdrop')?.addEventListener('click', closePalette);

    const input = document.getElementById('cmdk-input');
    input?.addEventListener('input', (e) => filterPalette(e.target.value));
    input?.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closePalette();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (palState.filtered.length) {
          palState.selectedIdx = (palState.selectedIdx + 1) % palState.filtered.length;
          renderPaletteList();
          document.querySelector(`.cmdk-item[data-cmdk-idx="${palState.selectedIdx}"]`)?.scrollIntoView({ block: 'nearest' });
        }
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (palState.filtered.length) {
          palState.selectedIdx = (palState.selectedIdx - 1 + palState.filtered.length) % palState.filtered.length;
          renderPaletteList();
          document.querySelector(`.cmdk-item[data-cmdk-idx="${palState.selectedIdx}"]`)?.scrollIntoView({ block: 'nearest' });
        }
      } else if (e.key === 'Enter') {
        e.preventDefault();
        executePaletteItem(palState.selectedIdx);
      }
    });

    window.addEventListener('keydown', (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (palState.open) closePalette();
        else openPalette();
      }
    });
  }

  window.TinyTour = { init: initTour, start: startTour, close: closeTour };
  window.TinyPalette = { init: initPalette, open: openPalette, close: closePalette };
})();
