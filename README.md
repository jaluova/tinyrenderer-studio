# TinyRenderer — 纯 CPU 三角网格软件光栅化与网格处理质量评估

> **纯 CPU 软件光栅化承诺**：核心几何变换、齐次裁剪、光栅化、深度缓冲、插值与着色完全由 `C++17` 在 CPU 上独立实现，**零调用任何 OpenGL / DirectX / Vulkan / WebGL 三角形绘制 API**。交互端仅负责 CPU RGBA 帧缓冲像素拷贝（SDL2 使用 `SDL_UpdateTexture`，WASM 网页端使用 HTML5 `<canvas>` 2D `putImageData`）。
>
> - **在线 Web Studio 2.0 体验**：[`https://cg.alpharho.top/`](https://cg.alpharho.top/)
> - **4 分钟 1080p 演示视频**：见 [GitHub Release (`v1.0.0`)](https://github.com/jaluova/tinyrenderer-studio/releases/tag/v1.0.0)（章节说明见 [demo/DEMO_SCRIPT.md](demo/DEMO_SCRIPT.md)）
> - **技术报告 PDF**：[report/TinyRenderer_Technical_Report.pdf](report/TinyRenderer_Technical_Report.pdf)
> - **附：几何建模与动画模拟专题（`hw4/`）**：含 8 道专题推导、LuaLaTeX / Word 自动化排版与 Blender 3D 渲染源码，详见 [hw4/README.md](hw4/README.md)

---

## 一、核心架构与第三方依赖声明

本项目采用 **“一核多端（One Core, Three Frontends）”** 架构：

1. **纯 C++17 核心渲染库（`src/core/`，零图形 API 依赖）**
   - `math.h`：行主序 `Mat3`/`Mat4`、`Vec2`/`Vec3`/`Vec4`、`lookAt`、OpenGL NDC `perspective`、法线矩阵 `normalMatrix`。
   - `mesh.h / mesh.cpp`：手写 Wavefront OBJ + MTL 解析器（支持 `v/vt/vn` 三元组去重、负索引、多边形扇形三角化、MTL 参数与 `-bm` 等开关、`map_Kd`/`norm`/`map_Ke`/`map_AO`/`map_Pr` 纹理通道、缺失法线自动按面积加权生成、Gram-Schmidt 切线与副切线手性 `bitangentSign` 计算）。
   - `image.h / image.cpp`：`Framebuffer`（RGBA8 + `[0, 1]` 浮点深度缓冲、`downsample2x2` 实现 2×2 SSAA、PNG 导出）与 `Texture`（Nearest / Bilinear 重复采样、`flipV` 对齐、切线空间法线解包）。
   - `renderer.h / renderer.cpp`：MVP 变换 → 齐次空间 Sutherland-Hodgman 裁剪（$w \ge 10^{-4}$、$z+w \ge 0$、$w-z \ge 0$）→ 透视除法与视口映射 → 有向面积背面剔除 → 屏幕包围盒重心坐标光栅化 → `1/w` 透视校正（与屏幕空间仿射对照开关）→ Z-Buffer 测试 → Blinn-Phong 光照 + TBN 切线空间法线贴图 → Liang-Barsky 深度消隐线框与 7 种调试视图（`shaded` / `wireframe` / `wireframe_overlay` / `normal` / `uv` / `uv_checker` / `depth`）。
   - `synthetic.h / synthetic.cpp`：内置 `ramp`（斜坡透视校正测试）、`zbuffer`（交叉双板穿帮测试）、`clip`（穿越近平面通道测试）。
2. **三类前端**
   - **离线 CLI（`src/cli/main.cpp`）**：零外部库编译，负责批量对比出图、消融验证与精准毫秒计时。
   - **SDL2 原生窗口查看器（`src/viewer/main.cpp`）**：可选编译，仅使用 `SDL_UpdateTexture(SDL_PIXELFORMAT_RGBA32)` 显示 CPU 缓冲，支持拖拽降采样、静置自动恢复高分辨率及实时快捷键切换。
   - **Emscripten WASM Web Studio 2.0（`src/web/`）**：编译同一份 `src/core/*.cpp` 为 `dist/tinyrenderer_wasm.{js,wasm}`，前端纯离线使用 Canvas 2D `putImageData` 与原生 SVG 构建**三大独立工作区**（3D 渲染舞台、算法对比实验、数据与性能看板），零 WebGL 与零外部 CDN 依赖；支持在线直连体验（`https://cg.alpharho.top/`）或本地静态服务运行。
3. **第三方单头文件声明**
   - 仅使用 Sean Barrett 开源单头文件 `src/third_party/stb_image.h` 与 `src/third_party/stb_image_write.h` 负责图像文件解码与 PNG 写入（Public Domain / MIT，许可原文见 [src/third_party/STB_LICENSE.txt](src/third_party/STB_LICENSE.txt)）。

---

## 二、目录结构

```text
.
├── README.md                              # 项目总览、构建、运行、热键与一键复现说明
├── report/
│   ├── TinyRenderer_Technical_Report.pdf  # A4 双栏排版技术报告 PDF
│   ├── workflow_overview.pdf              # 纯 XeLaTeX/TikZ 端到端系统工作流矢量图（报告图 1）
│   ├── report.tex                         # XeLaTeX 源码
│   └── build_report.sh                    # 一键编译技术报告 PDF 脚本
├── src/
│   ├── CMakeLists.txt                     # 构建配置（CLI 默认零依赖，可选 BUILD_SDL2_VIEWER）
│   ├── third_party/                       # stb_image.h, stb_image_write.h, STB_LICENSE.txt
│   ├── core/                              # 纯 C++17 CPU 软件光栅化核心
│   ├── cli/                               # 离线命令行渲染与基准计时工具
│   ├── viewer/                            # 可选 SDL2 原生纯 CPU 实时交互窗口
│   └── web/                               # Emscripten WASM 桥接、构建脚本及纯离线 Studio 2.0 控制台
├── assets/
│   ├── README.md                          # 模型作者、下载链接、访问日期、许可协议与 SHA-256 清单
│   ├── original/                          # 原始 GLB 资产及 manifest.json
│   └── processed/                         # 归一化 OBJ/MTL/PNG 基线与 Phase 2 实验衍生变体
├── experiments/
│   ├── parameters.md                      # 固定相机/光照与 PyMeshLab 网格处理参数说明
│   ├── metrics.csv                        # 10 组完整定量指标（首行含单位）
│   ├── run_mesh_experiments.py            # 网格处理、Hausdorff/UV 漂移测量与 CLI 批量渲染脚本
│   ├── plot_charts.py                     # 绘制质量分布图与规则度-误差对比图
│   ├── build_screenshots.py               # 生成消融对照图与 screenshots/01~05
│   ├── chart_quality_distributions.png
│   ├── chart_regularity_vs_error.png
│   └── renders/                           # 固定机位 1024×1024 对比渲染原图
├── screenshots/                           # 01~08 完整展示截图（着色、调试、对比、边界、Web Studio 2.0）
├── demo/
│   └── DEMO_SCRIPT.md                     # 4 分钟演示视频 6 章节时间轴与制片说明（成片见 GitHub Release）
├── video_studio/                          # Remotion 演示视频工程源码与音视频/媒体生成脚本（不含渲染缓存与依赖）
├── scripts/
│   ├── fetch_assets.py                    # 资产拉取、SHA-256 校验与标准化转换
│   ├── render_candidates.py               # 候选模型试跑筛选
│   ├── generate_demo_video.py             # 演示视频合成脚本
│   └── package.sh                         # 干净目录归档打包脚本
└── hw4/                                   # 几何建模与动画模拟专题（PDF/DOCX 成稿 + LuaLaTeX/Blender/Python 源码）
```

---

## 三、实测环境与依赖版本

- **硬件与操作系统**：Apple Silicon (`arm64`), macOS
- **C++ 工具链**：AppleClang `15.0.0`（支持 C++17），`CMake >= 3.16`
- **交互端可选依赖**：
  - `SDL2`（`sdl2-compat 2.32.72`，仅在 `-DBUILD_SDL2_VIEWER=ON` 时需要）
  - `Emscripten 7.0.1`（仓库已随 `src/web/dist/tinyrenderer_wasm.{js,wasm}` 预编译好静态产物，**直接体验 Web 端无需安装 Emscripten**）
- **Python 实验环境**：Python `3.10+`，核心依赖为 `pymeshlab`、`trimesh`、`dracopy`、`numpy`、`scipy`、`matplotlib`、`Pillow`。

---

## 四、快速构建与运行指南

### 1. 零依赖核心库与离线 CLI（推荐起步）

```bash
cmake -S src -B build -DCMAKE_BUILD_TYPE=Release -DBUILD_SDL2_VIEWER=OFF
cmake --build build -j
```

**常用示例命令与预期输出**：

```bash
# 1) 渲染主力模型 Damaged Helmet 高清 2x SSAA 最终着色图（生成 out_final.png，约 350–400 ms）
./build/tinyrenderer_cli \
  --model assets/processed/damaged_helmet/model.obj \
  --orbit 24,10,2.75 --width 1024 --height 1024 --ssaa 2 \
  --mode shaded --out out_final.png

# 2) 调试视图：线框叠加 / 切线扰动世界法线 / UV 棋盘格 / 线性深度
./build/tinyrenderer_cli --model assets/processed/damaged_helmet/model.obj \
  --orbit 24,10,2.75 --width 800 --height 800 --mode wireframe_overlay --out out_wire.png
./build/tinyrenderer_cli --model assets/processed/damaged_helmet/model.obj \
  --orbit 24,10,2.75 --width 800 --height 800 --mode normal --out out_normal.png
./build/tinyrenderer_cli --model assets/processed/damaged_helmet/model.obj \
  --orbit 24,10,2.75 --width 800 --height 800 --mode uv_checker --out out_checker.png
./build/tinyrenderer_cli --model assets/processed/damaged_helmet/model.obj \
  --orbit 24,10,2.75 --width 800 --height 800 --mode depth --out out_depth.png

# 3) 内置合成场景：验证 1/w 透视校正、Z-Buffer 与近平面裁剪（10 面 -> 14 面）
./build/tinyrenderer_cli --scene ramp --orbit 0,24,3.4 --mode uv_checker --out out_ramp_on.png
./build/tinyrenderer_cli --scene ramp --orbit 0,24,3.4 --mode uv_checker --no-perspective-correct --out out_ramp_off.png
./build/tinyrenderer_cli --scene zbuffer --orbit 28,18,3.3 --no-cull --out out_zbuf_on.png
./build/tinyrenderer_cli --scene clip --eye 0,0,0.45 --target 0,0,-3.0 --near 0.35 --no-cull --mode wireframe_overlay --out out_clip.png
```

命令行每次运行结束都会打印单行摘要，示例格式：
`[TinyRenderer CLI] source=... | res=1024x1024 (SSAA 1x) | mode=shaded | verts=14556 | tris_in=15452 | tris_clipped=15452 | tris_culled=7877 | tris_drawn=7575 | frags_shaded=634643 | time_ms=90.95`

---

### 2. SDL2 原生纯 CPU 实时交互窗口（可选）

```bash
cmake -S src -B build -DCMAKE_BUILD_TYPE=Release -DBUILD_SDL2_VIEWER=ON
cmake --build build -j
./build/tinyrenderer_viewer
# 或指定特定模型 / 测试场景：
./build/tinyrenderer_viewer --model assets/processed/apollo_lm/model.obj
./build/tinyrenderer_viewer --scene clip
```

| 操作 / 热键 | 功能说明 |
|---|---|
| `鼠标左键拖拽` / `右键或 Shift+拖拽` / `滚轮` | 轨道旋转（拖拽自动降采样 ≤440px，松手 180ms 恢复全分辨率）/ 平移目标点 / 缩放距离 |
| `1` ~ `7` | 切换视图：`1 Shaded`、`2 Wireframe`、`3 Wire+Shaded`、`4 Normal`、`5 UV`、`6 UV Checker`、`7 Depth` |
| `M` / `]`，以及 `Shift+M` / `[` | 切换内置 11 组目录模型、重网格/QEM 变体与合成验证场景 |
| `P` / `Z` / `N` / `C` | 一键开关：`1/w 透视校正` / `Z-Buffer` / `TBN 法线贴图` / `背面剔除` |
| `F` / `V` / `S` | 一键切换：`Bilinear vs Nearest` / `UV Flip-V (1-v)` / `2×2 SSAA 静置超采样` |
| `L` / `Space` / `R` | 循环切换 3 组光照预设 / 开关转台自转 / 重置机位与管线开关 |
| `O` 或 `F12` / `Q` 或 `Esc` | 保存当前 CPU 帧缓冲为 PNG / 退出 |

---

### 3. WASM + HTML5 Canvas 2D Web Studio 2.0（在线演示 + 本地开箱即用）

- **在线演示站点**：**[`https://cg.alpharho.top/`](https://cg.alpharho.top/)**（全静态部署于 HTTPS，打开即用，所有三角面裁剪、光栅化与着色均在访问者浏览器 CPU 内本地执行）。
- **本地离线运行**：已在 [src/web/dist/](src/web/dist/) 内附预编译静态产物，无需安装任何编译器即可从项目根目录启动：

```bash
python3 -m http.server 8000
```

随后浏览器访问 `http://localhost:8000/src/web/`，可切换三大独立工作区：
- **3D 渲染舞台（Live CPU Rasterizer）**：100% 纯 CPU WASM + Canvas 2D `putImageData` 实时软件光栅化、13 组内置模型与变体按需加载、实时双通道 X-Ray 剖切对比（`X`）、交互式三维坐标球（Axis Gizmo，点击轴端平滑切视角）、舞台拖拽打光（`L` / `Alt+拖拽`）、拖拽流畅/静置高清自适应切换、可拖拽调宽与一键收起工作台（`[`）、深色/浅色双色皮肤、三分构图辅助线（`G`）、全局命令面板（`⌘K`）、6 步聚光灯操作引导、本地 `.obj/.mtl/纹理` 拖拽上传与 PNG 导出；
- **算法对比实验（Split-Curtain Lab）**：8 组核心对照预设与自由左右分屏卷帘，同框查看网格统计与几何误差指标；
- **数据与性能看板（Architectural Data Studio）**：直连 [experiments/metrics.csv](experiments/metrics.csv) 的纯离线 SVG 可视化看板，包含 4 联核心指标栏、Pareto 规则度-误差演化轨迹散点图、实时变体聚焦卡与五维雷达指纹图、UV 偏移 / CPU 耗时精度条形图及可排序全量数据台账。
- **常用 Web Studio 热键**：`1–7` 切换显示模式 · `Space` 自动旋转 · `L` / `Alt+拖拽` 舞台打光 · `X` X-Ray 剖切 · `P/Z/N/C/F/V/S` 切换管线开关 · `G` 构图辅助线 · `[` 收起/展开工作台 · `R` 重置镜头 · `⌘K` 全局命令面板。

*(若需从 C++ 重新编译 WASM：`bash src/web/build_wasm.sh`)*

---

## 五、一键复现全部网格处理对比实验与截图

若在干净环境使用 Python 3.10 + `pymeshlab`、`trimesh`、`dracopy`、`numpy`、`scipy`、`matplotlib`、`Pillow`：

```bash
# 0. （可选）重新下载外部原始资产并做标准化导出
python3 scripts/fetch_assets.py

# 1. 执行全部 10 组模型变体生成、双向 Hausdorff / UV 漂移量化与固定视角出图，更新 experiments/metrics.csv
python3 experiments/run_mesh_experiments.py

# 2. 绘制质量分布图与“网格规则度 vs 几何/视觉误差”分析图（experiments/chart_*.png）
python3 experiments/plot_charts.py

# 3. 渲染全部数值边界对照图并拼装 screenshots/01~05
python3 experiments/build_screenshots.py
```

**预期主要生成文件**：
- 数据与参数：[experiments/metrics.csv](experiments/metrics.csv)、[experiments/parameters.md](experiments/parameters.md)
- 统计图表：[experiments/chart_quality_distributions.png](experiments/chart_quality_distributions.png)、[experiments/chart_regularity_vs_error.png](experiments/chart_regularity_vs_error.png)
- 核心交付截图：[screenshots/01_final_render.png](screenshots/01_final_render.png) ~ [screenshots/08_web_analytics_dashboard.png](screenshots/08_web_analytics_dashboard.png)
- 核心结论速览：在同等 `10,796` 面预算下，保纹理 QEM 减面（`helmet_qem_matched`）的双向 Hausdorff RMS 误差（`0.001188`）比各向同性重网格（`helmet_remesh_coarse_uvproj`，`0.005389`）低 **4.5 倍**、UV 偏移超 10 纹素的面片占比更低（`2.45%` vs `7.02%` / 原始重网格 `30.12%`），且 1024×1024 CPU 渲染速度更快（`88.81 ms` vs `92.30 ms`），实证“网格更规则不等于视觉与几何保真度更好”。

---

## 六、演示视频、在线展示、几何专题与资产许可

- **演示视频（Release 资产）**：[v1.0.0 Release — `tinyrenderer_demo.mp4`](https://github.com/jaluova/tinyrenderer-studio/releases/tag/v1.0.0)（时长 **4 分 00 秒**，1080p @ 30 fps，以单像素开场揭幕、九关渐进构建、Web Studio 2.0 实机、「`renderer.cpp` 齐次裁剪 / `1/w` 双曲校正 / TBN 高光瓣」源码原理动画、边界找茬对比、10,796 同面数网格对决及 NASA `Apollo LM` 跨资产验证收官），分段说明见 [demo/DEMO_SCRIPT.md](demo/DEMO_SCRIPT.md)，Remotion 工程源码见 `video_studio/`（不含大体积渲染缓存与 `node_modules`）。
- **Web Studio 2.0 在线交互渲染**：[`https://cg.alpharho.top/`](https://cg.alpharho.top/)
- **几何建模与动画模拟专题（`hw4/`）**：包含单位圆多表示、动画建模对比、三次 Bézier 求值、Loop 细分曲面（含 80 / 320 / 1280 面环形网格 OBJ 与 Blender 渲染图）、参数估计、显式/半隐式欧拉弹簧积分、带孔平面 Delaunay 剖分及 2R 逆运动学专题解答与自动化排版源码，详见 [hw4/README.md](hw4/README.md)。
- **外部资产许可清单**：全部模型来源、作者、原始 URL、访问日期、许可协议（CC-BY 4.0 / Public Domain）及 SHA-256 校验和详列于 [assets/README.md](assets/README.md)。
