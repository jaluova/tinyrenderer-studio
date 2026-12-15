# Phase 2 网格处理对照实验参数与定量分析说明

> 本文档对应脚本 [run_mesh_experiments.py](run_mesh_experiments.py)、[plot_charts.py](plot_charts.py) 与 [build_screenshots.py](build_screenshots.py)，所有实验结果均可由纯 CPU 命令行渲染器 `build/tinyrenderer_cli` 与 Python 实验环境一键完全复现。

---

## 一、实验环境与统一渲染基准

### 1.1 软硬件环境
- **CPU 与系统**：Apple M1（8 核，`arm64`），macOS 15.7.5
- **C++ 核心渲染器**：`TinyRenderer` 纯 C++17 核心库 + 离线 CLI（`build/tinyrenderer_cli`，AppleClang 15.0.0，`Release -O3` 优化，零警告编译，严禁任何 OpenGL / DirectX / Vulkan / WebGL 绘制）
- **网格处理与统计栈**：Python 3.10.20（`.venv`）、`pymeshlab==2025.7.post1`、`numpy==2.2.6`、`scipy==1.15.3`、`matplotlib==3.10.9`、`Pillow==12.3.0`

### 1.2 统一相机、光照与计时配置
同一模型家族内所有对照变体均严格锁定相同的归一化坐标系（质心居中、最大包围盒边长缩放到 `2.0`）、相机参数、光源方向、着色权重与背景色：

| 参数项 | `damaged_helmet`（主力模型） | `apollo_lm`（CAD 工业对照） | 说明 |
|---|---|---|---|
| `--orbit` | `24,10,2.75` | `32,18,2.95` | 轨道角 `yaw,pitch,dist`（目标点 `(0,0,0)`） |
| 投影矩阵 | `--fov 45 --near 0.1 --far 100` | `--fov 45 --near 0.1 --far 100` | OpenGL NDC 深度 `[-1,+1]` → `[0,1]` |
| 主光 / 补光 | `--light 0.6,0.7,0.8 --fill 0.28` | `--light 0.6,0.7,0.8 --fill 0.28` | Blinn-Phong 方向主光 + 半球补光 |
| 材质权重 | `--ambient 0.24 --specular 0.50` | `--ambient 0.24 --specular 0.50` | 对齐标准 PBR/MTL 基础通道 |
| 纹理采样 | `--filter bilinear`（默认 `--flip-v`） | `--filter bilinear`（默认 `--flip-v`） | 正确对齐 OBJ 自底向上 `V` 与 PNG 行坐标 |
| 背景颜色 | `--bg 24,28,36` | `--bg 24,28,36` | 深石板灰底 |
| 对比出图分辨率 | `1024×1024 --ssaa 2` | `800×800 --ssaa 2` | 2×2 超采样抗锯齿高清对比图 |
| 性能计时基准 | `1024×1024 --ssaa 1 --mode shaded` | `1024×1024 --ssaa 1 --mode shaded` | 连续运行 **3 次取中位数**（`render_time_1024_1x_ms`） |

### 1.3 一键复现命令

```bash
# 1. 生成全部变体、量化 metrics.csv（10 组）及固定视角 PNG
.venv/bin/python experiments/run_mesh_experiments.py

# 2. 绘制统计分布图与规律/误差对比图
.venv/bin/python experiments/plot_charts.py

# 3. 渲染边界条件对照图并拼装交付截图 screenshots/01~05
.venv/bin/python experiments/build_screenshots.py
```

---

## 二、网格处理方法与具体参数（PyMeshLab）

### 2.1 `damaged_helmet` 7 组对照方案
基线资产 `assets/processed/damaged_helmet/model.obj` 原始规模为 `14,556` 个 OBJ 顶点（因 UV 接缝和硬边拆分顶点所致，拓扑焊接后为 `8,661` 个唯一三维顶点）、`15,452` 个三角面、包含 254 个连通 UV 岛与 5 张 PBR 贴图（Albedo、Normal、Emissive、AO、MetallicRoughness）。

> **工程细节说明**：PyMeshLab 的 `save_current_mesh()` 默认导出 `.mtl` 时会丢弃 `norm`、`map_Ke`、`map_AO`、`map_Pr` 等通道；因此本实验编写了自定义导出器 `export_obj_with_wedges()`，输出唯一化 3D 顶点 `v`、平滑法线 `vn` 与去重楔形 UV `vt`，并直接引用只读基线材质 `mtllib ../../damaged_helmet/model.mtl`，确保全部 5 通道贴图和切线空间法线贴图零损失加载。

