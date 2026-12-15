(() => {
  'use strict';

  const MODE_NAMES_ZH = {
    0: '真实着色',
    1: '纯线框',
    2: '线框叠加',
    3: '法线方向',
    4: 'UV 坐标',
    5: '棋盘格',
    6: '深度图',
  };

  const MODE_DESCRIPTIONS = {
    0: '综合基础颜色、法线凹凸与 Blinn-Phong 高光生成的最终着色画面。',
    1: '仅绘制三角面边线，直观查看网格疏密分布与线框拓扑。',
    2: '在真实着色画面上叠加线框，便于对照表面细节与网格走向。',
    3: '将表面三维法线映射为 RGB 颜色，颜色突变代表法线凹凸或折痕。',
    4: '将二维贴图坐标 (u, v) 可视化为红绿渐变，用于排查 UV 接缝与撕裂。',
    5: '将黑白棋盘格贴到模型表面，最适合检查透视变形与网格拉伸。',
    6: '显示每个像素离镜头的远近距离，越亮越近、越暗越远（验证深度缓冲）。',
  };

  const XRAY_PASSES = {
    wire_overlay: { label: '线框叠加', mode: 2, forceNoNormal: false },
    normal: { label: '法线方向', mode: 3, forceNoNormal: false },
    wireframe: { label: '纯线框', mode: 1, forceNoNormal: false },
    depth: { label: '深度图', mode: 6, forceNoNormal: false },
    no_normal: { label: '关闭法线图', mode: 0, forceNoNormal: true },
  };

  const CAMERA_PRESETS = {
    front: { label: '正面特写', yaw: 0, pitch: 4, dist: 3.10, tx: 0, ty: -0.07, tz: 0 },
    hero45: { label: '45° 展示', yaw: 34, pitch: 12, dist: 3.42, tx: 0, ty: -0.09, tz: 0 },
    top: { label: '顶视轮廓', yaw: 0, pitch: 76, dist: 3.35, tx: 0, ty: 0, tz: 0 },
    back: { label: '背面装甲', yaw: 180, pitch: 10, dist: 3.40, tx: 0, ty: -0.08, tz: 0 },
  };

  const MODEL_CATALOG = {
    helmet_original: {
      label: '战损头盔 · 原版基准网格（1.55 万面）',
      type: 'obj',
      obj: 'assets/processed/damaged_helmet/model.obj',
      metricKey: 'helmet_original',
      orbit: { yaw: 24, pitch: 8, dist: 3.40, tx: 0, ty: -0.09, tz: 0, nearZ: 0.1 },
      defaultMode: 0,
      defaultCull: true,
      callout: '左右拖拽旋转观察战损头盔：金属划痕凹凸与面罩全息发光，均由 C++ 在 CPU 上逐像素直接算出。',
    },
    helmet_remesh_dense_uvproj: {
      label: '战损头盔 · 加密重网格 1.3%（2.69 万面）',
      type: 'obj',
      obj: 'assets/processed/damaged_helmet_variants/helmet_remesh_dense_uvproj/model.obj',
      metricKey: 'helmet_remesh_dense_uvproj',
      orbit: { yaw: 24, pitch: 8, dist: 3.40, tx: 0, ty: -0.09, tz: 0, nearZ: 0.1 },
      defaultMode: 0,
      defaultCull: true,
      callout: '各向同性重网格把三角形变得极均匀（最小角升至 41.1°），并经重投影恢复贴图，面数升至 2.69 万。',
    },
    helmet_remesh_matched_raw: {
      label: '战损头盔 · 重网格 1.9% 直接采样（贴图撕裂）',
      type: 'obj',
      obj: 'assets/processed/damaged_helmet_variants/helmet_remesh_matched_raw/model.obj',
      metricKey: 'helmet_remesh_matched_raw',
      orbit: { yaw: 20, pitch: 8, dist: 3.28, tx: 0, ty: -0.09, tz: 0, nearZ: 0.1 },
      defaultMode: 0,
      defaultCull: true,
      callout: '看面罩青色准星与标线：各向同性重网格破坏了原始 UV 接缝，导致 30.12% 的三角面贴图发生明显撕裂。',
    },
    helmet_remesh_matched_uvproj: {
      label: '战损头盔 · 重网格 1.9% + UV 重投影（1.53 万面）',
      type: 'obj',
      obj: 'assets/processed/damaged_helmet_variants/helmet_remesh_matched_uvproj/model.obj',
      metricKey: 'helmet_remesh_matched_uvproj',
      orbit: { yaw: 20, pitch: 8, dist: 3.28, tx: 0, ty: -0.09, tz: 0, nearZ: 0.1 },
      defaultMode: 0,
      defaultCull: true,
      callout: '完全相同的 1.53 万面网格，加入同岛重心 UV 重投影后，面罩全息标线重新对齐，贴图错位降至 6.18%。',
    },
    helmet_remesh_coarse_uvproj: {
      label: '战损头盔 · 轻量重网格 2.6%（1.08 万面）',
      type: 'obj',
      obj: 'assets/processed/damaged_helmet_variants/helmet_remesh_coarse_uvproj/model.obj',
      metricKey: 'helmet_remesh_coarse_uvproj',
      orbit: { yaw: 24, pitch: 8, dist: 3.40, tx: 0, ty: -0.09, tz: 0, nearZ: 0.1 },
      defaultMode: 0,
      defaultCull: true,
      callout: '减到 1.08 万面后，均匀重网格容易把倒角和硬边磨圆，几何 RMS 误差比同面数 QEM 高出 4.5 倍。',
    },
    helmet_qem_matched: {
      label: '战损头盔 · QEM 纹理保真简化（1.08 万面）',
      type: 'obj',
      obj: 'assets/processed/damaged_helmet_variants/helmet_qem_matched/model.obj',
      metricKey: 'helmet_qem_matched',
      orbit: { yaw: 24, pitch: 8, dist: 3.40, tx: 0, ty: -0.09, tz: 0, nearZ: 0.1 },
      defaultMode: 0,
      defaultCull: true,
      callout: '同样仅 1.08 万面：QEM 把平坦区合并成大三角面、把顶点留给倒角折痕，肉眼几乎看不出减面。',
    },
    helmet_qem_low: {
      label: '战损头盔 · QEM 极限减面 -67.6%（5,000 面）',
      type: 'obj',
      obj: 'assets/processed/damaged_helmet_variants/helmet_qem_low/model.obj',
      metricKey: 'helmet_qem_low',
      orbit: { yaw: 24, pitch: 8, dist: 3.40, tx: 0, ty: -0.09, tz: 0, nearZ: 0.1 },
      defaultMode: 0,
      defaultCull: true,
      callout: '面数砍掉三分之二（仅 5,000 面），头盔轮廓出现折角，但核心面罩标线与整体形体依然稳固。',
    },
    apollo_original: {
      label: '阿波罗登月舱 · 原版 CAD 模型（9.76 万面）',
      type: 'obj',
      obj: 'assets/processed/apollo_lm/model.obj',
      metricKey: 'apollo_original',
      orbit: { yaw: 32, pitch: 18, dist: 3.45, tx: 0, ty: -0.06, tz: 0, nearZ: 0.1 },
      defaultMode: 0,
      defaultCull: true,
      callout: 'NASA 公开硬表面 CAD 模型：包含近十万个细长三角面，无紫外贴图，用于检验机械硬边与薄片保持能力。',
    },
    apollo_remesh_1_5pct: {
      label: '阿波罗登月舱 · 重网格 1.5% 规则化（4.65 万面）',
      type: 'obj',
      obj: 'assets/processed/apollo_lm_variants/apollo_remesh_1.5pct/model.obj',
      metricKey: 'apollo_remesh_1.5pct',
      orbit: { yaw: 32, pitch: 18, dist: 3.45, tx: 0, ty: -0.06, tz: 0, nearZ: 0.1 },
      defaultMode: 0,
      defaultCull: true,
      callout: '把工业 CAD 薄板强行规则化重网格，容易粘连邻近隔热箔并出现轻微混色，锐利度不如 QEM。',
    },
    apollo_qem_30k: {
      label: '阿波罗登月舱 · QEM 特征保边（3.00 万面）',
      type: 'obj',
      obj: 'assets/processed/apollo_lm_variants/apollo_qem_30k/model.obj',
      metricKey: 'apollo_qem_30k',
      orbit: { yaw: 32, pitch: 18, dist: 3.45, tx: 0, ty: -0.06, tz: 0, nearZ: 0.1 },
      defaultMode: 0,
      defaultCull: true,
      callout: 'QEM 保留硬折痕并简化到 3 万面：面数比上面少 1.65 万，几何误差反而更低 35%。',
    },
    synth_ramp: {
      label: '原理验证 · 透视斜坡（1/w 透视校正）',
      type: 'synthetic',
      scene: 'ramp',
      synthNote: '用两个超大三角形拼成的倾斜平板。切换「透视校正 (P)」，对比棋盘格是笔直收敛还是沿对角线折断。',
      orbit: { yaw: 0, pitch: 24, dist: 3.55, tx: 0, ty: 0, tz: 0, nearZ: 0.1 },
      defaultMode: 5,
      defaultCull: true,
      callout: '按下快捷键 P 关闭 1/w 透视校正：棋盘格会立刻沿三角形对角线折弯变形。',
    },
    synth_zbuffer: {
      label: '原理验证 · 交叉平板（Z-Buffer 深度测试）',
      type: 'synthetic',
      scene: 'zbuffer',
      synthNote: '两块斜插穿透的彩色平板无法按整体前后顺序排序。开启像素深度测试 (Z) 才能算出锐利交线。',
      orbit: { yaw: 28, pitch: 18, dist: 3.45, tx: 0, ty: 0, tz: 0, nearZ: 0.1 },
      defaultMode: 0,
      defaultCull: false,
      callout: '按下快捷键 Z 关闭深度测试：两块交叉平板的穿插交线消失，退化成错误的整体覆盖。',
    },
    synth_clip: {
      label: '原理验证 · 穿屏通道（齐次近裁剪面）',
      type: 'synthetic',
      scene: 'clip',
      synthNote: '通道四壁穿过近裁剪面，渲染器在齐次裁剪空间把跨越近面的 10 个三角形精确分割为 14 个。',
      orbit: { yaw: 0, pitch: 0, dist: 3.45, tx: 0, ty: 0, tz: -3.0, nearZ: 0.35 },
      defaultMode: 5,
      defaultCull: false,
      callout: '打开左上角「详情」，可看到管线流转显示 10→14：穿过眼前近裁剪面的三角面被干净拆分。',
    },
  };

  MODEL_CATALOG['apollo_remesh_1.5pct'] = MODEL_CATALOG.apollo_remesh_1_5pct;

  const QUICK_DEMOS = {
    hero: {
      model: 'helmet_original',
      mode: 0,
      flags: { persp: true, zbuf: true, normal: true, cull: true, flipV: true, bilinear: true, ssaa: false },
      orbit: { yaw: 24, pitch: 8, dist: 3.40, tx: 0, ty: -0.09, tz: 0, nearZ: 0.1 },
      openPipeline: false,
      callout: '左右拖拽旋转观察战损头盔：金属划痕凹凸与面罩全息发光，均由 C++ 在 CPU 上逐像素直接算出。',
    },
    uv_tear: {
      model: 'helmet_remesh_matched_raw',
      mode: 0,
      flags: { persp: true, zbuf: true, normal: true, cull: true, flipV: true, bilinear: true, ssaa: false },
      orbit: { yaw: 20, pitch: 8, dist: 3.28, tx: 0, ty: -0.09, tz: 0, nearZ: 0.1 },
      openPipeline: false,
      callout: '看面罩右侧青色准星与标线：各向同性重网格虽把三角形变均匀了，却导致 30.12% 的三角面贴图发生漂移撕裂。',
    },
    no_normal: {
      model: 'helmet_original',
      mode: 0,
      flags: { persp: true, zbuf: true, normal: false, cull: true, flipV: true, bilinear: true, ssaa: false },
      orbit: { yaw: 22, pitch: 9, dist: 3.28, tx: 0, ty: -0.09, tz: 0, nearZ: 0.1 },
      openPipeline: true,
      callout: '已关闭法线贴图（按 N 或右侧开关随时切换）：三角面完全没减，但额头装甲划痕与六角纹理凹凸瞬间变平。',
    },
    no_persp: {
      model: 'synth_ramp',
      mode: 5,
      flags: { persp: false, zbuf: true, normal: true, cull: true, flipV: true, bilinear: true, ssaa: false },
      orbit: { yaw: 0, pitch: 24, dist: 3.55, tx: 0, ty: 0, tz: 0, nearZ: 0.1 },
      openPipeline: true,
      callout: '已关闭 1/w 透视校正（按 P 或右侧开关切换）：棋盘格沿对角线剧烈弯曲，这就是早年 3D 游戏贴图歪斜的根源。',
    },
  };

  const LAB_VARIANTS = [
    { key: 'helmet_original', label: '头盔原版基准（1.55 万面）', short: '原版基准', dir: 'helmet_original', family: 'helmet' },
    { key: 'helmet_remesh_dense_uvproj', label: '头盔加密重网格 1.3%（2.69 万面）', short: '加密重网格', dir: 'helmet_remesh_dense_uvproj', family: 'helmet' },
    { key: 'helmet_remesh_matched_raw', label: '头盔重网格 1.9% 原生采样（1.53 万面）', short: '重网格·直接采样', dir: 'helmet_remesh_matched_raw', family: 'helmet' },
    { key: 'helmet_remesh_matched_uvproj', label: '头盔重网格 1.9% + 重投影（1.53 万面）', short: '重网格·UV重投影', dir: 'helmet_remesh_matched_uvproj', family: 'helmet' },
    { key: 'helmet_remesh_coarse_uvproj', label: '头盔轻量重网格 2.6%（1.08 万面）', short: '轻量重网格 2.6%', dir: 'helmet_remesh_coarse_uvproj', family: 'helmet' },
    { key: 'helmet_qem_matched', label: '头盔 QEM 简化（1.08 万面）', short: 'QEM 1.08 万面', dir: 'helmet_qem_matched', family: 'helmet' },
    { key: 'helmet_qem_low', label: '头盔 QEM 极限减面（5,000 面）', short: 'QEM 5,000 面', dir: 'helmet_qem_low', family: 'helmet' },
    { key: 'apollo_original', label: '阿波罗原版 CAD（9.76 万面）', short: '阿波罗原版', dir: 'apollo_original', family: 'apollo' },
    { key: 'apollo_remesh_1.5pct', label: '阿波罗重网格 1.5%（4.65 万面）', short: '阿波罗重网格', dir: 'apollo_remesh_1.5pct', family: 'apollo' },
    { key: 'apollo_qem_30k', label: '阿波罗 QEM 3 万面（3.00 万面）', short: '阿波罗 QEM 30k', dir: 'apollo_qem_30k', family: 'apollo' },
  ];

  const VIEW_LABELS_ZH = {
    shaded: '真实着色',
    wireframe_overlay: '线框叠加',
    normal: '法线方向',
    uv_checker: 'UV 棋盘格',
  };

  const LAB_PRESETS = [
    {
      id: 'coarse_vs_qem',
      title: '重网格 vs QEM 简化（同为 1.08 万面）',
      leftSrc: '../../experiments/renders/helmet_remesh_coarse_uvproj/shaded.png',
      rightSrc: '../../experiments/renders/helmet_qem_matched/shaded.png',
      leftLabel: '轻量重网格 2.6%（10,796 面）',
      rightLabel: 'QEM 纹理保真（10,796 面）',
      thLeft: '轻量重网格',
      thRight: 'QEM 保真',
      leftKey: 'helmet_remesh_coarse_uvproj',
      rightKey: 'helmet_qem_matched',
      pairLeft: 'helmet_remesh_coarse_uvproj',
      pairRight: 'helmet_qem_matched',
      view: 'shaded',
      note: '同样限制在 10,796 个三角面时：均匀重网格强行均分面积，导致边缘倒角变软；QEM 则把顶点集中留给棱角与细节，几何 RMS 误差低了 4.5 倍（0.001188 vs 0.005389）。',
    },
    {
      id: 'orig_vs_raw',
      title: '原版基准 vs 重网格贴图撕裂',
      leftSrc: '../../experiments/renders/helmet_original/shaded.png',
      rightSrc: '../../experiments/renders/helmet_remesh_matched_raw/shaded.png',
      leftLabel: '原版基准（15,452 面）',
      rightLabel: '重网格直接采样（15,331 面）',
      thLeft: '原版基准',
      thRight: '重网格直接采样',
      leftKey: 'helmet_original',
      rightKey: 'helmet_remesh_matched_raw',
      pairLeft: 'helmet_original',
      pairRight: 'helmet_remesh_matched_raw',
      view: 'shaded',
      note: '面数几乎持平（约 1.54 万面），但各向同性重网格直接打断了原始 UV 拼缝，造成 30.12% 的三角面贴图偏移超过 10 像素，面罩青色瞄准环与额头纹理出现拉扯撕裂。',
    },
    {
      id: 'raw_vs_reproj',
      title: '重网格直接采样 vs UV 重投影修复',
      leftSrc: '../../experiments/renders/helmet_remesh_matched_raw/shaded.png',
      rightSrc: '../../experiments/renders/helmet_remesh_matched_uvproj/shaded.png',
      leftLabel: '直接采样 UV（严重漂移）',
      rightLabel: '同岛重心 UV 重投影',
      thLeft: '直接采样',
      thRight: 'UV 重投影',
      leftKey: 'helmet_remesh_matched_raw',
      rightKey: 'helmet_remesh_matched_uvproj',
      pairLeft: 'helmet_remesh_matched_raw',
      pairRight: 'helmet_remesh_matched_uvproj',
      view: 'shaded',
      note: '左右两图的 15,331 个三角形位置完全一致。同岛重心最近点 UV 重投影在不增减面数的前提下，将 >10px 的严重贴图漂移率从 30.12% 压低到 6.18%，完整救回面罩全息标线。',
    },
    {
      id: 'apollo_remesh_qem',
      title: '阿波罗硬表面 CAD：重网格 vs QEM',
      leftSrc: '../../experiments/renders/apollo_remesh_1.5pct/shaded.png',
      rightSrc: '../../experiments/renders/apollo_qem_30k/shaded.png',
      leftLabel: '重网格 1.5%（46,467 面）',
      rightLabel: 'QEM 简化（29,999 面）',
      thLeft: '重网格 1.5%',
      thRight: 'QEM 3 万面',
      leftKey: 'apollo_remesh_1.5pct',
      rightKey: 'apollo_qem_30k',
      pairLeft: 'apollo_remesh_1.5pct',
      pairRight: 'apollo_qem_30k',
      view: 'shaded',
      note: '面对棱角分明且含多层隔热箔片的硬表面 CAD 资产：重网格容易把相邻薄壁粘连混色，而 QEM 在少用 1.65 万个面的情况下，几何 RMS 误差反而更低 35%。',
    },
    {
      id: 'normal_on_off',
      title: '管线对比：法线贴图开 vs 关',
      leftSrc: '../../experiments/renders/helmet_original/shaded.png',
      rightSrc: '../../experiments/renders/edge_cases/helmet_no_normalmap.png',
      leftLabel: '开启切线法线贴图（TBN）',
      rightLabel: '关闭法线贴图（纯几何法线）',
      thLeft: '开启法线贴图',
      thRight: '关闭法线贴图',
      ablationRows: [
        { k: '三角面数', a: '15,452', b: '15,452', clsA: '', clsB: '' },
        { k: '法线来源', a: '切线空间法线贴图', b: '仅顶点插值法线', clsA: 'val-good', clsB: '' },
        { k: '额外几何开销', a: '0 个三角面', b: '0 个三角面', clsA: 'val-good', clsB: '' },
        { k: '细节质感', a: '划痕、接缝、蜂窝浮雕清晰', b: '装甲平滑无微表面凹凸', clsA: 'val-strong', clsB: 'val-bad' },
      ],
      note: '观察头部绿色六角网格与额头接缝：法线贴图通过逐像素扰动法线向量，在不增加哪怕 1 个三角形的情况下，渲染出真实的金属划痕立体感。',
    },
    {
      id: 'bilinear_vs_nearest',
      title: '纹理过滤：双线性插值 vs 最近邻',
      leftSrc: '../../experiments/renders/edge_cases/helmet_filter_bilinear.png',
      rightSrc: '../../experiments/renders/edge_cases/helmet_filter_nearest.png',
      leftLabel: '双线性纹理过滤',
      rightLabel: '最近邻直接取点',
      thLeft: '双线性过滤',
      thRight: '最近邻采样',
      ablationRows: [
        { k: '每像素采样数', a: '2×2 邻域加权', b: '1 个最近纹素', clsA: 'val-strong', clsB: '' },
        { k: '文字图标边缘', a: '顺滑抗锯齿', b: '阶梯马赛克锯齿', clsA: 'val-good', clsB: 'val-bad' },
        { k: '斜视微细节', a: '连续平滑过渡', b: '显著像素块闪烁', clsA: 'val-good', clsB: 'val-bad' },
      ],
      note: '拖动中线到头盔额头标识和青色准星圆环上：最近邻采样会暴露方形像素颗粒；双线性过滤对四周 4 个纹素做平滑插值，让文字与线条顺滑清晰。',
    },
    {
      id: 'persp_on_off',
      title: '渲染原理：1/w 透视校正开 vs 关',
      leftSrc: '../../experiments/renders/edge_cases/q1_persp_on.png',
      rightSrc: '../../experiments/renders/edge_cases/q1_persp_off.png',
      leftLabel: '开启 1/w 透视校正',
      rightLabel: '关闭校正（屏幕线性插值）',
      thLeft: '1/w 透视校正',
      thRight: '屏幕仿射插值',
      ablationRows: [
        { k: '插值公式', a: '先除 w、插值后再还原', b: '直接按屏幕重心线性插值', clsA: 'val-good', clsB: 'val-bad' },
        { k: '斜坡棋盘格', a: '线条笔直透视收敛', b: '沿三角形对角线折弯错位', clsA: 'val-good', clsB: 'val-bad' },
        { k: '验证结论', a: '满足透视投影射影不变量', b: '产生经典 PS1 式贴图畸变', clsA: 'val-strong', clsB: '' },
      ],
      note: '三维点经过透视投影后不再保持线性关系。如果不把深度倒数 1/w 带入重心坐标插值，斜坡棋盘格就会沿着对角线弯折扭曲。',
    },
    {
      id: 'zbuf_on_off',
      title: '渲染原理：Z-Buffer 深度测试开 vs 关',
      leftSrc: '../../experiments/renders/edge_cases/q2_zbuf_on.png',
      rightSrc: '../../experiments/renders/edge_cases/q2_zbuf_off.png',
      leftLabel: '开启像素级深度缓冲',
      rightLabel: '关闭测试（按绘制顺序覆盖）',
      thLeft: 'Z-Buffer 开启',
      thRight: '画家顺序覆盖',
      ablationRows: [
        { k: '遮挡粒度', a: '逐像素比较浮点深度 Z', b: '整块物体按输入顺序覆盖', clsA: 'val-good', clsB: 'val-bad' },
        { k: '交叉穿插处', a: '精准算出血肉锐利交线', b: '后画物体整体压死前者', clsA: 'val-good', clsB: 'val-bad' },
        { k: '核心意义', a: '彻底消除复杂拓扑前后依赖', b: '互相穿透模型永远画不对', clsA: 'val-strong', clsB: '' },
      ],
      note: '相互穿插的珊瑚色与青色平板谁都不完全在谁前面，无法整体排序。只有 Z-Buffer 在每个像素独立比较深度，才能切出锐利交界线。',
    },
  ];

  const appState = {
    mod: null,
    api: null,
    theme: 'dark',
    metricsByKey: {},
    fetchedFiles: new Set(),
    activeTab: 'live',
    activeModelKey: 'helmet_original',
    activeDemoId: 'hero',
    analyticsFilter: 'all',
    isCustomUpload: false,
    customLabel: '',
    sidebarCollapsed: false,
    mode: 0,
    dragQuality: 'smooth',
    showGrid: false,
    lightDragMode: false,
    orbit: { yaw: 24, pitch: 8, dist: 3.40, tx: 0, ty: -0.09, tz: 0, nearZ: 0.1, farZ: 100.0 },
    fov: 45,
    flags: { persp: true, zbuf: true, normal: true, cull: true, flipV: true, bilinear: true, ssaa: false },
    light: { az: 37, el: 35, amb: 0.24, spec: 0.50, fill: 0.28 },
    xray: { enabled: false, splitPct: 50, rightPass: 'wire_overlay' },
    xrayLeftBuf: null,
    turntable: false,
    dragging: false,
    dragMode: 'orbit',
    lastX: 0,
    lastY: 0,
    refineTimer: null,
    resizeTimer: null,
    lightHudTimer: null,
    animFrameId: null,
    lastStageAspect: 1.25,
    cachedImgData: null,
    smoothFps: 0,
    lastFrameTs: 0,
    frameHistory: [],
  };

  const $ = (id) => document.getElementById(id);

  function normalizePosix(path) {
    const parts = path.split('/');
    const stack = [];
    for (const part of parts) {
      if (!part || part === '.') continue;
      if (part === '..') stack.pop();
      else stack.push(part);
    }
    return '/' + stack.join('/');
  }

  function ensureMemfsDir(FS, dirPath) {
    const clean = normalizePosix(dirPath);
    if (clean === '/') return;
    const parts = clean.split('/').filter(Boolean);
    let cur = '';
    for (const p of parts) {
      cur += '/' + p;
      try {
        FS.stat(cur);
      } catch {
        FS.mkdir(cur);
      }
    }
  }

  function parseCsv(text) {
    const lines = text.trim().split(/\r?\n/);
    if (lines.length < 2) return {};
    const headers = lines[0].split(',');
    const out = {};
    for (let i = 1; i < lines.length; i++) {
      const cols = lines[i].split(',');
      if (cols.length !== headers.length) continue;
      const row = {};
      headers.forEach((h, idx) => { row[h] = cols[idx]; });
      out[row.model_variant] = row;
    }
    return out;
  }

  async function fetchIntoMemfs(relRepoPath) {
    const memPath = normalizePosix(relRepoPath);
    if (appState.fetchedFiles.has(memPath)) return memPath;

    const url = '../../' + memPath.replace(/^\//, '');
    const resp = await fetch(url);
    if (!resp.ok) throw new Error(`HTTP ${resp.status} 加载失败: ${url}`);
    const buf = new Uint8Array(await resp.arrayBuffer());
    const dir = memPath.slice(0, memPath.lastIndexOf('/'));
    ensureMemfsDir(appState.mod.FS, dir);
    appState.mod.FS.writeFile(memPath, buf);
    appState.fetchedFiles.add(memPath);
    return memPath;
  }

  function parseMtlLinksFromObj(objText, objMemPath) {
    const objDir = objMemPath.slice(0, objMemPath.lastIndexOf('/'));
    const mtls = [];
    for (const raw of objText.split(/\r?\n/)) {
      const line = raw.trim();
      if (line.startsWith('mtllib ')) {
        const rel = line.slice(7).trim();
        if (rel) mtls.push(normalizePosix(objDir + '/' + rel));
      }
    }
    return mtls;
  }

  function parseTexturesFromMtl(mtlText, mtlMemPath) {
    const mtlDir = mtlMemPath.slice(0, mtlMemPath.lastIndexOf('/'));
    const texKeys = new Set(['map_kd', 'map_bump', 'bump', 'norm', 'map_ks', 'map_ke', 'map_ao', 'map_ka', 'map_pr', 'map_pm']);
    const textures = [];
    for (const raw of mtlText.split(/\r?\n/)) {
      const line = raw.trim();
      if (!line || line.startsWith('#')) continue;
      const parts = line.split(/\s+/);
      if (parts.length < 2) continue;
      if (texKeys.has(parts[0].toLowerCase())) {
        textures.push(normalizePosix(mtlDir + '/' + parts[parts.length - 1]));
      }
    }
    return Array.from(new Set(textures));
  }

  async function ensureObjAndDependencies(relObjPath) {
    const objMemPath = await fetchIntoMemfs(relObjPath);
    const objBytes = appState.mod.FS.readFile(objMemPath);
    const objText = new TextDecoder().decode(objBytes);
    const mtlMemPaths = parseMtlLinksFromObj(objText, objMemPath);

    const allTexPaths = [];
    for (const mtlMemPath of mtlMemPaths) {
      const resolvedMtl = await fetchIntoMemfs(mtlMemPath);
      const mtlBytes = appState.mod.FS.readFile(resolvedMtl);
      const mtlText = new TextDecoder().decode(mtlBytes);
      allTexPaths.push(...parseTexturesFromMtl(mtlText, resolvedMtl));
    }

    const uniqueTex = Array.from(new Set(allTexPaths));
    await Promise.all(uniqueTex.map((tp) => fetchIntoMemfs(tp)));
    return objMemPath;
  }

  function setLoading(visible, msg = '正在加载...') {
    const el = $('loading-overlay');
    if (visible) {
      $('loading-text').textContent = msg;
      el.classList.remove('hidden');
    } else {
      el.classList.add('hidden');
    }
  }

  function setSceneCaption(text) {
    const el = $('scene-caption');
    if (el && text) el.textContent = text;
  }

  function syncDemoHighlight(demoId) {
    appState.activeDemoId = demoId;
    document.querySelectorAll('.demo-chip').forEach((chip) => {
      chip.classList.toggle('active', demoId !== null && chip.dataset.demo === demoId);
    });
  }

  function updateQuickMetricStrip(key) {
    const entry = MODEL_CATALOG[key];
    const trisEl = $('qm-tris');
    const errEl = $('qm-err');
    const uvEl = $('qm-uv');

    if (appState.isCustomUpload && appState.api) {
      trisEl.textContent = `${appState.api.getTriCount().toLocaleString()} 面`;
      errEl.textContent = '自定义模型';
      uvEl.className = 'qm-pill';
      uvEl.textContent = appState.customLabel;
      return;
    }

    if (entry && entry.type === 'synthetic') {
      trisEl.textContent = '算法验证场景';
      errEl.textContent = '可开关 P / Z 检查不变量';
      uvEl.className = 'qm-pill';
      uvEl.textContent = entry.scene;
      return;
    }

    const row = entry && appState.metricsByKey[entry.metricKey];
    if (!row) {
      trisEl.textContent = '-- 面';
      errEl.textContent = 'RMS --';
      uvEl.className = 'qm-pill';
      uvEl.textContent = '贴图偏移 --';
      return;
    }

    trisEl.textContent = `${Number(row.triangles_count).toLocaleString()} 面`;
    const rmsNum = Number(row.hausdorff_rms_units);
    errEl.textContent = `RMS ${rmsNum === 0 ? '0.0000' : row.hausdorff_rms_units}`;
    errEl.className = 'qm-pill' + (rmsNum > 0 && rmsNum <= 0.0015 ? ' good' : '');

    if (row.uv_corrupt_pct === 'NA') {
      uvEl.className = 'qm-pill';
      uvEl.textContent = `最小角 ${Number(row.min_angle_mean_deg).toFixed(1)}°`;
    } else {
      const uv = Number(row.uv_corrupt_pct);
      uvEl.className = 'qm-pill ' + (uv > 15 ? 'bad' : (uv <= 3 ? 'good' : 'warn'));
      uvEl.textContent = `贴图偏移 ${uv.toFixed(2)}%`;
    }
  }

  // ==================== THEME & CPU BACKGROUND ====================
  function syncCpuBackground() {
    if (!appState.api) return;
    const stage = $('viewport-stage');
    const useBlueprint = appState.theme === 'light' && (
      appState.mode === 1 ||
      appState.mode === 6 ||
      (appState.xray.enabled && (appState.xray.rightPass === 'wireframe' || appState.xray.rightPass === 'depth'))
    );

    if (appState.theme === 'light' && !useBlueprint) {
      appState.api.setBg(236, 237, 241);
      stage?.classList.remove('blueprint-bg');
    } else if (useBlueprint) {
      appState.api.setBg(20, 22, 28);
      stage?.classList.add('blueprint-bg');
    } else {
      appState.api.setBg(12, 13, 16);
      stage?.classList.remove('blueprint-bg');
    }
  }

  function applyTheme(theme) {
    appState.theme = theme === 'light' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', appState.theme);
    try { localStorage.setItem('tr_theme', appState.theme); } catch {}
    $('icon-sun')?.classList.toggle('hidden', appState.theme === 'light');
    $('icon-moon')?.classList.toggle('hidden', appState.theme === 'dark');
    syncCpuBackground();
    if (appState.api && appState.activeTab === 'live') renderFrame(false);
    if (appState.activeTab === 'analytics') renderAnalyticsTab();
  }

  // ==================== 3D AXIS ORIENTATION GIZMO ====================
  function updateAxisGizmo() {
    const svg = $('axis-svg');
    if (!svg) return;
    const yaw = appState.orbit.yaw * Math.PI / 180;
    const pitch = appState.orbit.pitch * Math.PI / 180;
    const cosY = Math.cos(yaw), sinY = Math.sin(yaw);
    const cosP = Math.cos(pitch), sinP = Math.sin(pitch);

    // Camera orthonormal vectors matching camera.h lookAt
    const rx = cosY, ry = 0, rz = -sinY;
    const ux = -sinP * sinY, uy = cosP, uz = -sinP * cosY;
    const tx = cosP * sinY, ty = sinP, tz = cosP * cosY;

    const poles = [
      { id: '+X', label: 'X', v: [1, 0, 0], color: '#f87171', pos: true },
      { id: '-X', label: '-X', v: [-1, 0, 0], color: '#f87171', pos: false },
      { id: '+Y', label: 'Y', v: [0, 1, 0], color: '#34d399', pos: true },
      { id: '-Y', label: '-Y', v: [0, -1, 0], color: '#34d399', pos: false },
      { id: '+Z', label: 'Z', v: [0, 0, 1], color: '#6378ff', pos: true },
      { id: '-Z', label: '-Z', v: [0, 0, -1], color: '#6378ff', pos: false },
    ].map((p) => {
      const [vx, vy, vz] = p.v;
      const sx = (vx * rx + vy * ry + vz * rz) * 24;
      const sy = -(vx * ux + vy * uy + vz * uz) * 24;
      const depth = vx * tx + vy * ty + vz * tz;
      return { ...p, sx, sy, depth };
    }).sort((a, b) => a.depth - b.depth);

    const linesSvg = poles.filter((p) => p.pos).map((p) =>
      `<line x1="0" y1="0" x2="${p.sx.toFixed(1)}" y2="${p.sy.toFixed(1)}" stroke="${p.color}" stroke-width="1.8" stroke-opacity="0.72" />`
    ).join('');

    const polesSvg = poles.map((p) => {
      const r = p.pos ? 7.5 : 5.2;
      const alpha = (p.pos ? 0.95 : 0.45) * (p.depth < -0.2 ? 0.65 : 1);
      return `
        <g class="axis-pole" data-axis="${p.id}" opacity="${alpha.toFixed(2)}">
          <circle cx="${p.sx.toFixed(1)}" cy="${p.sy.toFixed(1)}" r="${r}" fill="${p.pos ? p.color : 'transparent'}" stroke="${p.color}" stroke-width="${p.pos ? '0' : '1.4'}" />
          ${p.pos ? `<text x="${p.sx.toFixed(1)}" y="${(p.sy + 3.2).toFixed(1)}" fill="#0d0e12" font-size="8.5" font-weight="800" text-anchor="middle">${p.label}</text>` : ''}
        </g>
      `;
    }).join('');

    svg.innerHTML = `${linesSvg}<circle cx="0" cy="0" r="2.2" fill="var(--text-muted)" />${polesSvg}`;
  }

  function animateOrbitTo(target) {
    if (appState.animFrameId) {
      cancelAnimationFrame(appState.animFrameId);
      appState.animFrameId = null;
    }
    if (appState.turntable) toggleTurntable(false);

    const start = { ...appState.orbit };
    const endYaw = target.yaw !== undefined ? target.yaw : start.yaw;
    const deltaYaw = (((endYaw - start.yaw) % 360) + 540) % 360 - 180;
    const end = {
      yaw: start.yaw + deltaYaw,
      pitch: target.pitch !== undefined ? target.pitch : start.pitch,
      dist: target.dist !== undefined ? target.dist : start.dist,
      tx: target.tx !== undefined ? target.tx : start.tx,
      ty: target.ty !== undefined ? target.ty : start.ty,
      tz: target.tz !== undefined ? target.tz : start.tz,
    };

    const duration = 260;
    const t0 = performance.now();
    const step = (now) => {
      const rawT = Math.min(1, (now - t0) / duration);
      const e = 1 - Math.pow(1 - rawT, 3);
      appState.orbit.yaw = start.yaw + (end.yaw - start.yaw) * e;
      appState.orbit.pitch = start.pitch + (end.pitch - start.pitch) * e;
      appState.orbit.dist = start.dist + (end.dist - start.dist) * e;
      appState.orbit.tx = start.tx + (end.tx - start.tx) * e;
      appState.orbit.ty = start.ty + (end.ty - start.ty) * e;
      appState.orbit.tz = start.tz + (end.tz - start.tz) * e;
      renderFrame(rawT < 1);
      if (rawT < 1) {
        appState.animFrameId = requestAnimationFrame(step);
      } else {
        appState.animFrameId = null;
        renderFrame(false);
      }
    };
    appState.animFrameId = requestAnimationFrame(step);
  }

  // ==================== UI SYNC & SLIDER FILLS ====================
  function updateRangeProgress(input) {
    if (!input) return;
    const min = Number(input.min || 0);
    const max = Number(input.max || 100);
    const val = Number(input.value || 0);
    const pct = max > min ? ((val - min) / (max - min)) * 100 : 0;
    input.style.setProperty('--pct', `${pct.toFixed(1)}%`);
  }

  function updateXrayUi() {
    const overlay = $('xray-overlay');
    const divider = $('xray-divider');
    const rightMeta = XRAY_PASSES[appState.xray.rightPass] || XRAY_PASSES.wire_overlay;

    overlay?.classList.toggle('hidden', !appState.xray.enabled);
    $('btn-xray')?.classList.toggle('active', appState.xray.enabled);
    if (divider) divider.style.setProperty('--xray', `${appState.xray.splitPct.toFixed(1)}%`);
    if ($('xray-label-l-txt')) $('xray-label-l-txt').textContent = MODE_NAMES_ZH[appState.mode] || '真实着色';
    if ($('xray-label-r-txt')) $('xray-label-r-txt').textContent = rightMeta.label;
    document.querySelectorAll('.xpp-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.xrayPass === appState.xray.rightPass);
    });
    syncXrayOverlayBounds();
  }

  function syncXrayOverlayBounds() {
    const stage = $('viewport-stage');
    const canvas = $('viewport');
    const overlay = $('xray-overlay');
    if (!stage || !canvas || !overlay || !appState.xray.enabled) return;

    const sr = stage.getBoundingClientRect();
    if (sr.width <= 0 || sr.height <= 0 || canvas.width <= 0 || canvas.height <= 0) return;
    const ca = canvas.width / canvas.height;
    const sa = sr.width / sr.height;

    let cw = sr.width, ch = sr.height, left = 0, top = 0;
    if (sa > ca) {
      cw = sr.height * ca;
      left = (sr.width - cw) * 0.5;
    } else {
      ch = sr.width / ca;
      top = (sr.height - ch) * 0.5;
    }
    overlay.style.left = `${Math.round(left)}px`;
    overlay.style.top = `${Math.round(top)}px`;
    overlay.style.width = `${Math.round(cw)}px`;
    overlay.style.height = `${Math.round(ch)}px`;
  }

  function syncUiFromState() {
    document.querySelectorAll('.mode-btn').forEach((btn) => {
      btn.classList.toggle('active', Number(btn.dataset.mode) === appState.mode);
    });
    $('mode-desc').textContent = MODE_DESCRIPTIONS[appState.mode] || '';

    $('flag-persp').checked = appState.flags.persp;
    $('flag-zbuf').checked = appState.flags.zbuf;
    $('flag-normal').checked = appState.flags.normal;
    $('flag-cull').checked = appState.flags.cull;
    $('flag-flipv').checked = appState.flags.flipV;
    $('flag-bilinear').checked = appState.flags.bilinear;
    $('flag-ssaa').checked = appState.flags.ssaa;
    $('flag-grid').checked = appState.showGrid;
    $('stage-grid')?.classList.toggle('hidden', !appState.showGrid);

    document.querySelectorAll('#drag-quality-seg .seg-opt').forEach((b) => {
      b.classList.toggle('active', b.dataset.dq === appState.dragQuality);
    });

    $('btn-ssaa-quick').classList.toggle('active', appState.flags.ssaa);
    $('btn-ssaa-quick').querySelector('span').textContent = appState.flags.ssaa ? '2× 抗锯齿·开' : '2× 抗锯齿';

    $('btn-light-mode').classList.toggle('warn-active', appState.lightDragMode);
    $('viewport-stage')?.classList.toggle('light-drag-active', appState.lightDragMode);

    $('sl-az').value = String(Math.round(appState.light.az));
    $('val-az').textContent = `${Math.round(appState.light.az)}°`;
    $('sl-el').value = String(Math.round(appState.light.el));
    $('val-el').textContent = `${Math.round(appState.light.el)}°`;
    $('sl-amb').value = String(appState.light.amb);
    $('val-amb').textContent = appState.light.amb.toFixed(2);
    $('sl-spec').value = String(appState.light.spec);
    $('val-spec').textContent = appState.light.spec.toFixed(2);
    $('sl-fill').value = String(appState.light.fill);
    $('val-fill').textContent = appState.light.fill.toFixed(2);
    $('sl-fov').value = String(appState.fov);
    $('val-fov').textContent = `${appState.fov}°`;

    document.querySelectorAll('input[type="range"]').forEach(updateRangeProgress);

    const ttBtn = $('btn-turntable');
    ttBtn.classList.toggle('active', appState.turntable);
    ttBtn.querySelector('span').textContent = appState.turntable ? '暂停旋转' : '自动旋转';

    updateXrayUi();
  }

  // ==================== CPU RENDERER DISPATCH ====================
  function computeStageDimensions(interactivePass) {
    const stage = $('viewport-stage');
    if (stage) {
      const rect = stage.getBoundingClientRect();
      if (rect.width > 120 && rect.height > 120) {
        appState.lastStageAspect = Math.max(0.8, Math.min(1.65, rect.width / rect.height));
      }
    }
    const aspect = appState.lastStageAspect;
    const isDraft = interactivePass && appState.dragQuality === 'smooth';
    const targetArea = isDraft ? 205000 : 520000;
    const minSide = isDraft ? 280 : 360;
    const maxSide = isDraft ? 580 : 960;

    let h = Math.round(Math.sqrt(targetArea / aspect) / 2) * 2;
    let w = Math.round((h * aspect) / 2) * 2;
    if (w > maxSide) {
      w = maxSide;
      h = Math.round((w / aspect) / 2) * 2;
    }
    if (h > maxSide) {
      h = maxSide;
      w = Math.round((h * aspect) / 2) * 2;
    }
    return {
      w: Math.max(minSide, w),
      h: Math.max(minSide, h),
      isDraft,
    };
  }

  function pushParamsToWasm(isDraft, modeOverride = null, normalOverride = null) {
    const api = appState.api;
    const o = appState.orbit;
    api.setCameraOrbit(o.yaw, o.pitch, o.dist, o.tx, o.ty, o.tz, appState.fov, o.nearZ, o.farZ);
    api.setLight(appState.light.az, appState.light.el, appState.light.amb, appState.light.spec, appState.light.fill);
    api.setMode(modeOverride !== null ? modeOverride : appState.mode);
    const ssaaNow = isDraft ? 1 : (appState.flags.ssaa ? 2 : 1);
    const normOn = normalOverride !== null ? normalOverride : appState.flags.normal;
    api.setFlags(
      appState.flags.persp ? 1 : 0,
      appState.flags.zbuf ? 1 : 0,
      normOn ? 1 : 0,
      appState.flags.cull ? 1 : 0,
      appState.flags.flipV ? 1 : 0,
      appState.flags.bilinear ? 1 : 0,
      ssaaNow
    );
    return ssaaNow;
  }

  function renderFrame(interactivePass) {
    if (!appState.api) return;
    syncCpuBackground();

    const { w: targetW, h: targetH, isDraft } = computeStageDimensions(interactivePass);
    const ssaaNow = pushParamsToWasm(isDraft);
    appState.api.render(targetW, targetH);

    const w = appState.api.getWidth();
    const h = appState.api.getHeight();
    const ptr = appState.api.getPixels();
    if (!ptr || w <= 0 || h <= 0) return;

    const canvas = $('viewport');
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      appState.cachedImgData = null;
    }
    const ctx = canvas.getContext('2d');
    if (!appState.cachedImgData || appState.cachedImgData.width !== w || appState.cachedImgData.height !== h) {
      appState.cachedImgData = ctx.createImageData(w, h);
    }

    let ms = appState.api.getRenderTimeMs();
    const totalBytes = w * h * 4;

    if (appState.xray.enabled) {
      if (!appState.xrayLeftBuf || appState.xrayLeftBuf.length !== totalBytes) {
        appState.xrayLeftBuf = new Uint8Array(totalBytes);
      }
      // Snapshot Pass 1 (Left) before WASM overwrites internal framebuffer in Pass 2
      appState.xrayLeftBuf.set(appState.mod.HEAPU8.subarray(ptr, ptr + totalBytes));

      const rightMeta = XRAY_PASSES[appState.xray.rightPass] || XRAY_PASSES.wire_overlay;
      pushParamsToWasm(isDraft, rightMeta.mode, rightMeta.forceNoNormal ? false : appState.flags.normal);
      appState.api.render(targetW, targetH);
      const ptr2 = appState.api.getPixels();
      ms += appState.api.getRenderTimeMs();

      const rightBytes = appState.mod.HEAPU8.subarray(ptr2, ptr2 + totalBytes);
      const out = appState.cachedImgData.data;
      const splitX = Math.max(0, Math.min(w, Math.round(w * (appState.xray.splitPct / 100))));
      const rowBytes = w * 4;
      const leftRowBytes = splitX * 4;
      for (let y = 0; y < h; y++) {
        const off = y * rowBytes;
        out.set(appState.xrayLeftBuf.subarray(off, off + leftRowBytes), off);
        out.set(rightBytes.subarray(off + leftRowBytes, off + rowBytes), off + leftRowBytes);
      }
      // Restore main stats from Pass 1 mode cleanly
      ctx.putImageData(appState.cachedImgData, 0, 0);
      syncXrayOverlayBounds();
    } else {
      const srcBytes = appState.mod.HEAPU8.subarray(ptr, ptr + totalBytes);
      appState.cachedImgData.data.set(srcBytes);
      ctx.putImageData(appState.cachedImgData, 0, 0);
    }

    updateAxisGizmo();

    // Telemetry + Quality state indicator + Sparkline
    const instFps = ms > 0.05 ? 1000.0 / ms : 999.0;
    appState.smoothFps = appState.smoothFps === 0 ? instFps : (0.72 * appState.smoothFps + 0.28 * instFps);

    const tin = appState.api.getTriCount();
    const tclip = appState.api.getTrisClipped();
    const tdraw = appState.api.getTrisDrawn();

    $('stat-time').textContent = `${ms.toFixed(1)} ms`;
    $('stat-fps').textContent = `${appState.smoothFps.toFixed(1)} FPS`;
    $('stat-tris-short').textContent = tdraw.toLocaleString();

    const qDot = $('stat-quality-dot');
    const qTxt = $('stat-quality-txt');
    if (qDot && qTxt) {
      qDot.className = 'q-dot ' + (isDraft ? 'draft' : 'crisp');
      qTxt.textContent = isDraft ? '交互草图' : (appState.xray.enabled ? '剖切双通道' : '高清');
    }

    $('stat-res').textContent = `${w}×${h} (${ssaaNow}×)`;
    $('stat-verts').textContent = appState.api.getVertCount().toLocaleString();
    $('stat-tris').textContent = `${tin.toLocaleString()} → ${tclip.toLocaleString()} → ${tdraw.toLocaleString()}`;
    $('stat-frags').textContent = Math.round(appState.api.getFragsShaded()).toLocaleString();

    appState.frameHistory.push(ms);
    if (appState.frameHistory.length > 30) appState.frameHistory.shift();
    const avgMs = appState.frameHistory.reduce((a, b) => a + b, 0) / appState.frameHistory.length;
    if ($('sparkline-meta')) $('sparkline-meta').textContent = `均值 ${avgMs.toFixed(1)} ms`;
    window.TinyCharts?.renderSparkline($('frame-sparkline'), appState.frameHistory);
  }

  function scheduleRender(interactivePass = false, withSettle = true) {
    renderFrame(interactivePass);
    if (appState.refineTimer) {
      clearTimeout(appState.refineTimer);
      appState.refineTimer = null;
    }
    if (interactivePass && appState.dragQuality === 'smooth' && withSettle && !appState.turntable) {
      appState.refineTimer = setTimeout(() => {
        appState.refineTimer = null;
        renderFrame(false);
      }, 180);
    }
  }

  async function selectCatalogModel(key, options = {}) {
    const entry = MODEL_CATALOG[key];
    if (!entry || !appState.api) return;

    appState.activeModelKey = key;
    appState.isCustomUpload = false;
    $('model-select').value = key;

    setLoading(true, `正在载入「${entry.label}」...`);
    try {
      let ok = 0;
      if (entry.type === 'synthetic') {
        ok = appState.api.loadSynthetic(entry.scene);
      } else {
        const memPath = await ensureObjAndDependencies(entry.obj);
        setLoading(true, '正在解析几何网格与贴图...');
        ok = appState.api.loadObj(memPath);
      }

      if (!ok) {
        const err = appState.api.getLastError();
        throw new Error(err || 'WASM 模型加载失败');
      }

      appState.orbit = { ...(options.orbit || entry.orbit), farZ: 100.0 };
      appState.fov = 45;
      appState.mode = options.mode !== undefined ? options.mode : entry.defaultMode;
      if (options.flags) {
        appState.flags = { ...options.flags };
      } else {
        appState.flags.cull = entry.defaultCull;
        appState.flags.persp = true;
        appState.flags.zbuf = true;
        appState.flags.normal = true;
        appState.flags.flipV = true;
        appState.flags.bilinear = true;
      }

      if (options.demoId !== undefined) {
        syncDemoHighlight(options.demoId);
      } else {
        syncDemoHighlight(key === 'helmet_original' ? 'hero' : (key === 'helmet_remesh_matched_raw' ? 'uv_tear' : null));
      }

      syncUiFromState();
      updateQuickMetricStrip(key);
      setSceneCaption(options.callout || entry.callout);
      renderFrame(false);
      if (appState.activeTab === 'analytics') renderAnalyticsTab();
    } catch (err) {
      console.error(err);
      alert(`加载模型失败：${err.message}`);
    } finally {
      setLoading(false);
    }
  }

  async function applyQuickDemo(demoId) {
    const demo = QUICK_DEMOS[demoId];
    if (!demo || !appState.api) return;

    if (demo.openPipeline) $('sec-pipeline').open = true;

    await selectCatalogModel(demo.model, {
      mode: demo.mode,
      flags: demo.flags,
      orbit: demo.orbit,
      demoId,
      callout: demo.callout,
    });
  }

  async function handleCustomUpload(fileList) {
    if (!fileList || fileList.length === 0 || !appState.api) return;
    const files = Array.from(fileList);
    const objFile = files.find((f) => f.name.toLowerCase().endsWith('.obj'));
    if (!objFile) {
      $('upload-status').textContent = '请至少选中或拖入一个 .obj 模型文件。';
      return;
    }

    setLoading(true, `正在将 ${files.length} 个本地文件写入浏览器内存...`);
    try {
      ensureMemfsDir(appState.mod.FS, '/user_upload');
      for (const f of files) {
        const buf = new Uint8Array(await f.arrayBuffer());
        appState.mod.FS.writeFile('/user_upload/' + f.name, buf);
      }
      const ok = appState.api.loadObj('/user_upload/' + objFile.name);
      if (!ok) {
        throw new Error(appState.api.getLastError() || 'OBJ 解析失败');
      }
      const cx = appState.api.getBboxCx();
      const cy = appState.api.getBboxCy();
      const cz = appState.api.getBboxCz();
      const r = appState.api.getBboxRadius();

      appState.isCustomUpload = true;
      appState.customLabel = objFile.name;
      syncDemoHighlight(null);
      appState.orbit = {
        yaw: 24,
        pitch: 12,
        dist: Math.max(0.8, r * 2.65),
        tx: cx,
        ty: cy,
        tz: cz,
        nearZ: Math.max(0.01, r * 0.03),
        farZ: Math.max(100.0, r * 60.0),
      };
      appState.mode = 0;
      appState.flags.cull = true;
      syncUiFromState();
      updateQuickMetricStrip(appState.activeModelKey);
      $('upload-status').textContent = `已加载 ${objFile.name}（共 ${files.length} 个文件）`;
      setSceneCaption(`已载入本地模型「${objFile.name}」，镜头已按包围盒尺寸自动居中对齐。`);
      renderFrame(false);
    } catch (err) {
      console.error(err);
      $('upload-status').textContent = `加载失败：${err.message}`;
    } finally {
      setLoading(false);
    }
  }

  // ==================== INTERACTIONS: STAGE, XRAY, DRAG-DROP, RESIZER ====================
  function showTransientLightHud(text, autoHideAfterRelease = true) {
    const hud = $('light-hud');
    const txt = $('light-hud-text');
    if (!hud || !txt) return;
    txt.textContent = text;
    hud.classList.remove('hidden');
    if (appState.lightHudTimer) clearTimeout(appState.lightHudTimer);
    if (autoHideAfterRelease && !appState.lightDragMode) {
      appState.lightHudTimer = setTimeout(() => {
        hud.classList.add('hidden');
      }, 1100);
    }
  }

  function setupPointerInteraction() {
    const canvas = $('viewport');
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    canvas.addEventListener('pointerdown', (e) => {
      if (appState.animFrameId) {
        cancelAnimationFrame(appState.animFrameId);
        appState.animFrameId = null;
      }
      canvas.setPointerCapture(e.pointerId);
      appState.dragging = true;
      if (appState.lightDragMode || e.altKey) {
        appState.dragMode = 'light';
        showTransientLightHud(`主光源 · 方位 ${Math.round(appState.light.az)}° · 高度 ${Math.round(appState.light.el)}°`, false);
      } else {
        appState.dragMode = (e.button === 2 || e.shiftKey) ? 'pan' : 'orbit';
      }
      appState.lastX = e.clientX;
      appState.lastY = e.clientY;
    });

    canvas.addEventListener('pointermove', (e) => {
      if (!appState.dragging) return;
      const dx = e.clientX - appState.lastX;
      const dy = e.clientY - appState.lastY;
      appState.lastX = e.clientX;
      appState.lastY = e.clientY;
      if (dx === 0 && dy === 0) return;

      if (appState.dragMode === 'light') {
        let az = appState.light.az + dx * 0.48;
        if (az > 180) az -= 360;
        if (az < -180) az += 360;
        appState.light.az = az;
        appState.light.el = Math.max(-75, Math.min(85, appState.light.el - dy * 0.38));
        syncUiFromState();
        showTransientLightHud(`主光源 · 方位 ${Math.round(az)}° · 高度 ${Math.round(appState.light.el)}°`, false);
      } else if (appState.dragMode === 'orbit') {
        appState.orbit.yaw -= dx * 0.42;
        appState.orbit.pitch = Math.max(-85, Math.min(85, appState.orbit.pitch + dy * 0.42));
      } else {
        const yaw = appState.orbit.yaw * Math.PI / 180;
        const pitch = appState.orbit.pitch * Math.PI / 180;
        const fwd = [
          -Math.cos(pitch) * Math.sin(yaw),
          -Math.sin(pitch),
          -Math.cos(pitch) * Math.cos(yaw),
        ];
        let rx = -fwd[2], ry = 0, rz = fwd[0];
        const rLen = Math.hypot(rx, ry, rz) || 1;
        rx /= rLen; rz /= rLen;
        const ux = ry * fwd[2] - rz * fwd[1];
        const uy = rz * fwd[0] - rx * fwd[2];
        const uz = rx * fwd[1] - ry * fwd[0];
        const scale = appState.orbit.dist * 0.0022;
        appState.orbit.tx += -rx * dx * scale + ux * dy * scale;
        appState.orbit.ty += -ry * dx * scale + uy * dy * scale;
        appState.orbit.tz += -rz * dx * scale + uz * dy * scale;
      }
      scheduleRender(true, true);
    });

    const endDrag = (e) => {
      if (!appState.dragging) return;
      appState.dragging = false;
      try { canvas.releasePointerCapture(e.pointerId); } catch {}
      if (appState.dragMode === 'light') {
        showTransientLightHud(`主光源 · 方位 ${Math.round(appState.light.az)}° · 高度 ${Math.round(appState.light.el)}°`, true);
      }
      scheduleRender(true, true);
    };
    canvas.addEventListener('pointerup', endDrag);
    canvas.addEventListener('pointercancel', endDrag);

    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      const factor = Math.pow(1.0014, e.deltaY);
      appState.orbit.dist = Math.max(0.55, Math.min(14.0, appState.orbit.dist * factor));
      scheduleRender(true, true);
    }, { passive: false });

    canvas.addEventListener('dblclick', () => {
      const def = (MODEL_CATALOG[appState.activeModelKey]?.orbit) || { yaw: 24, pitch: 8, dist: 3.40, tx: 0, ty: -0.09, tz: 0 };
      animateOrbitTo(def);
    });

    // Axis Gizmo Click-to-View
    $('axis-svg')?.addEventListener('click', (e) => {
      const pole = e.target.closest('.axis-pole');
      if (!pole) return;
      const map = {
        '+X': { yaw: 90, pitch: 0 },
        '-X': { yaw: -90, pitch: 0 },
        '+Y': { yaw: 0, pitch: 82 },
        '-Y': { yaw: 0, pitch: -82 },
        '+Z': { yaw: 0, pitch: 0 },
        '-Z': { yaw: 180, pitch: 0 },
      };
      const target = map[pole.dataset.axis];
      if (target) animateOrbitTo(target);
    });

    // Live X-Ray Split Curtain Drag
    const divider = $('xray-divider');
    let xraySliding = false;
    const setXrayFromX = (clientX) => {
      const overlay = $('xray-overlay');
      if (!overlay) return;
      const rect = overlay.getBoundingClientRect();
      if (rect.width <= 0) return;
      appState.xray.splitPct = Math.max(5, Math.min(95, ((clientX - rect.left) / rect.width) * 100));
      updateXrayUi();
      scheduleRender(true, true);
    };
    divider?.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      xraySliding = true;
      divider.setPointerCapture(e.pointerId);
      setXrayFromX(e.clientX);
    });
    divider?.addEventListener('pointermove', (e) => {
      if (xraySliding) setXrayFromX(e.clientX);
    });
    const endXraySlide = (e) => {
      if (!xraySliding) return;
      xraySliding = false;
      try { divider.releasePointerCapture(e.pointerId); } catch {}
      renderFrame(false);
    };
    divider?.addEventListener('pointerup', endXraySlide);
    divider?.addEventListener('pointercancel', endXraySlide);

    // Drag-and-Drop Files into Stage
    const stage = $('viewport-stage');
    const dropOverlay = $('drop-overlay');
    let dragDepth = 0;
    stage?.addEventListener('dragenter', (e) => {
      e.preventDefault();
      dragDepth += 1;
      dropOverlay?.classList.remove('hidden');
    });
    stage?.addEventListener('dragover', (e) => {
      e.preventDefault();
    });
    stage?.addEventListener('dragleave', (e) => {
      e.preventDefault();
      dragDepth = Math.max(0, dragDepth - 1);
      if (dragDepth === 0) dropOverlay?.classList.add('hidden');
    });
    stage?.addEventListener('drop', (e) => {
      e.preventDefault();
      dragDepth = 0;
      dropOverlay?.classList.add('hidden');
      if (e.dataTransfer?.files?.length) {
        handleCustomUpload(e.dataTransfer.files);
      }
    });
  }

  function setupSidebarResizer() {
    const ws = $('tab-live');
    const resizer = $('sidebar-resizer');
    const toggleBtn = $('btn-sidebar-toggle');
    const toggleTxt = $('sidebar-toggle-txt');

    const toggleCollapse = (forceVal = null) => {
      appState.sidebarCollapsed = forceVal !== null ? forceVal : !appState.sidebarCollapsed;
      ws?.classList.toggle('sidebar-collapsed', appState.sidebarCollapsed);
      toggleBtn?.setAttribute('aria-expanded', appState.sidebarCollapsed ? 'false' : 'true');
      if (toggleTxt) toggleTxt.textContent = appState.sidebarCollapsed ? '展开面板' : '收起面板';
      requestAnimationFrame(() => {
        if (appState.api && appState.activeTab === 'live') renderFrame(false);
      });
    };

    toggleBtn?.addEventListener('click', () => toggleCollapse());
    appState.toggleSidebarCollapse = toggleCollapse;

    let resizing = false;
    resizer?.addEventListener('pointerdown', (e) => {
      resizing = true;
      resizer.classList.add('resizing');
      resizer.setPointerCapture(e.pointerId);
    });
    resizer?.addEventListener('pointermove', (e) => {
      if (!resizing || !ws) return;
      const w = Math.max(280, Math.min(500, window.innerWidth - e.clientX));
      ws.style.setProperty('--sidebar-w', `${Math.round(w)}px`);
      scheduleRender(true, true);
    });
    const endResize = (e) => {
      if (!resizing) return;
      resizing = false;
      resizer.classList.remove('resizing');
      try { resizer.releasePointerCapture(e.pointerId); } catch {}
      renderFrame(false);
    };
    resizer?.addEventListener('pointerup', endResize);
    resizer?.addEventListener('pointercancel', endResize);
  }

  function turntableLoop(ts) {
    if (!appState.turntable) return;
    if (appState.lastFrameTs > 0) {
      const dt = Math.min(0.06, (ts - appState.lastFrameTs) * 0.001);
      appState.orbit.yaw += dt * 36.0;
      renderFrame(true);
    }
    appState.lastFrameTs = ts;
    requestAnimationFrame(turntableLoop);
  }

  function toggleTurntable(forceState = null) {
    appState.turntable = (forceState !== null) ? forceState : !appState.turntable;
    syncUiFromState();
    if (appState.turntable) {
      appState.lastFrameTs = performance.now();
      requestAnimationFrame(turntableLoop);
    } else {
      appState.lastFrameTs = 0;
      renderFrame(false);
    }
  }

  function setupTopbarControls() {
    $('btn-theme')?.addEventListener('click', () => {
      applyTheme(appState.theme === 'dark' ? 'light' : 'dark');
    });

    const statsBtn = $('btn-stats-more');
    const statsDetail = $('stats-detail');
    statsBtn?.addEventListener('click', () => {
      const open = statsDetail.classList.contains('hidden');
      statsDetail.classList.toggle('hidden', !open);
      statsBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
      statsBtn.textContent = open ? '收起' : '详情';
    });
  }

  function setupLiveControls() {
    document.querySelectorAll('.demo-chip').forEach((chip) => {
      chip.addEventListener('click', () => applyQuickDemo(chip.dataset.demo));
    });

    $('model-select').addEventListener('change', (e) => selectCatalogModel(e.target.value));
    $('obj-upload').addEventListener('change', (e) => handleCustomUpload(e.target.files));
    $('btn-goto-analytics')?.addEventListener('click', () => switchTab('analytics'));

    document.querySelectorAll('.mode-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        appState.mode = Number(btn.dataset.mode);
        syncUiFromState();
        renderFrame(false);
      });
    });

    document.querySelectorAll('.xpp-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        appState.xray.rightPass = btn.dataset.xrayPass;
        syncUiFromState();
        renderFrame(false);
      });
    });

    document.querySelectorAll('#cam-presets .mini-pill').forEach((btn) => {
      btn.addEventListener('click', () => {
        const preset = CAMERA_PRESETS[btn.dataset.cam];
        if (preset) animateOrbitTo(preset);
      });
    });

    document.querySelectorAll('#drag-quality-seg .seg-opt').forEach((btn) => {
      btn.addEventListener('click', () => {
        appState.dragQuality = btn.dataset.dq;
        syncUiFromState();
        renderFrame(false);
      });
    });

    $('flag-grid')?.addEventListener('change', (e) => {
      appState.showGrid = e.target.checked;
      syncUiFromState();
    });

    const bindFlag = (id, key) => {
      $(id)?.addEventListener('change', (e) => {
        appState.flags[key] = e.target.checked;
        syncDemoHighlight(null);
        syncUiFromState();
        renderFrame(false);
      });
    };
    bindFlag('flag-persp', 'persp');
    bindFlag('flag-zbuf', 'zbuf');
    bindFlag('flag-normal', 'normal');
    bindFlag('flag-cull', 'cull');
    bindFlag('flag-flipv', 'flipV');
    bindFlag('flag-bilinear', 'bilinear');
    bindFlag('flag-ssaa', 'ssaa');

    $('btn-ssaa-quick').addEventListener('click', () => {
      appState.flags.ssaa = !appState.flags.ssaa;
      syncUiFromState();
      renderFrame(false);
    });

    $('btn-light-mode').addEventListener('click', () => {
      appState.lightDragMode = !appState.lightDragMode;
      syncUiFromState();
      if (appState.lightDragMode) {
        showTransientLightHud(`舞台打光已开启 · 在画布拖拽直接控制光源方向`, false);
      } else {
        $('light-hud')?.classList.add('hidden');
      }
    });

    $('btn-xray').addEventListener('click', () => {
      appState.xray.enabled = !appState.xray.enabled;
      syncUiFromState();
      renderFrame(false);
    });

    const bindSlider = (id, assignFn) => {
      $(id).addEventListener('input', (e) => {
        assignFn(Number(e.target.value));
        syncUiFromState();
        scheduleRender(true, true);
      });
    };
    bindSlider('sl-az', (v) => { appState.light.az = v; });
    bindSlider('sl-el', (v) => { appState.light.el = v; });
    bindSlider('sl-amb', (v) => { appState.light.amb = v; });
    bindSlider('sl-spec', (v) => { appState.light.spec = v; });
    bindSlider('sl-fill', (v) => { appState.light.fill = v; });
    bindSlider('sl-fov', (v) => { appState.fov = v; });

    $('btn-turntable').addEventListener('click', () => toggleTurntable());
    $('btn-reset').addEventListener('click', () => {
      appState.light = { az: 37, el: 35, amb: 0.24, spec: 0.50, fill: 0.28 };
      appState.lightDragMode = false;
      $('light-hud')?.classList.add('hidden');
      if (!appState.isCustomUpload) {
        selectCatalogModel(appState.activeModelKey);
      } else {
        appState.fov = 45;
        syncUiFromState();
        renderFrame(false);
      }
    });
    $('btn-snapshot').addEventListener('click', () => {
      const a = document.createElement('a');
      a.download = `tinyrenderer_cpu_${appState.activeModelKey}.png`;
      a.href = $('viewport').toDataURL('image/png');
      a.click();
    });

    window.addEventListener('keydown', (e) => {
      if (e.metaKey || e.ctrlKey) return;
      if (['INPUT', 'SELECT', 'TEXTAREA'].includes(document.activeElement?.tagName)) return;
      if (!$('tour-layer')?.classList.contains('hidden')) return;
      if (appState.activeTab !== 'live') return;

      const k = e.key.toLowerCase();
      if (k >= '1' && k <= '7') {
        appState.mode = Number(k) - 1;
        syncUiFromState();
        renderFrame(false);
      } else if (k === 'p') { appState.flags.persp = !appState.flags.persp; syncDemoHighlight(null); syncUiFromState(); renderFrame(false); }
      else if (k === 'z') { appState.flags.zbuf = !appState.flags.zbuf; syncDemoHighlight(null); syncUiFromState(); renderFrame(false); }
      else if (k === 'n') { appState.flags.normal = !appState.flags.normal; syncDemoHighlight(null); syncUiFromState(); renderFrame(false); }
      else if (k === 'c') { appState.flags.cull = !appState.flags.cull; syncDemoHighlight(null); syncUiFromState(); renderFrame(false); }
      else if (k === 'v') { appState.flags.flipV = !appState.flags.flipV; syncDemoHighlight(null); syncUiFromState(); renderFrame(false); }
      else if (k === 'f') { appState.flags.bilinear = !appState.flags.bilinear; syncDemoHighlight(null); syncUiFromState(); renderFrame(false); }
      else if (k === 's') { appState.flags.ssaa = !appState.flags.ssaa; syncUiFromState(); renderFrame(false); }
      else if (k === 'g') { appState.showGrid = !appState.showGrid; syncUiFromState(); }
      else if (k === 'x') { $('btn-xray')?.click(); }
      else if (k === 'l') { $('btn-light-mode')?.click(); }
      else if (k === '[') { appState.toggleSidebarCollapse?.(); }
      else if (k === 'r') { $('btn-reset').click(); }
      else if (e.code === 'Space') { e.preventDefault(); toggleTurntable(); }
    });
  }

  function setupResizeObserver() {
    const stage = $('viewport-stage');
    if (!stage || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => {
      if (appState.activeTab !== 'live' || !appState.api) return;
      if (appState.resizeTimer) clearTimeout(appState.resizeTimer);
      appState.resizeTimer = setTimeout(() => {
        appState.resizeTimer = null;
        renderFrame(false);
      }, 90);
    });
    ro.observe(stage);
  }

  // ==================== TAB 2: SPLIT-CURTAIN LAB ====================
  function renderCompareTable(leftKey, rightKey, thLeftText, thRightText, customRows = null) {
    $('th-left').textContent = thLeftText || '左图 (A)';
    $('th-right').textContent = thRightText || '右图 (B)';
    const tbody = $('lab-compare-tbody');

    if (customRows) {
      tbody.innerHTML = customRows.map((r) => `
        <tr>
          <td>${r.k}</td>
          <td class="${r.clsA || ''}">${r.a}</td>
          <td class="${r.clsB || ''}">${r.b}</td>
        </tr>
      `).join('');
      return;
    }

    const rowL = leftKey && appState.metricsByKey[leftKey];
    const rowR = rightKey && appState.metricsByKey[rightKey];
    if (!rowL || !rowR) {
      tbody.innerHTML = `<tr><td>评测指标</td><td colspan="2">未找到对比数据</td></tr>`;
      return;
    }

    const fmtUv = (v) => (v === 'NA' ? '无贴图' : `${Number(v).toFixed(2)}%`);
    const fmtNum = (n) => Number(n).toLocaleString();

    const comparePair = (valA, valB, preferLower, naMode = false) => {
      if (naMode) return ['', ''];
      const a = Number(valA);
      const b = Number(valB);
      if (!Number.isFinite(a) || !Number.isFinite(b) || Math.abs(a - b) < 1e-9) return ['', ''];
      if (preferLower) return a < b ? ['val-good', ''] : ['', 'val-good'];
      return a > b ? ['val-good', ''] : ['', 'val-good'];
    };

    const [angClsA, angClsB] = comparePair(rowL.min_angle_mean_deg, rowR.min_angle_mean_deg, false);
    const [arClsA, arClsB] = comparePair(rowL.aspect_ratio_mean, rowR.aspect_ratio_mean, true);
    const [hClsA, hClsB] = comparePair(rowL.hausdorff_rms_units, rowR.hausdorff_rms_units, true);
    const uvNA = rowL.uv_corrupt_pct === 'NA' || rowR.uv_corrupt_pct === 'NA';
    let [uvClsA, uvClsB] = comparePair(rowL.uv_corrupt_pct, rowR.uv_corrupt_pct, true, uvNA);
    if (!uvNA && Number(rowL.uv_corrupt_pct) > 15) uvClsA = 'val-bad';
    if (!uvNA && Number(rowR.uv_corrupt_pct) > 15) uvClsB = 'val-bad';
    const [tClsA, tClsB] = comparePair(rowL.render_time_1024_1x_ms, rowR.render_time_1024_1x_ms, true);

    tbody.innerHTML = `
      <tr>
        <td>三角面数</td>
        <td class="val-strong">${fmtNum(rowL.triangles_count)}</td>
        <td class="val-strong">${fmtNum(rowR.triangles_count)}</td>
      </tr>
      <tr>
        <td>最小内角均值 ↑</td>
        <td class="${angClsA}">${Number(rowL.min_angle_mean_deg).toFixed(2)}°</td>
        <td class="${angClsB}">${Number(rowR.min_angle_mean_deg).toFixed(2)}°</td>
      </tr>
      <tr>
        <td>平均长宽比 ↓</td>
        <td class="${arClsA}">${Number(rowL.aspect_ratio_mean).toFixed(2)}</td>
        <td class="${arClsB}">${Number(rowR.aspect_ratio_mean).toFixed(2)}</td>
      </tr>
      <tr>
        <td>几何误差 RMS ↓</td>
        <td class="${hClsA}">${rowL.hausdorff_rms_units}</td>
        <td class="${hClsB}">${rowR.hausdorff_rms_units}</td>
      </tr>
      <tr>
        <td>贴图漂移 &gt;10px ↓</td>
        <td class="${uvClsA}">${fmtUv(rowL.uv_corrupt_pct)}</td>
        <td class="${uvClsB}">${fmtUv(rowR.uv_corrupt_pct)}</td>
      </tr>
      <tr>
        <td>1024px 渲染耗时 ↓</td>
        <td class="${tClsA}">${rowL.render_time_1024_1x_ms} ms</td>
        <td class="${tClsB}">${rowR.render_time_1024_1x_ms} ms</td>
      </tr>
    `;
  }

  function updateCurtainSplit(pct) {
    const clamped = Math.max(2, Math.min(98, pct));
    const rounded = Math.round(clamped);
    $('curtain-stage').style.setProperty('--split', `${clamped}%`);
    $('curtain-range').value = String(rounded);
    updateRangeProgress($('curtain-range'));
    $('curtain-pct').textContent = `${rounded}%`;
    if ($('curtain-pct-side')) $('curtain-pct-side').textContent = `${rounded}%`;
  }

  function applyLabPreset(presetId) {
    const preset = LAB_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    document.querySelectorAll('.preset-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.preset === presetId);
    });
    $('curtain-img-left').src = preset.leftSrc;
    $('curtain-img-right').src = preset.rightSrc;
    $('curtain-label-left').textContent = preset.leftLabel;
    $('curtain-label-right').textContent = preset.rightLabel;
    $('lab-note').textContent = preset.note;

    renderCompareTable(
      preset.leftKey || null,
      preset.rightKey || null,
      preset.thLeft,
      preset.thRight,
      preset.ablationRows || null
    );

    if (preset.pairLeft) $('lab-left-select').value = preset.pairLeft;
    if (preset.pairRight) $('lab-right-select').value = preset.pairRight;
    if (preset.view) $('lab-view-select').value = preset.view;
  }

  function applyCustomLabPair() {
    document.querySelectorAll('.preset-btn').forEach((b) => b.classList.remove('active'));
    const lKey = $('lab-left-select').value;
    const rKey = $('lab-right-select').value;
    let view = $('lab-view-select').value;
    const lMeta = LAB_VARIANTS.find((v) => v.key === lKey);
    const rMeta = LAB_VARIANTS.find((v) => v.key === rKey);
    if (!lMeta || !rMeta) return;

    if ((lMeta.family === 'apollo' || rMeta.family === 'apollo') &&
        (view === 'normal' || view === 'uv_checker')) {
      view = 'wireframe_overlay';
      $('lab-view-select').value = view;
    }

    const viewZh = VIEW_LABELS_ZH[view] || view;
    $('curtain-img-left').src = `../../experiments/renders/${lMeta.dir}/${view}.png`;
    $('curtain-img-right').src = `../../experiments/renders/${rMeta.dir}/${view}.png`;
    $('curtain-label-left').textContent = `${lMeta.short}（${viewZh}）`;
    $('curtain-label-right').textContent = `${rMeta.short}（${viewZh}）`;
    renderCompareTable(lKey, rKey, lMeta.short, rMeta.short, null);
    $('lab-note').textContent = `自定义横向对比（${viewZh}通道）：左侧「${lMeta.label}」对比右侧「${rMeta.label}」，左右拖动中线即可逐像素察看局部几何与纹理差异。`;
  }

  function setupLab() {
    const presetsEl = $('lab-presets');
    LAB_PRESETS.forEach((p) => {
      const btn = document.createElement('button');
      btn.className = 'preset-btn';
      btn.type = 'button';
      btn.dataset.preset = p.id;
      btn.textContent = p.title;
      btn.addEventListener('click', () => applyLabPreset(p.id));
      presetsEl.appendChild(btn);
    });

    const leftSel = $('lab-left-select');
    const rightSel = $('lab-right-select');
    LAB_VARIANTS.forEach((v) => {
      leftSel.add(new Option(v.label, v.key));
      rightSel.add(new Option(v.label, v.key));
    });
    leftSel.addEventListener('change', applyCustomLabPair);
    rightSel.addEventListener('change', applyCustomLabPair);
    $('lab-view-select').addEventListener('change', applyCustomLabPair);
    $('curtain-range').addEventListener('input', (e) => updateCurtainSplit(Number(e.target.value)));

    const stage = $('curtain-stage');
    let sliding = false;
    const setFromPointer = (clientX) => {
      const rect = stage.getBoundingClientRect();
      if (rect.width <= 0) return;
      updateCurtainSplit(((clientX - rect.left) / rect.width) * 100);
    };
    stage.addEventListener('pointerdown', (e) => {
      sliding = true;
      stage.setPointerCapture(e.pointerId);
      setFromPointer(e.clientX);
    });
    stage.addEventListener('pointermove', (e) => {
      if (sliding) setFromPointer(e.clientX);
    });
    const endSlide = (e) => {
      sliding = false;
      try { stage.releasePointerCapture(e.pointerId); } catch {}
    };
    stage.addEventListener('pointerup', endSlide);
    stage.addEventListener('pointercancel', endSlide);

    applyLabPreset('coarse_vs_qem');
    updateCurtainSplit(50);
  }

  // ==================== TAB 3: ANALYTICS DASHBOARD & TABS ====================
  function renderAnalyticsTab() {
    window.TinyCharts?.renderDashboard(
      appState.metricsByKey,
      appState.analyticsFilter,
      appState.activeModelKey,
      (modelKey) => {
        switchTab('live');
        selectCatalogModel(modelKey);
      }
    );
  }

  function setupAnalyticsControls() {
    document.querySelectorAll('#analytics-filter .filter-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        appState.analyticsFilter = btn.dataset.filter;
        document.querySelectorAll('#analytics-filter .filter-btn').forEach((b) => {
          b.classList.toggle('active', b === btn);
        });
        renderAnalyticsTab();
      });
    });
  }

  function switchTab(target) {
    appState.activeTab = target;
    document.querySelectorAll('.tab-btn').forEach((b) => {
      const on = b.dataset.tab === target;
      b.classList.toggle('active', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    $('tab-live')?.classList.toggle('active', target === 'live');
    $('tab-lab')?.classList.toggle('active', target === 'lab');
    $('tab-analytics')?.classList.toggle('active', target === 'analytics');

    if (target !== 'live' && appState.turntable) toggleTurntable(false);
    if (target === 'live' && appState.api) {
      requestAnimationFrame(() => renderFrame(false));
    } else if (target === 'analytics') {
      renderAnalyticsTab();
    }
  }

  function setupTabs() {
    document.querySelectorAll('.tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });
  }

  // ==================== COMMAND PALETTE ACTIONS ====================
  function getCommandPaletteActions() {
    const actions = [];

    Object.entries(MODEL_CATALOG).forEach(([key, entry]) => {
      if (key === 'apollo_remesh_1.5pct') return;
      actions.push({
        title: `模型：${entry.label}`,
        category: '切换三维模型',
        keywords: `${key} ${entry.label}`,
        run: () => { switchTab('live'); selectCatalogModel(key); },
      });
    });

    Object.entries(MODE_NAMES_ZH).forEach(([m, name]) => {
      actions.push({
        title: `显示模式：${name} (${Number(m) + 1})`,
        category: '渲染调试模式',
        keywords: `${name} mode`,
        run: () => {
          switchTab('live');
          appState.mode = Number(m);
          syncUiFromState();
          renderFrame(false);
        },
      });
    });

    Object.entries(CAMERA_PRESETS).forEach(([id, preset]) => {
      actions.push({
        title: `镜头机位：${preset.label}`,
        category: '舞台视角',
        keywords: `${preset.label} camera view`,
        run: () => { switchTab('live'); animateOrbitTo(preset); },
      });
    });

    LAB_PRESETS.forEach((p) => {
      actions.push({
        title: `对比实验：${p.title}`,
        category: '算法对比实验',
        keywords: p.title,
        run: () => { switchTab('lab'); applyLabPreset(p.id); },
      });
    });

    actions.push(
      {
        title: '切换 X-Ray 实时分屏剖切 (X)',
        category: '舞台工具',
        keywords: 'xray split 剖切 对比',
        run: () => { switchTab('live'); $('btn-xray')?.click(); },
      },
      {
        title: '切换舞台直接打光模式 (L)',
        category: '舞台工具',
        keywords: 'light 打光 光源',
        run: () => { switchTab('live'); $('btn-light-mode')?.click(); },
      },
      {
        title: `切换深色 / 浅色模式（当前：${appState.theme === 'dark' ? '深色' : '浅色'}）`,
        category: '界面外观',
        keywords: 'theme dark light 深色 浅色',
        run: () => applyTheme(appState.theme === 'dark' ? 'light' : 'dark'),
      },
      {
        title: '切换拖拽画质：流畅优先 / 始终高清',
        category: '舞台与画质',
        keywords: 'quality crisp smooth 画质 分辨率',
        run: () => {
          switchTab('live');
          appState.dragQuality = appState.dragQuality === 'smooth' ? 'crisp' : 'smooth';
          syncUiFromState();
          renderFrame(false);
        },
      },
      {
        title: '开启 / 关闭 2×2 超采样抗锯齿 (S)',
        category: '渲染画质',
        keywords: 'ssaa antialias 抗锯齿',
        run: () => { switchTab('live'); $('btn-ssaa-quick')?.click(); },
      },
      {
        title: '开启 / 关闭三分构图辅助线 (G)',
        category: '舞台辅助',
        keywords: 'grid thirds 构图线',
        run: () => { switchTab('live'); appState.showGrid = !appState.showGrid; syncUiFromState(); },
      },
      {
        title: '收起 / 展开右侧工作台 ([)',
        category: '工作区布局',
        keywords: 'sidebar collapse theater 剧场 全屏',
        run: () => { switchTab('live'); appState.toggleSidebarCollapse?.(); },
      },
      {
        title: '打开数据与性能可视化看板',
        category: '工作区切换',
        keywords: 'analytics charts 看板 图表 数据',
        run: () => switchTab('analytics'),
      },
      {
        title: '打开聚光灯交互式操作指南',
        category: '帮助引导',
        keywords: 'tour help 引导 指南 快捷键',
        run: () => window.TinyTour?.start(0),
      }
    );

    return actions;
  }

  async function init() {
    applyTheme((() => { try { return localStorage.getItem('tr_theme') || 'dark'; } catch { return 'dark'; } })());
    setupTabs();
    setupTopbarControls();
    setupSidebarResizer();
    setupPointerInteraction();
    setupLiveControls();
    setupResizeObserver();
    setupAnalyticsControls();

    try {
      const csvResp = await fetch('../../experiments/metrics.csv');
      if (csvResp.ok) {
        appState.metricsByKey = parseCsv(await csvResp.text());
      }
    } catch (e) {
      console.warn('未能读取 Phase 2 metrics.csv：', e);
    }

    setupLab();
    renderAnalyticsTab();

    window.TinyTour?.init({
      ensureStageReady: () => {
        switchTab('live');
        if (appState.sidebarCollapsed) appState.toggleSidebarCollapse?.(false);
      },
    });
    window.TinyPalette?.init(getCommandPaletteActions);

    setLoading(true, '正在加载 C++17 WASM 纯 CPU 渲染模块...');
    try {
      const mod = await window.createTinyRendererModule({
        locateFile: (path) => `dist/${path}`,
      });
      appState.mod = mod;
      appState.api = {
        loadObj: mod.cwrap('tr_load_obj', 'number', ['string']),
        loadSynthetic: mod.cwrap('tr_load_synthetic', 'number', ['string']),
        getLastError: mod.cwrap('tr_get_last_error', 'string', []),
        setCameraOrbit: mod.cwrap('tr_set_camera_orbit', null, ['number', 'number', 'number', 'number', 'number', 'number', 'number', 'number', 'number']),
        setLight: mod.cwrap('tr_set_light', null, ['number', 'number', 'number', 'number', 'number']),
        setMode: mod.cwrap('tr_set_mode', null, ['number']),
        setFlags: mod.cwrap('tr_set_flags', null, ['number', 'number', 'number', 'number', 'number', 'number', 'number']),
        setBg: mod.cwrap('tr_set_bg', null, ['number', 'number', 'number']),
        render: mod.cwrap('tr_render', null, ['number', 'number']),
        getPixels: mod.cwrap('tr_get_pixels', 'number', []),
        getWidth: mod.cwrap('tr_get_width', 'number', []),
        getHeight: mod.cwrap('tr_get_height', 'number', []),
        getRenderTimeMs: mod.cwrap('tr_get_render_time_ms', 'number', []),
        getVertCount: mod.cwrap('tr_get_vert_count', 'number', []),
        getTriCount: mod.cwrap('tr_get_tri_count', 'number', []),
        getTrisClipped: mod.cwrap('tr_get_tris_clipped', 'number', []),
        getTrisCulled: mod.cwrap('tr_get_tris_culled', 'number', []),
        getTrisDrawn: mod.cwrap('tr_get_tris_drawn', 'number', []),
        getFragsShaded: mod.cwrap('tr_get_frags_shaded', 'number', []),
        getBboxCx: mod.cwrap('tr_get_bbox_cx', 'number', []),
        getBboxCy: mod.cwrap('tr_get_bbox_cy', 'number', []),
        getBboxCz: mod.cwrap('tr_get_bbox_cz', 'number', []),
        getBboxRadius: mod.cwrap('tr_get_bbox_radius', 'number', []),
      };

      syncCpuBackground();
      await selectCatalogModel('helmet_original');
    } catch (err) {
      console.error(err);
      setLoading(true, `WASM 初始化失败：${err.message}`);
    }
  }

  window.addEventListener('DOMContentLoaded', init);
})();
