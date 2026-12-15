"""Build editable Word solution with native OMML equations from the same source."""
import re, subprocess, io, copy
from layout import read_all,scales
from docx import Document
from docx.shared import Pt,Mm,RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH as Align,WD_TAB_ALIGNMENT
from docx.enum.style import WD_STYLE_TYPE
from docx.oxml import OxmlElement as xml
from docx.oxml.ns import qn
from pathlib import Path
pages=read_all()
items=[]
for page in pages:
    for typ,t in page:
        if typ=='eq':t='$$'+t+'$$'
        if typ=='fig':t=t.split(' ',1)[1]
        items.append(t)
# Pandoc converts TeX to native inline and block math.
buff=subprocess.run(['pandoc','-f','markdown-smart','-t','docx'],input=('\n\n'.join(items)+'\n').encode(),stdout=subprocess.PIPE,check=True)
src=Document(io.BytesIO(buff.stdout));parts=iter(src.paragraphs)
assert len(src.paragraphs)==len(items)
doc=Document();doc.core_properties.author='';doc.core_properties.title='计算机图形学：几何建模与动画模拟'
doc.core_properties.comments=''
sec=doc.sections[0]
sec.page_width=Mm(210);sec.page_height=Mm(297);sec.left_margin=Mm(20);sec.right_margin=Mm(20);sec.top_margin=Mm(22.5);sec.bottom_margin=Mm(20.5);sec.header_distance=Mm(11.5);sec.footer_distance=Mm(10.8)
for a in sec._sectPr.xpath('./w:docGrid'):a.getparent().remove(a)
def prop(name,**kw):
    e=xml('w:'+name)
    for a,c in kw.items():e.set(qn('w:'+a),str(c))
    return e
def font(o,sz,cn='Songti SC',en='Times New Roman',color='14182C',b=False):
    o.font.name=en;o.font.size=Pt(sz);o.font.bold=b;o.font.italic=False;o.font.color.rgb=RGBColor.from_string(color)
    fonts=o._element.get_or_add_rPr().find(qn('w:rFonts'))
    for k in list(fonts.attrib):
        if 'theme' in k.lower():del fonts.attrib[k]
    fonts.set(qn('w:eastAsia'),cn)
def style(name,sz,cn='Songti SC',en='Times New Roman',bold=False):
    st=doc.styles[name] if name in doc.styles else doc.styles.add_style(name,WD_STYLE_TYPE.PARAGRAPH)
    font(st,sz,cn,en,b=bold)
    pf=st.paragraph_format;pf.space_after=Pt(0);pf.space_before=Pt(0);pf.line_spacing=1;pf.widow_control=False;pf.keep_with_next=False
    for x in st.element.xpath('./w:pPr/w:pBdr'):x.getparent().remove(x)
    return st
style('Normal',11.5);style('Heading 1',19,'PingFang SC','Arial',True);style('Heading 2',12.5,'PingFang SC','Arial',True)
style('图版',1);style('Caption',9.5);style('公式',12)
def fld(p,s,value):
    p.add_run()._r.append(prop('fldChar',fldCharType='begin'));e=xml('w:instrText');e.set(qn('xml:space'),'preserve');e.text=' '+s+' ';p.add_run()._r.append(e)
    p.add_run()._r.append(prop('fldChar',fldCharType='separate'));p.add_run(str(value));p.add_run()._r.append(prop('fldChar',fldCharType='end'))
def border(p,kind):
    rr=prop('pBdr');rr.append(prop(kind,val='single',sz='5',space='5',color='97A6D0'));p._p.get_or_add_pPr().insert_element_before(rr,'w:tabs','w:spacing','w:jc')
doc.styles['Heading 1'].font.color.rgb=RGBColor.from_string('19265D')
doc.styles['Heading 2'].font.color.rgb=RGBColor.from_string('253985')
def coverrow(before,after,height,sty='Normal'):
    p=doc.add_paragraph(style=sty);pf=p.paragraph_format
    pf.tab_stops.add_tab_stop(Mm(169.8),WD_TAB_ALIGNMENT.RIGHT)
    pf.space_before=Pt(before);pf.space_after=Pt(after);pf.line_spacing=Pt(height)
    return p
def textpiece(p,s,sz,col,cn='Songti SC',en='Times New Roman',bold=True,tracking=0):
    r=p.add_run(s);font(r,sz,cn,en,col,bold)
    if tracking:r._r.get_or_add_rPr().insert_element_before(prop('spacing',val=tracking),'w:sz')
def coverline(p,where):
    r=prop('pBdr');r.append(prop(where,val='single',sz='6',space='9',color='19265D'))
    p._p.get_or_add_pPr().insert_element_before(r,'w:tabs','w:spacing','w:jc')
