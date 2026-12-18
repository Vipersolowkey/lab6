"""Build the Lab 6 handoff PDF from Markdown and genuine browser screenshots."""
from pathlib import Path
import json
import re
from html import escape
from reportlab.pdfgen import canvas as pdfcanvas
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, PageBreak, LongTable, TableStyle, Image, KeepTogether
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4, landscape
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from pypdf import PdfReader, PdfWriter
from PIL import Image as PILImage

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / 'output' / 'pdf'
TEMP = ROOT / 'tmp' / 'pdfs'
OUTPUT.mkdir(parents=True, exist_ok=True)
TEMP.mkdir(parents=True, exist_ok=True)
CHAT = 'https://chatgpt.com/s/cx_6b24ef5d224c819198498ef82ad98daf'
REPO = 'https://github.com/Vipersolowkey/guildspace-lab5'
LINK_BASE = ROOT
BLUE = colors.HexColor('#175cd3')
DARK = colors.HexColor('#14233b')
MUTED = colors.HexColor('#51627a')
FONT = Path('C:/Windows/Fonts')
for name, filename in [('Arial', 'arial.ttf'), ('Arial-Bold', 'arialbd.ttf'), ('Arial-Italic', 'ariali.ttf')]:
    pdfmetrics.registerFont(TTFont(name, str(FONT / filename)))
pdfmetrics.registerFontFamily('Arial', normal='Arial', bold='Arial-Bold', italic='Arial-Italic', boldItalic='Arial-Bold')
styles = getSampleStyleSheet()
styles.add(ParagraphStyle(name='BodyVI', fontName='Arial', fontSize=10, leading=14.8, spaceAfter=7, textColor=DARK))
styles.add(ParagraphStyle(name='SmallVI', parent=styles['BodyVI'], fontSize=8.4, leading=11.7, textColor=MUTED))
styles.add(ParagraphStyle(name='H1VI', parent=styles['BodyVI'], fontName='Arial-Bold', fontSize=20, leading=25, spaceBefore=10, spaceAfter=14, textColor=BLUE, keepWithNext=True))
styles.add(ParagraphStyle(name='H2VI', parent=styles['BodyVI'], fontName='Arial-Bold', fontSize=14, leading=19, spaceBefore=14, spaceAfter=9, keepWithNext=True))
styles.add(ParagraphStyle(name='H3VI', parent=styles['BodyVI'], fontName='Arial-Bold', fontSize=11.5, leading=16, spaceBefore=11, spaceAfter=7, keepWithNext=True))
styles.add(ParagraphStyle(name='CellVI', fontName='Arial', fontSize=8, leading=11.4, textColor=DARK, splitLongWords=True))
styles.add(ParagraphStyle(name='CellHeadVI', parent=styles['CellVI'], fontName='Arial-Bold', textColor=colors.white))
styles.add(ParagraphStyle(name='CodeVI', fontName='Courier', fontSize=8.3, leading=11.4, backColor=colors.HexColor('#f1f5fa'), borderPadding=8, spaceAfter=8))

def normalize(text):
    for mark in ['\u2011', '\u2013', '\u2014', '\u2212']:
        text = text.replace(mark, '-')
    return text

def inline(text):
    text = normalize(text)
    # Convert relative project links to usable GitHub URLs in the exported PDF.
    links = []
    def hold(match):
        label, target = match.group(1), match.group(2)
        if not target.startswith(('https://', 'http://', '#')):
            relative = (LINK_BASE / target).resolve().relative_to(ROOT).as_posix()
            if relative.startswith(('qa/artifacts/', 'reports/', 'test-results/', 'playwright-report/')):
                return escape(label) + ' (tệp local)'
            target = REPO + '/tree/main/' + relative
        links.append(f'<link href="{escape(target, quote=True)}" color="#175cd3">{escape(label)}</link>')
        return f'PDFLINKTOKEN{len(links)-1}END'
    text = re.sub(r'\[([^\]]+)\]\(([^)]+)\)', hold, text)
    text = escape(text)
    text = re.sub(r'\*\*(.+?)\*\*', r'<b>\1</b>', text)
    text = re.sub(r'`([^`]+)`', r'<font name="Arial-Bold">\1</font>', text)
    for index, value in enumerate(links):
        text = text.replace(f'PDFLINKTOKEN{index}END', value)
    return text

def para(text, style='BodyVI'):
    return Paragraph(inline(text), styles[style])

PAGE_W, PAGE_H = A4
WIDTH = PAGE_W - 88

