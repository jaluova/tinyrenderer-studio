# 计算机图形学专题：几何建模与动画模拟

本目录提供整理后的高清排版成稿与全套可复现源码：

- **PDF 成稿**：[geometry_modeling_animation.pdf](geometry_modeling_animation.pdf)（9 页 A4，含书签与高清矢量图版）
- **Word 成稿**：[geometry_modeling_animation.docx](geometry_modeling_animation.docx)（含原生可编辑 OMML 公式与 330 dpi 图版）
- **源码与资产**：位于 `src/` 下（`answers.md`、`layout.py`、`word.py`、`compute.py`、`studio.py`、`cover.py`、`fig/`、`models/`、`render/`）

## 封面

封面主图以第 4 题细分两轮得到的环形网格为基础，将靛蓝色的实体面片逐渐过渡为琥珀金线框。`src/cover.py` 读取 `src/models/loop_1280.obj` 并生成封面模型图。`src/front-art.tex` 补充贝塞尔曲线、控制点及投影，生成用于 PDF 和 Word 的 `src/fig/front.pdf` 和 `src/fig/front.png`。标题与副标题独立排版，可以直接在 Word 中修改。

## 文件索引（均位于 `src/` 下）

- `answers.md` 是两种版本共用的解答文本。每行对应一段，行首的 @ 加数字表示插图编号，后接图注。
- `main.tex` 是已经排好的 LaTeX 源文件。只需保留 `fig` 文件夹，即可直接用 LuaLaTeX 编译两遍，生成带书签的九页 PDF。封面单列，正文从第 1 页开始编号。
- `fig` 中的 `plot1.pdf` 至 `plot12.pdf` 用于 PDF 排版。`p-01.png` 至 `p-12.png` 是同一批图的 330 dpi 版本，供 Word 使用。
- `render` 存放八张独立的 Blender 渲染图。`models` 中的五个 OBJ 文件可用 Blender、MeshLab 等软件打开，显示线框可查看三角形的连接关系。
- `layout.py` 将解答文本转换为 `main.tex`。`word.py` 将同一份解答文本和高清图转换为带可编辑公式的 `answer.docx`。

| 图号 | 文件编号 | 图示内容 |
|---|---|---|
| 1a、1b | 01、02 | 三种单位圆表示和坐标分量随参数变化的曲线 |
| 2 | 03 | 四种动画场景的建模示意 |
| 3 | 04 | 三次贝塞尔曲线、三层插值点与切向方向 |
| 4a、4b | 05、06 | 内部边权重与位置偏移、两轮 Loop 细分 |
| 5 | 07 | 观测残差与参数平面上的等误差曲线 |
| 6a、6b | 08、09 | 弹簧受力、两种积分方法与解析解 |
| 7a、7b | 10、11 | 带孔折板的采样、同一平面点集的剖分对照 |
| 8 | 12 | 双连杆的两种肘位及逐帧换解引起的跳动 |

## 算例与模型

第 2 题的四幅图用于说明建模方法。挥手与木箱展示选定的姿态，旗面用参数曲面展示褶皱和网格，火花按重力下的抛物线轨迹绘制。

第 4 题的局部几何由题目给出。另取由 8 × 5 个顶点构成的封闭环形网格，先将每个四边形拆成两个三角形，再执行两轮 Loop 细分。三个文件 `loop_0080.obj`、`loop_0320.obj`、`loop_1280.obj` 分别含 80、320、1280 个三角形。每轮均用旧网格的点坐标计算新位置。

第 7 题使用合成点集演示。图 7a 为折板，图 7b 单独考察平面上的孔洞。`points.csv` 给出图 7b 的 82 个点，最后一列为孔缘标记。平面 Delaunay 剖分产生 `unconstrained.obj` 的 128 个面。本例中十六条孔缘线段恰好都已出现在剖分中，沿该闭合边界剔除孔内的 14 个面即可得到 `aperture.obj` 的 114 个面。一般点集还需要显式插入边界约束。孔缘点共圆，不同实现可能在孔内选择不同对角线，填孔的三角形总数相同。

## 重新生成

以下命令均在 `hw4/src/` 目录中执行。已附上渲染与作图结果，可以直接选用所需的步骤。

**修改文字并生成文档。** 使用 Python 3、Pandoc、python-docx 和含 ctex、Libertinus 及 TikZ 的 TeX Live。Word 版中文使用苹方与宋体，其他系统若替换字体，分页可能略有变化。只改 `main.tex` 时跳过第一行，以免重新生成该文件。

```sh
python3 layout.py
lualatex -halt-on-error main.tex
lualatex -halt-on-error main.tex
python3 word.py
```

**重算几何与图示。** `compute.py` 用 NumPy、SciPy 验算第 3 至第 6 题，生成第 7 题的数据和图元。`studio.py` 用 Blender 5.3 创建场景并导出网格。若仅导出三个环形网格，可用 `blender -b -P studio.py -- loop mesh_only`。分拆 PDF 及生成 PNG 时需使用 Poppler。

```sh
python3 compute.py
blender -b --python-exit-code 1 -P studio.py
blender -b --python-exit-code 1 -P cover.py
lualatex -halt-on-error -interaction=nonstopmode front-art.tex
cp front-art.pdf fig/front.pdf
pdftocairo -r 325 -png -singlefile front-art.pdf fig/front
lualatex -halt-on-error plates.tex
pdfseparate plates.pdf fig/plot%d.pdf
pdftocairo -png -r 330 plates.pdf fig/p
```