| 变体名 (`model_variant`) | 处理方法与核心参数 | UV 处理策略 | 设计目的 |
|---|---|---|---|
| `helmet_original` | `baseline` | 保留原始 glTF/OBJ 接缝与硬边 | 作为几何/视觉/UV 零误差基准 |
| `helmet_remesh_dense_uvproj` | `merge_close_vertices(0)` → 非流形边/点修复 → `meshing_isotropic_explicit_remeshing(iterations=10, targetlen=1.3%, featuredeg=30°, checksurfdist=True, maxsurfdist=1.0%, reprojectflag=True)` | **连通 UV 岛一致重心重投影** | 观测更密且极规则网格（`~26.9k` 面）的极限误差与渲染代价 |
| `helmet_remesh_matched_raw` | 同上，`targetlen=1.9%`（产出 `15,331` 面，与原网格面数偏差 < 1%） | **直接导出 PyMeshLab 重网格原始楔形 UV** | **如实暴露**各向同性重网格对面片/接缝 UV 的破坏 |
| `helmet_remesh_matched_uvproj` | 与 `helmet_remesh_matched_raw` 完全相同的几何体（`15,331` 面） | **连通 UV 岛一致重心重投影** | 剥离 UV 撕裂后，单独观察重网格造成的棱角磨平与法线软化 |
| `helmet_remesh_coarse_uvproj` | 同上，`targetlen=2.6%`（产出 `10,796` 面） | **连通 UV 岛一致重心重投影** | 与同面数 QEM 减面做严格“同等三角面预算”公平对照 |
| `helmet_qem_matched` | `merge_close_vertices(0)` → `meshing_decimation_quadric_edge_collapse_with_texture(targetfacenum=10796, qualitythr=0.3, extratcoordw=1.0, preserveboundary=True, optimalplacement=True, preservenormal=True, planarquadric=True)` | 原生保纹理 QEM 继承 UV | 与 `helmet_remesh_coarse_uvproj` **锁定完全一致的 10,796 面**正面交锋 |
| `helmet_qem_low` | 同上，设 `targetfacenum=5000`（减面 `-67.6%`） | 原生保纹理 QEM 继承 UV | 检验极限低面数预算下 QEM 保持轮廓与贴图细节的能力 |

**连通 UV 岛一致重心重投影（Island-Consistent Barycentric UV Re-Projection）原理**：若对重网格后三角形的三个角点各自直接查找原网格全局最近三角面，UV 接缝两侧的角点可能落到相邻的不同 UV 岛上，导致单个三角形跨越整个 `[0,1]^2` 纹理空间并产生严重撕裂。本流水线先在原始网格上按量化 UV 边（精度 `1e-4`）执行 BFS 划分 254 个连通 UV 岛；重投影时先由重网格面片质心匹配唯一归属岛，再将该面片的 3 个顶点全部约束投影至该岛内部最近三角面上插值得到精确 `uv`，从而完全消除跨岛撕裂。

### 2.2 `apollo_lm` 3 组 CAD 工业对照方案
基线资产 `assets/processed/apollo_lm/model.obj` 为 NASA 登月舱硬表面 CAD 模型（`64,787` 顶点、`97,588` 面、12 个多材质组含星条旗贴花）。因原 CAD 网格存在大量大长宽比窄长三角面（`P95 AR = 36.70`），专门增设该组对比以验证结论在不同类型网格上的普适性：
- `apollo_original`：原始 CAD 网格基线（`97,588` 面）；
- `apollo_remesh_1.5pct`：`merge_close_vertices(0)` + 非流形修复 + `meshing_isotropic_explicit_remeshing(iterations=6, targetlen=1.5%, featuredeg=30°, checksurfdist=True, maxsurfdist=1.0%, reprojectflag=True)`，按质心最近面迁移 `usemtl` 材质组并保留原生 remesh UV；
- `apollo_qem_30k`：`merge_close_vertices(0)` + `meshing_decimation_quadric_edge_collapse_with_texture(targetfacenum=30000, qualitythr=0.3, extratcoordw=1.0, preserveboundary=True, optimalplacement=True, preservenormal=True, planarquadric=True)`，迁移 `usemtl` 材质组并保留纹理坐标。

---

## 三、量化指标定义与完整实测结果

