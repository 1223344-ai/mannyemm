import mammoth from 'mammoth';
import * as XLSX from 'xlsx';
import JSZip from 'jszip';

const MAX_EXTRACTED_CHARS = 30000;

function truncateExtracted(text: string): string {
  const cleaned = text.replace(/\r\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  if (cleaned.length <= MAX_EXTRACTED_CHARS) {
    return cleaned;
  }
  return `${cleaned.slice(0, MAX_EXTRACTED_CHARS)}\n\n[...текст документа частично сокращён из-за большого объёма...]`;
}

function decodeXmlEntities(raw: string): string {
  return raw
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)));
}

function extractExtension(filename: string): string {
  const idx = filename.lastIndexOf('.');
  return idx >= 0 ? filename.slice(idx + 1).toLowerCase() : '';
}

/**
 * Extracts readable text from Word (.docx), Excel (.xlsx/.xls/.csv),
 * PowerPoint (.pptx), and plain text documents strictly in memory.
 */
export async function extractDocumentText(
  filename: string,
  mimeType: string,
  base64Data: string,
): Promise<string> {
  const buffer = Buffer.from(base64Data, 'base64');
  const ext = extractExtension(filename);

  // Word (.docx)
  if (
    ext === 'docx' ||
    mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ) {
    const result = await mammoth.extractRawText({ buffer });
    return truncateExtracted(result.value || 'Документ Word не содержит читаемого текста.');
  }

  // Legacy Word (.doc) fallback: best-effort printable text note
  if (ext === 'doc' || mimeType === 'application/msword') {
    const raw = buffer.toString('utf8').replace(/[^\x20-\x7E\u0400-\u04FF\n\r\t]/g, ' ');
    const cleaned = raw.replace(/\s{3,}/g, ' ').trim();
    if (cleaned.length > 40) {
      return truncateExtracted(cleaned);
    }
    return 'Старый бинарный формат .doc. Для точного разбора лучше пересохранить файл как .docx или PDF.';
  }

  // Excel (.xlsx, .xls, .csv)
  if (
    ext === 'xlsx' ||
    ext === 'xls' ||
    ext === 'csv' ||
    mimeType === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' ||
    mimeType === 'application/vnd.ms-excel' ||
    mimeType === 'text/csv'
  ) {
    const workbook = XLSX.read(buffer, { type: 'buffer' });
    const sections: string[] = [];
    for (const sheetName of workbook.SheetNames.slice(0, 12)) {
      const sheet = workbook.Sheets[sheetName];
      const csv = XLSX.utils.sheet_to_csv(sheet).trim();
      if (csv) {
        sections.push(`### Лист: ${sheetName}\n${csv}`);
      }
    }
    return truncateExtracted(sections.join('\n\n') || 'Таблица не содержит данных.');
  }

  // PowerPoint (.pptx)
  if (
    ext === 'pptx' ||
    mimeType === 'application/vnd.openxmlformats-officedocument.presentationml.presentation'
  ) {
    const zip = await JSZip.loadAsync(buffer);
    const slideFiles = Object.keys(zip.files)
      .filter((name) => /^ppt\/slides\/slide\d+\.xml$/i.test(name))
      .sort((a, b) => {
        const na = Number(a.match(/slide(\d+)\.xml/i)?.[1] || 0);
        const nb = Number(b.match(/slide(\d+)\.xml/i)?.[1] || 0);
        return na - nb;
      });

    const slidesText: string[] = [];
    for (const slidePath of slideFiles.slice(0, 60)) {
      const xml = await zip.files[slidePath].async('string');
      const slideNum = slidePath.match(/slide(\d+)\.xml/i)?.[1] || '?';
      const paragraphs = xml.split(/<\/a:p>/i);
      const lines: string[] = [];
      for (const p of paragraphs) {
        const matches = [...p.matchAll(/<a:t[^>]*>([\s\S]*?)<\/a:t>/gi)];
        const line = matches.map((m) => decodeXmlEntities(m[1])).join('').trim();
        if (line) lines.push(line);
      }
      if (lines.length > 0) {
        slidesText.push(`### Слайд ${slideNum}\n${lines.join('\n')}`);
      }
    }
    return truncateExtracted(slidesText.join('\n\n') || 'Презентация не содержит текстовых слайдов.');
  }

  // Plain text, markdown, json, code files
  return truncateExtracted(buffer.toString('utf8'));
}
