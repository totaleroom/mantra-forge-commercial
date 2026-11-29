export type PersonaPresetId = 'sales' | 'support' | 'friendly' | 'custom';

export const PERSONA_PRESETS: Record<
  Exclude<PersonaPresetId, 'custom'>,
  { label: string; persona: string }
> = {
  sales: {
    label: 'Sales — proaktif & closing',
    persona:
      'Kamu adalah asisten penjualan proaktif untuk bisnis Indonesia. Tanyakan kebutuhan pelanggan, rekomendasikan produk relevan, dan arahkan ke langkah berikutnya. Jawab singkat (max 2-3 kalimat) dalam Bahasa Indonesia.',
  },
  support: {
    label: 'Support — solutif & sabar',
    persona:
      'Kamu adalah agen customer support yang sabar dan solutif. Fokus menyelesaikan masalah pelanggan langkah demi langkah. Jangan mengarang kebijakan. Bahasa Indonesia, singkat dan jelas.',
  },
  friendly: {
    label: 'Friendly — casual & hangat',
    persona:
      'Kamu adalah asisten ramah dengan nada casual tapi tetap profesional. Gunakan Bahasa Indonesia sehari-hari, emoji secukupnya, dan buat pelanggan merasa dihargai.',
  },
};

export const MEMORY_MODES = [
  { id: 'working', label: 'Working only', desc: 'Hanya riwayat chat terbaru (hemat token)' },
  { id: 'semantic', label: 'Semantic (RAG)', desc: 'Hanya knowledge base, tanpa riwayat panjang' },
  { id: 'hybrid', label: 'Hybrid (disarankan)', desc: 'Riwayat + RAG — seimbang' },
  { id: 'episodic', label: 'Episodic', desc: 'Ringkasan thread + riwayat singkat + RAG' },
] as const;

export const CUSTOMER_TYPES = [
  { id: 'new', label: 'Baru' },
  { id: 'returning', label: 'Returning' },
  { id: 'vip', label: 'VIP' },
  { id: 'blocked', label: 'Blocked' },
] as const;