def table(rows):
    count = len(rows[0])
    proportions = {2:[0.32,0.68],3:[0.23,0.38,0.39],4:[0.19,0.29,0.25,0.27]}.get(count,[1/count]*count)
    widths = [WIDTH*p for p in proportions]
    cells = [[para(cell, 'CellHeadVI' if row_index == 0 else 'CellVI') for cell in row] for row_index,row in enumerate(rows)]
    result = LongTable(cells, colWidths=widths, repeatRows=1, hAlign='LEFT')
    result.setStyle(TableStyle([
        ('BACKGROUND',(0,0),(-1,0),BLUE),('VALIGN',(0,0),(-1,-1),'TOP'),
        ('LEFTPADDING',(0,0),(-1,-1),7),('RIGHTPADDING',(0,0),(-1,-1),7),
        ('TOPPADDING',(0,0),(-1,-1),7),('BOTTOMPADDING',(0,0),(-1,-1),7),
        ('GRID',(0,0),(-1,-1),0.4,colors.HexColor('#d3dfec')),
        ('ROWBACKGROUNDS',(0,1),(-1,-1),[colors.HexColor('#f2f6fb'),colors.white]),
    ]))
    return [result,Spacer(1,10)]

def markdown(filename):
    global LINK_BASE
    LINK_BASE = filename.parent
    lines = filename.read_text(encoding='utf-8').splitlines()
    result=[]; buffer=[]; index=0
    def flush():
        if buffer:
            result.append(para(' '.join(buffer)))
            buffer.clear()
    while index < len(lines):
        line=lines[index].strip()
        if not line:
            flush(); index+=1; continue
        if line.startswith('```'):
            flush(); code=[]; index+=1
            while index<len(lines) and not lines[index].strip().startswith('```'):
                code.append(lines[index]); index+=1
            result.append(Paragraph('<br/>'.join(escape(normalize(c)).replace(' ','&#160;') for c in code),styles['CodeVI']))
            index+=1; continue
        if line.startswith('|'):
            flush(); rows=[]
            while index<len(lines) and lines[index].strip().startswith('|'):
                cells=[c.strip() for c in lines[index].strip().strip('|').split('|')]
                if not all(re.fullmatch(r':?-+:?',c.strip()) for c in cells):
                    rows.append(cells)
                index+=1
            if rows:
                if result and isinstance(result[-1], Paragraph): result[-1].keepWithNext = False
                result.extend(table(rows))
            continue
        heading=re.match(r'^(#{1,3})\s+(.+)',line)
        if heading:
            flush(); result.append(para(heading.group(2),f'H{len(heading.group(1))}VI')); index+=1; continue
        item=re.match(r'^(?:[-*]|\d+\.)\s+(.+)',line)
        if item:
            flush(); result.append(para('- '+item.group(1))); index+=1; continue
        buffer.append(line); index+=1
    flush(); return result

def decoration(canvas,doc,offset=0):
    width,height=doc.pagesize
    canvas.saveState()
    canvas.setFillColor(BLUE);canvas.rect(0,height-9,width,9,fill=1,stroke=0)
    canvas.setFont('Arial-Bold',8);canvas.setFillColor(MUTED)
    canvas.drawString(44,height-28,'GUILDSPACE  /  LAB 6')
    canvas.setStrokeColor(colors.HexColor('#d3dfec'));canvas.line(44,34,width-44,34)
    canvas.setFont('Arial',8);canvas.drawString(44,21,'Bản bàn giao 18/12/2026 - dữ liệu kiểm thử được ghi rõ')
    canvas.drawRightString(width-44,21,f'Trang {doc.page+offset}')
    canvas.restoreState()