navy='19265D';amber='A76911';blue='253985'
p=coverrow(0,0,16)
textpiece(p,'COMPUTER GRAPHICS',10,navy,en='Arial',tracking=26)
p.add_run('\t')
textpiece(p,'GEOMETRY & ANIMATION',10,amber,en='Arial',tracking=26)
coverline(p,'bottom')
style('Title',48)
p=coverrow(32,0,64,'Title');p.alignment=Align.LEFT
textpiece(p,'计算机图形学',48,navy);p.add_run('\t')
textpiece(p,'专题笔记',24,amber)
p=coverrow(6,0,26)
textpiece(p,'几何建模与动画模拟',15,blue,cn='PingFang SC',bold=False,tracking=56)
p=doc.add_paragraph(style='图版');p.alignment=Align.CENTER
p.paragraph_format.space_before=Pt(41)
fig=p.add_run().add_picture('fig/front.png',width=Mm(169.9))
fig._inline.docPr.set('descr','第 4 题两轮 Loop 细分后的环形网格，展示实体曲面与三角线框。')
p=coverrow(48,0,30);coverline(p,'top')
textpiece(p,'主 题',11,blue,cn='PingFang SC',bold=False,tracking=30)
textpiece(p,'   几何建模与动画模拟',14,navy);p.add_run('\t')
textpiece(p,'工 具',11,blue,cn='PingFang SC',bold=False,tracking=30)
textpiece(p,'   LaTeX · Blender · Python',14,navy)
sec=doc.add_section()
spacer=doc.paragraphs[-1];spacer.paragraph_format.line_spacing=Pt(1)
sec.header.is_linked_to_previous=False
sec.footer.is_linked_to_previous=False
sec._sectPr.insert_element_before(prop('pgNumType',start='1'),'w:cols','w:docGrid')
header=sec.header.paragraphs[0];header.style='Normal';header.paragraph_format.tab_stops.add_tab_stop(Mm(169.7),WD_TAB_ALIGNMENT.RIGHT)
font(header.add_run('计算机图形学　专题笔记'),10,'PingFang SC',color='19265D',b=True);font(header.add_run('\t几何建模与动画模拟'),10)
border(header,'bottom')
footer=sec.footer.paragraphs[0];footer.style='Normal';footer.alignment=Align.CENTER;fld(footer,'PAGE','1');footer.add_run('    /    ');fld(footer,'SECTIONPAGES','8')
for r in footer.runs:font(r,9.5,'PingFang SC','Arial',color='253985')
border(footer,'top')
def inject(p,source):
    for x in source._p:
        if x.tag==qn('w:pPr'):continue
        if x.tag==qn('w:r'):
            bold=any(x.find('.//'+qn(r)) is not None for r in ['w:b','w:rStyle'])
            txt=''.join(a.text or '' for a in x.iter(qn('w:t')))
            r=p.add_run(txt)
            if bold:font(r,11.5,'PingFang SC','Arial',b=True)
        else:p._p.append(copy.deepcopy(x))
def form(p,before=0,after=0,spacing=1.0,center=False):
    pf=p.paragraph_format;pf.space_before=Pt(before);pf.space_after=Pt(after);pf.line_spacing=spacing
    if center:p.alignment=Align.CENTER
    pf.keep_together=True
for i,page in enumerate(pages,1):
    nfig=0
    a,b,c,d=[(18,5,1,1),(18,6,1,1),(17.5,3,.887,1),(18,5,1,1),(18,5,1,1),(17.5,3,.959,1),(18,5,1,1),(17.5,4,.97,1)][i-1]
    for j,(kind,v) in enumerate(page):
        orig=next(parts)
        if kind=='title':
            p=doc.add_paragraph(style='Heading 1');form(p,0,10,Pt(29));p.paragraph_format.page_break_before=(i>1)
            font(p.add_run('%02d'%i),22,'PingFang SC','Times New Roman','A76911',True);p.add_run('   '+v)
        if kind=='head':
            p=doc.add_paragraph(v,style='Heading 2');form(p,4 if j!=1 else 0,4,Pt(19));p.paragraph_format.keep_with_next=True
        if kind=='body':
            p=doc.add_paragraph();inject(p,orig);form(p,0,b,Pt(a));p.alignment=Align.JUSTIFY
        if kind=='eq':
            p=doc.add_paragraph(style='公式');inject(p,orig);form(p,1,b+1,d,True)
        if kind=='fig':
            num=int(v.split()[0]);nfig+=1;image='fig/p-%02d.png'%num
            p=doc.add_paragraph(style='图版');form(p,2,2,1.,True);p.paragraph_format.keep_with_next=True
            shp=p.add_run().add_picture(image,width=Mm(170*scales[num-1]*c));shp._inline.docPr.set('descr',v.split(' ',1)[1])
            cap=doc.add_paragraph(style='Caption');form(cap,1,b+2,Pt(14),True)
            label=str(i)+(chr(nfig+96) if sum(x=='fig' for x,y in page)>1 else '')
            font(cap.add_run('图 '+label+'　'),9.5,'PingFang SC','Arial','253985',True);inject(cap,orig)
doc.settings.element.find(qn('w:zoom')).set(qn('w:percent'),'100')
doc.save('answer.docx')
