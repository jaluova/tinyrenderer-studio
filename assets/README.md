# 3D 模型资产清单与预处理说明

> 最后核查与拉取日期：2026-11-24。所有外部模型均保留只读原件于 `assets/original/`，并记录 SHA-256、作者、原始链接与许可协议；标准化后的 `OBJ + MTL + PNG` 输出于 `assets/processed/`。

## 一、第三方候选模型资产清单

| 模型标识 | 名称 | 来源 / 作者 | 许可协议 | 文件与纹理 | 原件 SHA-256 | 访问日期 |
|---|---|---|---|---|---|---|
| `damaged_helmet` | Damaged Helmet (Khronos glTF Sample Asset) | Khronos Group glTF-Sample-Assets / ctxwing (2018) | [CC-BY 4.0 (Creative Commons Attribution 4.0 International)](https://creativecommons.org/licenses/by/4.0/) | `DamagedHelmet.glb` → `model.obj` (tex_00_mat0_albedo.png, tex_01_mat0_normal.png, tex_02_mat0_emissive.png, tex_03_mat0_ao.png, tex_04_mat0_metalrough.png) | `a1e3b04de97b11de...` | 2026-11-24 |
| `apollo_lm` | Apollo Lunar Module (NASA 3D Resources) | NASA 3D Resources / NASA | [Public Domain (NASA Media Usage Guidelines; free of copyright)](https://www.nasa.gov/nasa-brand-center/images-and-media/) | `Apollo_Lunar_Module.glb` → `model.obj` (tex_00_mat2_albedo.png, tex_01_mat3_albedo.png, tex_02_mat11_albedo.png) | `379101dfcee39926...` | 2026-11-24 |
| `astronaut` | NASA Extravehicular Mobility Unit Astronaut | NASA 3D Resources / NASA Johnson Space Center / NASA 3D Resources | [Public Domain (NASA Media Usage Guidelines; free of copyright)](https://www.nasa.gov/nasa-brand-center/images-and-media/) | `Astronaut.glb` → `model.obj` (tex_00_mat0_albedo.png, tex_01_mat1_albedo.png) | `d18c141410542b93...` | 2026-11-24 |

### 原始下载链接与完整 SHA-256

#### `damaged_helmet` — Damaged Helmet (Khronos glTF Sample Asset)
- **原始下载链接**：https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/DamagedHelmet/glTF-Binary/DamagedHelmet.glb
- **原件路径**：`assets/original/damaged_helmet/DamagedHelmet.glb`（3,773,916 bytes）
- **SHA-256**：`a1e3b04de97b11de564ce6e53b95f02954a297f0008183ac63a4f5974f6b32d8`
- **许可说明**：CC-BY 4.0 (Creative Commons Attribution 4.0 International)（[许可全文](https://creativecommons.org/licenses/by/4.0/)）
- **预处理参数**：将 glTF 场景树变换应用至世界坐标，平移居中 `offset=[-0.002482, 1.1e-05, -0.187155]` 并等比缩放 `scale=1.0`（最大包围盒边长统一为 `2.0`），导出三角化 `model.obj` + `model.mtl` + PNG 贴图。
- **基线网格统计**：顶点数 `14,556`，三角面数 `15,452`，最小内角均值 `23.29°`（P5 `4.89°`），长宽比均值 `4.86`（P95 `7.40`），面积变异系数 `2.702`。

#### `apollo_lm` — Apollo Lunar Module (NASA 3D Resources)
- **原始下载链接**：https://raw.githubusercontent.com/nasa/NASA-3D-Resources/master/3D%20Models/Apollo%20Lunar%20Module/Apollo%20Lunar%20Module.glb
- **原件路径**：`assets/original/apollo_lm/Apollo_Lunar_Module.glb`（716,840 bytes）
- **SHA-256**：`379101dfcee399267addf771709107c35e826b0b9e5233272f123e4c8a585c4e`
- **许可说明**：Public Domain (NASA Media Usage Guidelines; free of copyright)（[许可全文](https://www.nasa.gov/nasa-brand-center/images-and-media/)）
- **预处理参数**：将 glTF 场景树变换应用至世界坐标，平移居中 `offset=[-0.000808, 2.609027, -0.002372]` 并等比缩放 `scale=0.311168`（最大包围盒边长统一为 `2.0`），导出三角化 `model.obj` + `model.mtl` + PNG 贴图。
- **基线网格统计**：顶点数 `64,787`，三角面数 `97,588`，最小内角均值 `23.50°`（P5 `0.91°`），长宽比均值 `14.55`（P95 `36.70`），面积变异系数 `13.699`。

#### `astronaut` — NASA Extravehicular Mobility Unit Astronaut
- **原始下载链接**：https://raw.githubusercontent.com/nasa/NASA-3D-Resources/master/3D%20Models/Astronaut/Astronaut.glb
- **原件路径**：`assets/original/astronaut/Astronaut.glb`（762,988 bytes）
- **SHA-256**：`d18c141410542b935113d1c25a9271d90c40d44015a64295b7b68a30f0ce2820`
- **许可说明**：Public Domain (NASA Media Usage Guidelines; free of copyright)（[许可全文](https://www.nasa.gov/nasa-brand-center/images-and-media/)）
- **预处理参数**：将 glTF 场景树变换应用至世界坐标，平移居中 `offset=[6.5e-05, -5.2e-05, 0.000146]` 并等比缩放 `scale=0.026931`（最大包围盒边长统一为 `2.0`），导出三角化 `model.obj` + `model.mtl` + PNG 贴图。
- **基线网格统计**：顶点数 `19,143`，三角面数 `6,381`，最小内角均值 `26.04°`（P5 `6.47°`），长宽比均值 `2.51`（P95 `5.61`），面积变异系数 `2.192`。

## 二、Phase 2 实验衍生网格变体说明（只读基线未改）

为对比各向同性重网格（Isotropic Explicit Remeshing）与保纹理二次误差简化（QEM Decimation）对三角质量、几何保真度与 UV 连续性的影响，实验脚本 [experiments/run_mesh_experiments.py](../experiments/run_mesh_experiments.py) 基于只读基线导出 8 组衍生 OBJ 变体（每份变体 OBJ 均通过 `mtllib ../../<model>/model.mtl` 直接引用基线材质与纹理 PNG，不复制重复贴图，且所有第三方资产均明确署名来源，严禁标为自制）：

### 2.1 `assets/processed/damaged_helmet_variants/`（6 组变体）

| 变体目录名 | 处理算法与核心参数 | 唯一 `v` 顶点数 | 三角面数 | 材质与 UV 处理 |
|---|---|---:|---:|---|
| `helmet_remesh_dense_uvproj/` | `merge_close_vertices(0)` + 非流形修复 + 各向同性重网格（`targetlen=1.3%`, 10 iters） | 14,672 | 26,896 | 连通 UV 岛一致重心重投影 |
| `helmet_remesh_matched_raw/` | 同上，`targetlen=1.9%`, 10 iters | 8,613 | 15,331 | 直接导出 PyMeshLab 重网格原始楔形 UV（对照暴露撕裂） |
| `helmet_remesh_matched_uvproj/` | 同上，与 `matched_raw` 几何完全一致 | 8,613 | 15,331 | 连通 UV 岛一致重心重投影 |
| `helmet_remesh_coarse_uvproj/` | 同上，`targetlen=2.6%`, 10 iters | 6,219 | 10,796 | 连通 UV 岛一致重心重投影（与 QEM 锁定同面数） |
| `helmet_qem_matched/` | `merge_close_vertices(0)` + `quadric_edge_collapse_with_texture` (`target=10796`, `preserveboundary=True`, `planarquadric=True`) | 6,333 | 10,796 | 原生保纹理 QEM 继承 UV |
| `helmet_qem_low/` | 同上，`target=5000`（减面 `-67.6%`） | 3,435 | 5,000 | 原生保纹理 QEM 继承 UV |

### 2.2 `assets/processed/apollo_lm_variants/`（2 组 CAD 对照变体）

| 变体目录名 | 处理算法与核心参数 | 唯一 `v` 顶点数 | 三角面数 | 材质与 UV 处理 |
|---|---|---:|---:|---|
| `apollo_remesh_1.5pct/` | `merge_close_vertices(0)` + 非流形修复 + 各向同性重网格（`targetlen=1.5%`, 6 iters） | 26,347 | 46,467 | 质心最近原面 `usemtl` 迁移，保留重网格原生 UV |
| `apollo_qem_30k/` | `merge_close_vertices(0)` + `quadric_edge_collapse_with_texture` (`target=30000`) | 19,078 | 29,999 | 质心最近原面 `usemtl` 迁移，保留原生保纹理 QEM UV |

> 注：`damaged_helmet` 在导出 OBJ 前会因 glTF UV 接缝和硬边拆分顶点（`14,556` 个 OBJ 顶点对应 `8,661` 个三维唯一顶点）；所有派生实验脚本首先焊接重合拓扑点，再执行几何处理并统计完整指标（见 [experiments/metrics.csv](../experiments/metrics.csv) 与 [experiments/parameters.md](../experiments/parameters.md)）。

## 三、预处理与复现脚本

- **拉取并归一化基线资产**：`.venv/bin/python scripts/fetch_assets.py`（自动下载 `assets/original/`、计算并核验 SHA-256、缩放平移归一化并导出至 `assets/processed/`）。
- **重新生成 8 组 Phase 2 实验变体与统计**：`.venv/bin/python experiments/run_mesh_experiments.py`。
- **第三方单头文件声明**：图像读写依赖开源单头文件 `stb_image.h` 与 `stb_image_write.h`（MIT / Public Domain，许可原文见 [src/third_party/STB_LICENSE.txt](../src/third_party/STB_LICENSE.txt)）。
- **资产非自制声明**：本目录收录的所有三维模型与纹理均为公开开放许可第三方资产，遵循各自署名（CC-BY 4.0）或公有领域（NASA Public Domain）条款，不将任何第三方模型标记为个人自制。
