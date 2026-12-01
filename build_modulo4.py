import asyncio
import html
import json
import re
import subprocess
from pathlib import Path

import imageio_ffmpeg
from mutagen.mp3 import MP3
FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()
import edge_tts
import fitz
from docx import Document
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer

ROOT = Path('modulo4')
SOURCES = ROOT / 'fuentes'
READINGS = [
    ('intro', 1, 'Introducción a la cultura científica', 2, False),
    ('glosario-cultura', 1, 'Glosario de cultura científica', 1, False),
    ('albornoz', 1, 'Cultura científica para los ciudadanos y cultura ciudadana para los científicos', 0, True),
    ('cerezo', 1, 'Participación ciudadana y cultura científica', 0, True),
    ('callon', 1, 'La participación de las asociaciones de pacientes en la investigación', 0, False),
    ('innovacion', 2, 'El concepto de innovación', 0, False),
    ('sistemas', 2, 'Sistemas de innovación', 0, False),
    ('glosario-politica', 3, 'Glosario de política científica', 0, False),
]


def make_pdf(name):
    target = SOURCES / (name + '.pdf')
    if target.exists():
        return target
    if name == 'glosario-politica':
        document = Document(SOURCES / (name + '.docx'))
        paragraphs = [p.text for p in document.paragraphs if p.text.strip()]
        for table in document.tables:
            paragraphs.extend(' — '.join(c.text for c in row.cells) for row in table.rows)
    else:
        paragraphs = (SOURCES / (name + '.txt')).read_text(encoding='utf-8-sig').split('\n\n')
    styles = getSampleStyleSheet()
    story = []
    for text in paragraphs:
        story.extend([Paragraph(html.escape(text).replace('\n', '<br/>'), styles['BodyText']), Spacer(1, 7)])
    SimpleDocTemplate(str(target)).build(story)
    return target


def clean(text):
    text = re.sub(r'(\w)[-\u00ad]\s*\n\s*(\w)', r'\1\2', text)
    lines = []
    for line in text.splitlines():
        line = line.strip()
        if not line or re.fullmatch(r'\d+', line) or re.fullmatch(r'Página\s+\d+\s+de\s+\d+', line, re.I):
            continue
        if re.search(r'ISSN|Licencia Creative Commons|Consejo Superior de Investigaciones|Revista Luciérnaga|Año 6, Edición|ARBOR CLXXXI|Universidades coordinadoras', line, re.I):
            continue
        if re.fullmatch(r'Herramientas conceptuales y metodológicas|Máster en Estudios de la Ciencia, la Tecnología y la Innovación', line, re.I):
            continue
        line = re.sub(r'https?://\S+', '', line).strip()
        lines.append(line)
    return re.sub(r'\s+', ' ', ' '.join(lines)).strip()


def extract(name, skip, columns):
    pdf = make_pdf(name)
    document = fitz.open(pdf)
    assert len(document) > skip, f'Invalid or truncated PDF: {pdf}'
    segments = []
    for number in range(skip, len(document)):
        page = document[number]
        if columns:
            # OCR respects the reading order of the two-column journal articles.
            image_path = ROOT / (name + '-ocr.png')
            clips = [page.rect]
            if name == 'cerezo' and number:
                # The journal puts its vertical running title on alternating margins.
                left, right = (78, 589) if number % 2 else (9, 522)
                clips = [fitz.Rect(left, 92, right, 730)]
                if number == 4:
                    # On this page both short columns sit above two full-width figures.
                    clips = [fitz.Rect(10, 100, 255, 164), fitz.Rect(258, 100, 517, 164),
                             fitz.Rect(10, 170, 517, 725)]
            blocks = []
            for clip in clips:
                page.get_pixmap(matrix=fitz.Matrix(2.5, 2.5), clip=clip).save(image_path)
                result = subprocess.run(['tesseract', str(image_path), 'stdout', '-l', 'spa', '--psm', '3'], capture_output=True, text=True, check=True)
                blocks.extend(result.stdout.split('\n\n'))
            image_path.unlink()
        else:
            blocks = [b[4] for b in page.get_text('blocks', sort=True) if b[6] == 0]
        for block in blocks:
            text = clean(block)
            if not text or len(text) < 4:
                continue
            # Keep the complete reading, including its references, for traceability.
            sentences = re.split(r'(?<=[.!?])\s+', text)
            current = ''
            for sentence in sentences:
                if len(current) + len(sentence) > 2200 and current:
                    segments.append({'page': number + 1, 'text': current})
                    current = ''
                current = (current + ' ' + sentence).strip()
            if current:
                segments.append({'page': number + 1, 'text': current})
    assert segments, name
    return len(document), segments