### 3.1 `experiments/metrics.csv` 字段定义与单位
- **规模与速度**：`vertices_count`（导出 OBJ 唯一 `v` 顶点数）、`triangles_count`（三角面数）、`render_time_1024_1x_ms`（1024×1024 1× SSAA `shaded` 模式 3 次渲染耗时中位数，单位：`ms`）。
- **网格规则度指标**（数值计算与 `scripts/fetch_assets.py` 一致）：
  - `min_angle_mean_deg` / `min_angle_p5_deg`：每个非退化三角形最小内角的均值与第 5 百分位数（单位：度 `deg`，理想正三角形为 `60°`）；
  - `aspect_ratio_mean` / `aspect_ratio_p95`：归一化正三角形长宽比 $\frac{l_{\max} \cdot (l_0+l_1+l_2)}{4\sqrt{3}\,S}$（等价于外接圆半径与两倍内切圆半径之比 $R/(2r)$，正三角形严格为 `1.0`，越大越狭长）的均值与 P95；
  - `area_cv`：三角面面积变异系数 $\sigma_S / \mu_S$（无量纲，越低越均匀）。
- **双向几何偏差**（使用独立干净 `MeshSet` 双向调用 PyMeshLab `get_hausdorff_distance`，`samplevert=True, sampleface=True, samplenum=50000`，单位与归一化模型坐标一致，模型最大包围盒边长为 `2.0`）：
  - `hausdorff_max_units`：$\max(d_{\mathrm{max}}(V\!\to\!O),\, d_{\mathrm{max}}(O\!\to\!V))$；
  - `hausdorff_rms_units`：$\max(\mathrm{RMS}(V\!\to\!O),\, \mathrm{RMS}(O\!\to\!V))$；
  - `mean_point_to_face_dist_units`：$\frac{1}{2}(\bar{d}(V\!\to\!O) + \bar{d}(O\!\to\!V))$。
- **UV 保真度（针对 `damaged_helmet` 全贴图资产）**：
  - `uv_drift_mean`：对变体每个三角面质心，通过精确点到原三角面投影（`cKDTree k=16` + 精确重心投影）求得原表面在同一点的重心插值 UV，与变体面片 UV 质心的欧氏距离均值；
  - `uv_corrupt_pct`：UV 偏移量 `> 0.005`（在 `damaged_helmet` 的 `2048×2048` 贴图上约合 **`> 10.2` 个纹素**）的面片百分比（`%`）；`apollo_lm` 含 9 个无贴图纯色材质故该两列记为 `NA`。

### 3.2 实验实测汇总表（直接对应 `experiments/metrics.csv`）

| 变体 (`model_variant`) | 顶点数 | 三角面数 | 1024 1×耗时 (ms) | 最小角均值 / P5 (°) | 长宽比均值 / P95 | 面积 CV | Hausdorff Max | Hausdorff RMS | Mean P2F Dist | UV 平均漂移 | UV 偏移>10px (%) |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `helmet_original` | 14,556 | 15,452 | 90.95 | 23.29 / 4.89 | 4.85 / 7.40 | 2.7022 | 0.000000 | 0.000000 | 0.000000 | 0.000000 | 0.00% |
| `helmet_remesh_dense_uvproj` | 14,672 | 26,896 | 102.10 | **41.12 / 11.98** | **1.58 / 3.29** | **0.4469** | 0.011329 | 0.001452 | 0.000609 | 0.016094 | 5.32% |
| `helmet_remesh_matched_raw` | 8,613 | 15,331 | 93.20 | 36.10 / 7.53 | 1.97 / 4.92 | 0.6433 | 0.028881 | 0.003188 | 0.001348 | 0.028675 | **30.12%** |
| `helmet_remesh_matched_uvproj` | 8,613 | 15,331 | 95.13 | 36.10 / 7.53 | 1.97 / 4.92 | 0.6433 | 0.025648 | 0.003196 | 0.001343 | 0.014923 | 6.18% |
| `helmet_remesh_coarse_uvproj` | 6,219 | 10,796 | 92.30 | 31.63 / 5.99 | 2.39 / 6.14 | 0.8720 | 0.038393 | **0.005389** | 0.002251 | 0.012891 | 7.02% |
| `helmet_qem_matched` | 6,333 | 10,796 | **88.81** | 25.34 / 3.84 | 5.90 / 9.23 | 2.2167 | **0.010946** | **0.001188** | **0.000379** | **0.009940** | **2.45%** |
| `helmet_qem_low` | 3,435 | 5,000 | **83.04** | 24.69 / 3.85 | 3.43 / 9.78 | 1.8941 | 0.044982 | 0.006496 | 0.003858 | 0.045042 | 11.14% |
| `apollo_original` | 64,787 | 97,588 | 57.39 | 23.50 / 0.91 | 13.15 / 36.70 | 13.6986 | 0.000000 | 0.000000 | 0.000000 | NA | NA |
| `apollo_remesh_1.5pct` | 26,347 | 46,467 | 36.47 | 23.03 / 2.47 | 6.40 / 16.35 | 1.4815 | 0.071701 | 0.005211 | 0.000636 | NA | NA |
| `apollo_qem_30k` | 19,078 | 29,999 | 41.64 | 18.78 / 0.36 | 24.54 / 91.51 | 8.0705 | **0.053416** | **0.003395** | 0.000968 | NA | NA |

