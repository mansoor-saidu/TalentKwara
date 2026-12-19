import { AppError } from "./http";
export async function extractDocument(file: File) {
  if (file.size > 8 * 1024 * 1024) throw new AppError("Choose a CV smaller than 8 MB.", 413);
  const buffer = Buffer.from(await file.arrayBuffer());
  const name = file.name.toLowerCase();
  if (name.endsWith(".pdf") && buffer.subarray(0, 5).toString() === "%PDF-") {
    try {
      const { PDFParse } = await import("pdf-parse");
      const parser = new PDFParse({ data: new Uint8Array(buffer) });
      try { const result = await parser.getText(); if (result.text.trim().length < 30) throw new AppError("This PDF has little readable text. Try a text-based PDF, DOCX, or paste your CV text. Scanned CVs can be read when a vision model is connected.", 422, "UNREADABLE_DOCUMENT"); return result.text; }
      finally { await parser.destroy(); }
    } catch (e) { if (e instanceof AppError) throw e; throw new AppError("This PDF could not be read. It may be password protected or damaged. Try an unlocked file or paste its text.", 422, "UNREADABLE_DOCUMENT"); }
  }
  if (name.endsWith(".docx") && buffer.subarray(0, 2).toString() === "PK") {
    try { const mammoth = await import("mammoth"); const r = await mammoth.extractRawText({ buffer }); if (r.value.length > 100000) throw new AppError("The document is too long. Upload only your CV.", 413); return r.value; }
    catch (e) { if (e instanceof AppError) throw e; throw new AppError("This DOCX could not be read. Try another file or paste the text.", 422); }
  }
  if (name.endsWith(".txt")) return buffer.toString("utf8");
  throw new AppError("Upload a PDF, DOCX or TXT file. The file content must match its extension.", 415);
}
