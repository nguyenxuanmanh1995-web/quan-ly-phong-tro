export const KEY_STORE = 'gemini-key';
export interface MeterResult { reading: number | null; clarity: 'clear' | 'blurry' | 'unreadable'; }

/** Thu nhỏ ảnh còn tối đa 1024px, trả về data URL JPEG */
export function compressImage(file: File, max = 1024): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      const g = c.getContext('2d')!;
      g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
      g.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Không mở được ảnh này.')); };
    img.src = url;
  });
}

/** Tự thử lần lượt; sai key thì dừng ngay */
async function askGemini(image: string, prompt: string, _model: string) {
  let last: unknown;
  for (const model of ['gemini-flash-latest', 'gemini-flash-lite-latest', 'gemini-flash-latest']) {
    try { return await callGemini(image, prompt, model); }
    catch (e) {
      if (/Chưa có|lỗi (400|401|403)/.test((e as Error).message)) throw e;
      last = e;
      await new Promise((r) => setTimeout(r, 2000));
    }
  }
  throw last;
}

async function callGemini(image: string, prompt: string, model: string) {
  const key = localStorage.getItem(KEY_STORE);
  if (!key) throw new Error('Chưa có Gemini API Key.');
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), 45000);
  try {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST', signal: stop.signal,
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }, { inline_data: { mime_type: 'image/jpeg', data: image.split(',')[1] } }] }],
        generationConfig: { responseMimeType: 'application/json' },
      }),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(`Gemini báo lỗi ${res.status}: ${json.error?.message ?? 'không rõ'}`);
    const text: string = json.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? '').join('') ?? '';
    return JSON.parse(text.replace(/```json|```/g, '').trim());
  } catch (e) {
    if (stop.signal.aborted) throw new Error('Mạng chậm quá. Bạn thử lại hoặc gõ tay.');
    if (e instanceof TypeError) throw new Error('Không kết nối được. Kiểm tra mạng hoặc gõ tay.');
    if (e instanceof SyntaxError) throw new Error('AI trả lời không đọc được. Thử chụp lại.');
    throw e;
  } finally { clearTimeout(timer); }
}

const valid = (v: unknown) => (typeof v === 'number' && v >= 0 ? v : null);

export async function readMeter(image: string, kind: 'điện' | 'nước', model: string): Promise<MeterResult> {
  const out = await askGemini(image, `Đây là ảnh đồng hồ ${kind}. Đọc chỉ số ở phần số chính, bỏ qua các chữ số màu đỏ (phần lẻ) và số sê-ri. Không đoán. Chỉ trả về JSON: {"reading": number hoặc null, "clarity": "clear" | "blurry" | "unreadable"}`, model);
  return { reading: valid(out.reading), clarity: out.clarity ?? 'blurry' };
}

export interface SheetRow { room: string; electric: number | null; water: number | null; }

export async function readSheet(image: string, rooms: string[], model: string): Promise<SheetRow[]> {
  const out = await askGemini(image, `Đây là tờ giấy viết tay ghi chỉ số điện và nước mới của các phòng trọ. Danh sách phòng: ${rooms.join(', ')}. Trên giấy có thể viết tắt tên phòng (ví dụ "1" hoặc "P1" là "Phòng 1"). Ghép đúng theo phòng ghi trên giấy, không ghép theo thứ tự dòng. Số nào thiếu, mờ, bị gạch sửa hoặc không chắc thì trả null, không đoán. Chỉ trả về JSON: {"rows": [{"room": string (đúng như trong danh sách), "electric": number hoặc null, "water": number hoặc null}]}`, model);
  return (Array.isArray(out.rows) ? out.rows : []).map((r: SheetRow) => ({ room: r.room, electric: valid(r.electric), water: valid(r.water) }));
}