---

## 四、核心讨论：为什么“网格更规则”不等于视觉上更好？

结合 [chart_quality_distributions.png](chart_quality_distributions.png)、[chart_regularity_vs_error.png](chart_regularity_vs_error.png) 以及对照截图 [03_mesh_comparison.png](../screenshots/03_mesh_comparison.png) 与 [05_ablation_and_cad_contrast.png](../screenshots/05_ablation_and_cad_contrast.png)，本实验从四个维度定量回答了该核心问题：

1. **曲率自适应性决定几何保真度，同等面数下 QEM 误差比各向同性重网格低 4.5 倍**：
   在完全相同的 `10,796` 面预算下，`helmet_remesh_coarse_uvproj` 将三角面规则度推高到 `min_angle_mean = 31.63°`、`AR = 2.39`、`area_cv = 0.87`，但其强制均匀边长使平坦面片“浪费”了大量三角形，导致在护目镜框、耳部导风槽与呼吸管等高曲率倒角处产生 **`Hausdorff RMS = 0.005389`**、最大偏差 **`0.038393`**；相反，`helmet_qem_matched` 允许平坦面保持较高长宽比（`AR = 5.90`、`min_angle_mean = 25.34°`），从而将宝贵的顶点数集中保留于高曲率折痕与轮廓边界，使其 **`Hausdorff RMS = 0.001188`（仅为重网格的 1/4.5）**，甚至低于多出 2.5 倍面数的密排重网格 `helmet_remesh_dense_uvproj`（26,896 面，`RMS = 0.001452`）。
2. **各向同性边交换破坏 UV 接缝与纹素映射（直接导出组高达 30.12% 面偏移）**：
   PBR 资产依赖逐角点楔形 UV 驱动 Albedo、Normal 等高分辨率贴图。直接各向同性重网格（`helmet_remesh_matched_raw`）在边分裂、折叠与对角翻转时丢失了近半数有效 UV 面积，导致 **30.12%** 的面片质心 UV 偏移超过 10 纹素，在 [03_mesh_comparison.png](../screenshots/03_mesh_comparison.png) 第 2 列中肉眼可见正面全息发光环撕裂与玻璃划痕断层。即便施加我们实现的“UV 岛一致重投影”（将偏移率压低至 `6.18%`），与原生在折叠代价中惩罚 UV 误差的 `helmet_qem_matched`（`2.45%`）相比仍存在明显缝隙边界锯齿；在 `apollo_lm`（第 2 列 `apollo_remesh_1.5pct`）中，重网格更因薄壁叠片间的拓扑重连出现明显的材质/贴图混叠色块。
3. **重投影平滑与法线朝向软化削弱硬表面锐度**：
   对比 `03_mesh_comparison.png` 第 3 行（`World Normal` 视图）可见，原始建模资产通过沿折痕拆分的硬边顶点法线维持倒角锐度；而各向同性重网格要求对非流形与重名接缝进行焊接后再做切向拉普拉斯光顺（`smoothflag=True`），导致 `World Normal` 视图下护目镜边框与侧翼机械结构过渡明显发虚圆滑；QEM 凭借 `planarquadric` 与 `preservenormal` 更完整地保住了硬表面棱线。
4. **“更规则/更均匀”并未带来更快的 CPU 软件光栅化速度**：
   观察 `render_time_1024_1x_ms`：在相同 1024×1024 分辨率下，由于本渲染器主要瓶颈在于像素覆盖与 PBR 多纹理采样（Blinn-Phong + TBN + AO + Emissive），面数增加至 `26,896` 的密排重网格反而使渲染耗时增至 **`102.10 ms`**，而各向同性重网格将大面积平坦区域切碎为更多小三角形后（增加三角形设置与包围盒遍历开销），10,796 面的 `helmet_remesh_coarse_uvproj`（`92.30 ms`）不仅慢于原始 `15,452` 面模型（`90.95 ms`），更慢于同等面数的 `helmet_qem_matched`（**`88.81 ms`**）。因此，**实时渲染与工业管线中的“网格优化”应以任务驱动（几何近似误差、特征法线与 UV 连续性优先），而非盲目追求纯几何等边化。**
