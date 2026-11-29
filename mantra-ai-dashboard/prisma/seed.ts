import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  await prisma.botConfig.upsert({
    where: { id: 'default' },
    update: {},
    create: {
      id: 'default',
      displayName: 'Asisten MantraSkill',
      persona:
        'Kamu adalah asisten penjualan ramah untuk MantraSkill. Jawab singkat dalam Bahasa Indonesia. Jika tidak tahu jawaban, arahkan ke tim manusia.',
      greeting: 'Halo! Ada yang bisa dibantu seputar MantraSkill?',
      outsideHoursReply:
        'Terima kasih sudah menghubungi kami. Tim aktif pukul 09:00–21:00 WIB.',
      fallbackReply: 'Saya perlu cek ke tim dulu. Mohon tunggu sebentar ya.',
      automationMode: 'auto',
      automationDelaySec: 30,
      providerId: 'openai',
      providerModel: 'gpt-4o-mini',
      personaPreset: 'sales',
      memoryMode: 'hybrid',
      maxHistoryMessages: 8,
      maxRagChunks: 3,
      maxOutputTokens: 300,
      episodicEnabled: true,
      tokenBudgetDaily: 50000,
    },
  });

  const triggerCount = await prisma.keywordTrigger.count();
  if (triggerCount === 0) {
    await prisma.keywordTrigger.createMany({
      data: [
        {
          name: 'Handoff human',
          keywords: ['human', 'cs', 'orang', 'admin'],
          action: 'handoff',
          priority: 100,
        },
        {
          name: 'Tanya harga',
          keywords: ['harga', 'price', 'berapa'],
          action: 'auto_reply',
          replyTemplate:
            'Terima kasih! Tim kami akan kirim detail harga segera. Boleh sebutkan paket yang Anda minati?',
          priority: 50,
        },
      ],
    });
  }
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