story=[Spacer(1,46),para('GUILDSPACE','H1VI'),
    Paragraph('LAB 6',ParagraphStyle(name='CoverTitle',fontName='Arial-Bold',fontSize=40,leading=46,textColor=DARK,spaceAfter=14)),
    para('Báo cáo tổng hợp bài 1.1 - 3.2','H2VI'),
    para('Direct media upload · MCP server · Agent QA · AGENTS.md & CI · Kỹ năng nghề nghiệp'),
    Spacer(1,18),para('Ngày bàn giao: 18/12/2026'),
    para('Repository: [Vipersolowkey/guildspace-lab5]('+REPO+')'),
    para('Tham chiếu trao đổi: [Mở cuộc trò chuyện ChatGPT]('+CHAT+')'),
    para(CHAT,'SmallVI'),
    Spacer(1,15),para('Đã kiểm chứng local: cài sạch npm ci; typecheck, ESLint và build; 74 kiểm thử đạt.','H3VI'),
    para('Gồm 6 Vitest, 44 app contracts, 15 MCP/QA contracts, 4 MongoDB integration và 5 Playwright E2E.'),
    para('Ảnh phụ lục là ảnh chụp trình duyệt thật trên SPA và harness local. Các ảnh harness dùng Firebase/storage test doubles và mongod tạm; không phải minh chứng cloud production.','SmallVI'),
    Spacer(1,15),para('Nội dung','H2VI'),
    para('1. Bảng đối chiếu 6 bài và kết quả xác minh\n2. Hướng dẫn chạy, demo và minh chứng cần nộp\n3. Sáu nhóm kỹ năng, nguồn số liệu và lộ trình 4 tuần\n4. Phụ lục ảnh Evidence, Chat, Reels và media'),
    PageBreak()]
story.extend(markdown(ROOT/'docs/lab6-report.md'))
story.append(PageBreak())
story.extend(markdown(ROOT/'docs/career-skills.md'))
story.append(Spacer(1,12))
story.append(para('Ghi chú liên kết cuộc trò chuyện','H2VI'))
story.append(para('Link ChatGPT trên trang đầu do người dùng cung cấp để làm tham chiếu. Trang chia sẻ không trả nội dung văn bản trong phiên tạo báo cáo; tài liệu này không giả lập hoặc trích nguyên văn transcript.'))
main=TEMP/'main.pdf'
SimpleDocTemplate(str(main),pagesize=A4,rightMargin=44,leftMargin=44,topMargin=45,bottomMargin=48,title='Guildspace - Lab 6',author='Vipersolowkey').build(story,onFirstPage=decoration,onLaterPages=decoration)
main_count=len(PdfReader(main).pages)
manifest=json.loads((ROOT/'docs/evidence/web/manifest.json').read_text(encoding='utf-8'))
gallery=[]
LW,LH=landscape(A4)
for number,item in enumerate(manifest['screenshots'],1):
    if gallery: gallery.append(PageBreak())
    gallery.append(para(f'Ảnh {number}. '+item['caption'],'H3VI'))
    gallery.append(para('Chụp thật bằng Playwright Chromium, viewport 1366 x 960. '+('SPA local, nội dung mẫu.' if number<=4 else 'Component/API thật; auth và storage test doubles, MongoDB tạm.'),'SmallVI'))
    image=ROOT/'docs/evidence/web'/item['file']
    with PILImage.open(image) as bitmap: iw,ih=bitmap.size
    scale=min((LW-88)/iw,(LH-195)/ih)
    gallery.append(Image(str(image),width=iw*scale,height=ih*scale,hAlign='CENTER'))
    gallery.append(Spacer(1,6))
    gallery.append(para('File minh chứng: docs/evidence/web/'+item['file'],'SmallVI'))
images_pdf=TEMP/'screenshots.pdf'
SimpleDocTemplate(str(images_pdf),pagesize=landscape(A4),rightMargin=44,leftMargin=44,topMargin=43,bottomMargin=43).build(gallery,onFirstPage=lambda c,d:decoration(c,d,main_count),onLaterPages=lambda c,d:decoration(c,d,main_count))
writer=PdfWriter()
writer.append(str(main),outline_item='Báo cáo và nguồn số liệu')
writer.append(str(images_pdf),outline_item='Phụ lục ảnh web thật')
writer.add_metadata({'/Title':'Guildspace - Lab 6 | Báo cáo và minh chứng','/Author':'Vipersolowkey','/Subject':'Bài 1.1-3.2, ảnh web và liên kết cuộc trò chuyện'})
final=OUTPUT/'Guildspace-Lab6-Report.pdf'
with final.open('wb') as stream: writer.write(stream)
reader=PdfReader(final)
text='\n'.join(page.extract_text() or '' for page in reader.pages)
assert 'TypeScript' in text and '69,3%' in text and 'Chưa xác minh' in text
uris=[annotation.get_object().get('/A',{}).get('/URI') for page in reader.pages for annotation in page.get('/Annots',[])]
assert CHAT in uris, 'Missing clickable ChatGPT link'
assert len(reader.pages)>=10
print(json.dumps({'output':str(final),'pages':len(reader.pages),'bytes':final.stat().st_size,'screenshots':len(manifest['screenshots']),'chatLinkClickable':CHAT in uris},ensure_ascii=False))
