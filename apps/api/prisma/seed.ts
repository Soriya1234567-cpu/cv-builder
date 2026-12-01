import { PrismaClient, UserRole } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const categories = [
    { slug: 'professional', nameEn: 'Professional', nameKm: 'វិជ្ជាជីវៈ', sortOrder: 1 },
    { slug: 'modern', nameEn: 'Modern', nameKm: 'ទំនើប', sortOrder: 2 },
    { slug: 'minimal', nameEn: 'Minimal', nameKm: 'សាមញ្ញ', sortOrder: 3 },
    { slug: 'creative', nameEn: 'Creative', nameKm: 'ច្នៃប្រឌិត', sortOrder: 4 },
    { slug: 'academic', nameEn: 'Academic', nameKm: 'សិក្សាធិការ', sortOrder: 5 },
    { slug: 'executive', nameEn: 'Executive', nameKm: 'ថ្នាក់ដឹកនាំ', sortOrder: 6 },
    { slug: 'fresh-graduate', nameEn: 'Fresh Graduate', nameKm: 'និស្សិតទើបបញ្ចប់ការសិក្សា', sortOrder: 7 },
    { slug: 'tech', nameEn: 'Tech / Engineering', nameKm: 'បច្ចេកវិទ្យា', sortOrder: 8 },
  ];

  for (const cat of categories) {
    await prisma.templateCategory.upsert({
      where: { slug: cat.slug },
      update: { nameEn: cat.nameEn, nameKm: cat.nameKm, sortOrder: cat.sortOrder },
      create: cat,
    });
  }

  const tags = [
    { slug: 'ats-friendly', nameEn: 'ATS Friendly', nameKm: 'ត្រូវតាមប្រព័ន្ធ ATS' },
    { slug: 'khmer-ready', nameEn: 'Khmer Ready', nameKm: 'គាំទ្រអក្សរខ្មែរ' },
    { slug: 'single-column', nameEn: 'Single Column', nameKm: 'ជួរឈរតែមួយ' },
    { slug: 'two-column', nameEn: 'Two Column', nameKm: 'ជួរឈរពីរ' },
    { slug: 'with-photo', nameEn: 'With Photo', nameKm: 'មានរូបថត' },
  ];

  for (const tag of tags) {
    await prisma.templateTag.upsert({
      where: { slug: tag.slug },
      update: { nameEn: tag.nameEn, nameKm: tag.nameKm },
      create: tag,
    });
  }

  // Baseline dev user (passwordHash null; dev auth tests or local login seed can set a hash via auth service)
  await prisma.user.upsert({
    where: { email: 'dev@cvbuilder.local' },
    update: {},
    create: {
      email: 'dev@cvbuilder.local',
      role: UserRole.USER,
      emailVerifiedAt: new Date(),
      profile: {
        create: {
          fullName: 'Dev User',
          email: 'dev@cvbuilder.local',
          preferredLocale: 'en',
        },
      },
    },
  });

  // Baseline starter template so builder & preview work out of the box
  const professionalCat = await prisma.templateCategory.findUnique({
    where: { slug: 'professional' },
  });

  const starterTemplate = await prisma.template.upsert({
    where: { slug: 'classic-clean' },
    update: {},
    create: {
      slug: 'classic-clean',
      nameEn: 'Classic Clean',
      nameKm: 'បុរាណស្អាត',
      descriptionEn: 'Clean single-column A4 template supporting English and Khmer.',
      categoryId: professionalCat?.id,
      isPremium: false,
      isPublished: true,
      supportsKhmer: true,
      sortOrder: 1,
      versions: {
        create: {
          version: '1.0.0',
          schemaVersion: '1.0',
          engineKey: 'classic-clean-v1',
          isActive: true,
          publishedAt: new Date(),
          layoutConfig: {
            columns: 1,
            pageSize: 'A4',
            fonts: { en: 'Inter', km: 'Noto Sans Khmer' },
          },
        },
      },
    },
  });

  console.log('Seeded categories, tags, dev user, and starter template:', starterTemplate.slug);
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