async def synthesize_segment(text, target):
    marks = []
    for attempt in range(4):
        try:
            marks = []
            with target.open('wb') as audio:
                communication = edge_tts.Communicate(text, 'es-ES-ElviraNeural', rate='+0%', boundary='WordBoundary')
                async for chunk in communication.stream():
                    if chunk['type'] == 'audio':
                        audio.write(chunk['data'])
                    elif chunk['type'] == 'WordBoundary':
                        marks.append({'offset': chunk['offset'] / 10000, 'text': chunk['text']})
            assert target.stat().st_size > 1000
            return marks
        except Exception:
            if attempt == 3:
                raise
            await asyncio.sleep(3 * (attempt + 1))


async def main():
    readings = []
    manifest = ROOT / 'lecturas.json'
    if manifest.exists():
        existing = json.loads(manifest.read_text(encoding='utf-8'))
        readings = existing['readings'] if existing.get('audioVersion') == 2 else []
    for index, (name, unit, title, skip, columns) in enumerate(READINGS):
        if any(r['id'] == name and (name != 'cerezo' or r.get('textVersion') == 3) for r in readings) and (ROOT / (name + '.mp3')).exists():
            continue
        pages, segments = extract(name, skip, columns)
        (ROOT / (name + '.txt')).write_text('\n\n'.join(s['text'] for s in segments), encoding='utf-8')
        print(f'{name}: {pages} pages, {len(segments)} segments, {sum(len(s["text"]) for s in segments)} characters', flush=True)
        parts = ROOT / ('parts-' + name)
        parts.mkdir(exist_ok=True)
        semaphore = asyncio.Semaphore(4)

        async def generate_part(position, segment):
            async with semaphore:
                return await synthesize_segment(segment['text'], parts / f'{position:04d}.mp3')

        all_marks = await asyncio.gather(*(generate_part(i, segment) for i, segment in enumerate(segments)))
        elapsed = 0
        for position, segment in enumerate(segments):
            target = parts / f'{position:04d}.mp3'
            marks = all_marks[position]
            duration = MP3(str(target)).info.length
            segment.update(start=round(elapsed, 6), end=round(elapsed + duration, 6))
            words = segment['text'].split()
            if len(marks) == len(words):
                segment['wordStartsMs'] = [min(round(m['offset']), int(duration * 1000) - 1) for m in marks]
            elapsed += duration
        listing = parts / 'concat.txt'
        listing.write_text('\n'.join("file '" + p.name + "'" for p in sorted(parts.glob('*.mp3'))), encoding='utf-8')
        output = ROOT / (name + '.mp3')
        subprocess.run([FFMPEG, '-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', str(listing), '-c', 'copy', str(output)], check=True)
        subprocess.run([FFMPEG, '-v', 'error', '-xerror', '-i', str(output), '-f', 'null', '-'], check=True)
        readings = [r for r in readings if r['id'] != name]
        readings.append({'textVersion': 3 if name == 'cerezo' else 2, 'id': name, 'numero': index + 12, 'unit': unit, 'title': title, 'pages': pages, 'segments': segments, 'tamano_mb': round(output.stat().st_size / 1048576, 1)})
        readings.sort(key=lambda r: r['numero'])
        (ROOT / 'lecturas.json').write_text(json.dumps({'format': 'muecti-hcm-v1', 'audioVersion': 2, 'readings': readings}, ensure_ascii=False), encoding='utf-8')
        subprocess.run(['git', 'add', str(ROOT / (name + '.mp3')), str(ROOT / (name + '.txt')), str(ROOT / 'lecturas.json'), str(SOURCES / (name + '.pdf'))], check=True)
        subprocess.run(['git', 'commit', '-m', 'Generate and validate module 4 audio: ' + name], check=True)
        subprocess.run(['git', 'push', 'origin', 'HEAD:codex/modulo4-verificacion'], check=True)
        print('COMPLETED ' + name, flush=True)


if __name__ == '__main__':
    asyncio.run(main())