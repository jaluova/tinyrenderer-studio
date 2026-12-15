from pathlib import Path
import re
def read_all():
    pages=[]
    for s in Path('answers.md').read_text().splitlines():
        if not s.strip():continue
        if s.startswith('# '):pages.append([('title',s[2:])])
        elif s.startswith('## '):pages[-1].append(('head',s[3:]))
        elif s.startswith('$$'):pages[-1].append(('eq',s[2:-2]))
        elif s.startswith('@'):pages[-1].append(('fig',s[1:]))
        else:pages[-1].append(('body',s))
    return pages
def fmt(s):
    return re.sub(r'\*\*(.*?)\*\*',r'{\\sffamily\\bfseries \1}',s)
preamble=r'''\documentclass[11pt,a4paper,fontset=fandol,scheme=plain]{ctexart}
\usepackage[left=20mm,right=20mm,top=24mm,bottom=22mm,headheight=23pt,headsep=17pt,footskip=29pt]{geometry}
\usepackage{graphicx,xcolor,amsmath,amssymb,libertinus,fancyhdr}
\usepackage[unicode,hidelinks,pdfauthor={},pdftitle={计算机图形学：几何建模与动画模拟}]{hyperref}
\definecolor{ink}{HTML}{14182C}
\definecolor{indigo}{HTML}{253985}
\definecolor{amber}{HTML}{A76911}
\definecolor{navy}{HTML}{19265D}
\definecolor{rulec}{HTML}{B2BDD9}
\pagestyle{fancy}\fancyhf{}
\fancyhead[L]{\color{navy}\fontsize{10}{12}\selectfont\sffamily\bfseries 计算机图形学\quad 专题笔记}
\fancyhead[R]{\fontsize{10}{12}\selectfont 几何建模与动画模拟}
\renewcommand{\headrule}{\hbox to\headwidth{\color{indigo}\leaders\hrule height .65pt\hfill}}
\renewcommand{\footrule}{\hbox to\headwidth{\color{rulec}\leaders\hrule height .38pt\hfill}}
\fancyfoot[L]{\fontsize{9.5}{11}\selectfont\sffamily\ifnum\value{page}<3 概念简答\else\ifnum\value{page}<7 典型计算\else 思考题\fi\fi}
\fancyfoot[R]{\color{indigo}\fontsize{10}{11}\selectfont\sffamily\bfseries 0\thepage\quad/\quad08}
\setlength{\parindent}{0pt}\setlength{\parskip}{0pt}
\setlength{\emergencystretch}{2em}
\newcommand{\ttl}[2]{\pdfbookmark[1]{第 #1 题　#2}{q#1}{\fontsize{25}{30}\selectfont\bfseries\color{amber}0#1}\hspace{5mm}{\color{navy}\fontsize{20}{26}\selectfont\sffamily\bfseries #2}\par}
\newcommand{\sect}[1]{{\color{indigo}\fontsize{13}{17}\selectfont\sffamily\bfseries #1\par}}
\newcommand{\form}[1]{\noindent\hbox to\linewidth{\hfil$\displaystyle #1$\hfil}\par}
\newcommand{\plot}[4]{\noindent\hbox to\linewidth{\hfil\includegraphics[width=#2\linewidth]{fig/plot#1.pdf}\hfil}\par\vskip3.6pt{\centering\fontsize{9.35}{13}\selectfont{\sffamily\bfseries\color{indigo}图 #3}\hspace{.85em}#4\par}}
\newcommand{\namefield}[2]{{\sffamily\color{indigo}\fontsize{11}{14}\selectfont #1}\hspace{4mm}{\color{navy}\fontsize{14}{18}\selectfont\bfseries #2}}
\begin{document}
\pagenumbering{roman}\thispagestyle{empty}
\pdfbookmark[1]{计算机图形学：几何建模与动画模拟}{title}
\color{navy}
\hbox to\linewidth{\fontsize{10.4}{12}\selectfont\sffamily\bfseries\addfontfeatures{LetterSpace=16}COMPUTER GRAPHICS\hfil\color{amber}GEOMETRY \& ANIMATION}
\vskip10pt
{\color{navy}\hrule height .75pt}
\vskip13mm
\hbox to\linewidth{{\fontsize{49}{56}\selectfont\bfseries 计算机图形学}\hfil{\fontsize{24}{30}\selectfont\bfseries\color{amber}专题笔记}}
\vskip7mm
\hbox to\linewidth{\sffamily\color{indigo}\fontsize{15}{20}\selectfont 几\kern.22em 何\kern.22em 建\kern.22em 模\kern.22em 与\kern.22em 动\kern.22em 画\kern.22em 模\kern.22em 拟\hfil}
\vfill
\hbox to\linewidth{\hfil\includegraphics[width=\linewidth]{fig/front.pdf}\hfil}
\vfill
{\color{navy}\hrule height .7pt}
\vskip6mm
\hbox to\linewidth{\namefield{主\hspace{.6em}题}{几何建模与动画模拟}\hfil\namefield{工\hspace{.6em}具}{LaTeX · Blender · Python}}
\vskip5mm
\newpage
\pagenumbering{arabic}
\color{ink}
'''
sizes=[(11.3,18.6),(11.3,18.6),(11.3,18.6),(11.3,18.6),(11.3,18.6),(11.3,18.6),(11.3,18.6),(11.3,18.6)]
sizes[5]=(11.3,18)
sizes[6]=(11.3,18)
scales=[.99,.94,.965,.99,.92,.95,.997,.92,.94,.96,.96,.975]
def build():
    out=[preamble]
    for j,page in enumerate(read_all(),1):
        if j>1:out.append(r'\newpage')
        size,leading=sizes[j-1]
        out.append(r'\fontsize{%s}{%s}\selectfont\setbox0=\vbox{\hsize=\linewidth'%(size,leading))
        cap=0;prev=None
        for typ,v in page:
            if typ!='title':
                g=11 if prev=='title' else 9 if typ=='head' else 4.2 if prev=='head' else 6.4 if typ=='fig' or prev=='fig' else 4.2 if typ=='eq' or prev=='eq' else 5
                plus=1.6 if typ in ('head','fig') or prev=='title' or prev=='fig' else 1
                out.append(r'\vskip %spt plus %sfil minus 2pt'%(g,plus))
            if typ=='title':out.append(r'\ttl{%d}{%s}'%(j,v))
            if typ=='head':out.append(r'\sect{%s}'%v)
            if typ=='body':out.append(fmt(v)+r'\par')
            if typ=='eq':out.append(r'\form{%s}'%v)
            if typ=='fig':
                n,txt=v.split(' ',1);n=int(n);cap+=1
                out.append(r'\plot{%s}{%s}{%d%s}{%s}'%(n,scales[n-1],j,chr(cap+96) if sum(t=='fig' for t,l in page)>1 else '',fmt(txt)))
            prev=typ
        out.append(r'''}\typeout{Q%d NATURAL: \the\ht0, TARGET: \the\textheight}'''%j)
        out.append(r'\vbox to \textheight{\unvbox0\vskip3pt plus 1.4fil}\par')
    out.append(r'\end{document}')
    Path('main.tex').write_text('\n'.join(out))
if __name__=='__main__':build()
