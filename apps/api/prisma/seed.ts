import { randomBytes, scrypt as scryptCallback } from 'node:crypto';
import { promisify } from 'node:util';
import { PrismaClient, UserRole } from '@prisma/client';

const scrypt = promisify(scryptCallback);
const prisma = new PrismaClient();

async function hashOptionalPassword(password?: string): Promise<string | null> {
  if (!password) return null;
  const salt = randomBytes(16).toString('hex');
  const derived = (await scrypt(password, salt, 64)) as Buffer;
  return `scrypt$${salt}$${derived.toString('hex')}`;
}

interface SeedTemplateDef {
  slug: string;
  nameEn: string;
  nameKm: string;
  descriptionEn: string;
  descriptionKm: string;
  categorySlug: string;
  industry: string;
  jobLevel: 'student' | 'entry' | 'mid' | 'senior' | 'executive' | 'all';
  style: string;
  columns: 1 | 2;
  recommendedPages: 1 | 2;
  isAtsFriendly: boolean;
  supportsPhoto: boolean;
  isPremium: boolean;
  supportsKhmer: boolean;
  supportsEnglish: boolean;
  primaryColor: string;
  accentColor: string;
}

const CATEGORIES = [
  { slug: 'corporate', nameEn: 'Corporate', nameKm: 'សាជីវកម្ម', sortOrder: 1 },
  { slug: 'modern', nameEn: 'Modern', nameKm: 'ទំនើប', sortOrder: 2 },
  { slug: 'fresh-graduate', nameEn: 'Fresh Graduate', nameKm: 'និស្សិតទើបបញ្ចប់ការសិក្សា', sortOrder: 3 },
  { slug: 'creative', nameEn: 'Creative', nameKm: 'ច្នៃប្រឌិត', sortOrder: 4 },
  { slug: 'student', nameEn: 'Student', nameKm: 'និស្សិត', sortOrder: 5 },
  { slug: 'hospitality', nameEn: 'Hospitality', nameKm: 'បដិសណ្ឋារកិច្ច', sortOrder: 6 },
];

const TAGS = [
  { slug: 'ats-friendly', nameEn: 'ATS Friendly', nameKm: 'ត្រូវតាមប្រព័ន្ធ ATS' },
  { slug: 'khmer-ready', nameEn: 'Khmer Ready', nameKm: 'គាំទ្រអក្សរខ្មែរ' },
  { slug: 'english', nameEn: 'English', nameKm: 'ភាសាអង់គ្លេស' },
  { slug: 'two-column', nameEn: 'Two Column', nameKm: 'ជួរឈរពីរ' },
  { slug: 'with-photo', nameEn: 'With Photo', nameKm: 'មានរូបថត' },
  { slug: 'one-page', nameEn: 'One Page', nameKm: 'មួយទំព័រ' },
  { slug: 'two-page', nameEn: 'Two Page', nameKm: 'ពីរទំព័រ' },
];

// Keep only the 6 user-uploaded template styles
const TEMPLATES: SeedTemplateDef[] = [
  {
    slug: 'corporate-navy',
    nameEn: 'Corporate Navy',
    nameKm: 'សាជីវកម្មពណ៌ទឹកប៊ិច',
    descriptionEn: 'Two-column enterprise profile highlighting leadership metrics and skills.',
    descriptionKm: 'គំរូសាជីវកម្មជួរឈរពីរ បង្ហាញសមិទ្ធផល និងជំនាញច្បាស់។',
    categorySlug: 'corporate',
    industry: 'corporate',
    jobLevel: 'senior',
    style: 'corporate',
    columns: 2,
    recommendedPages: 2,
    isAtsFriendly: true,
    supportsPhoto: true,
    isPremium: false,
    supportsKhmer: true,
    supportsEnglish: true,
    primaryColor: '#163853',
    accentColor: '#3b82f6',
  },
  {
    slug: 'phnom-penh-modern',
    nameEn: 'Phnom Penh Modern',
    nameKm: 'ភ្នំពេញទំនើប',
    descriptionEn: 'Balanced two-column modern layout with subtle accent sidebar and photo support.',
    descriptionKm: 'ប្លង់ទំនើបជួរឈរពីរ និងមានកន្លែងដាក់រូបថត។',
    categorySlug: 'modern',
    industry: 'general',
    jobLevel: 'mid',
    style: 'modern',
    columns: 2,
    recommendedPages: 1,
    isAtsFriendly: true,
    supportsPhoto: true,
    isPremium: false,
    supportsKhmer: true,
    supportsEnglish: true,
    primaryColor: '#2a3441',
    accentColor: '#0ea5e9',
  },
  {
    slug: 'first-career-grid',
    nameEn: 'First Career Grid',
    nameKm: 'ជំហានអាជីពដំបូង',
    descriptionEn: 'Two-column graduate template pairing education timeline with key skills.',
    descriptionKm: 'គំរូជួរឈរពីរសម្រាប់អ្នករកការងារដំបូង។',
    categorySlug: 'fresh-graduate',
    industry: 'general',
    jobLevel: 'entry',
    style: 'professional',
    columns: 2,
    recommendedPages: 1,
    isAtsFriendly: true,
    supportsPhoto: true,
    isPremium: false,
    supportsKhmer: true,
    supportsEnglish: true,
    primaryColor: '#12314a',
    accentColor: '#2563eb',
  },
  {
    slug: 'chaktomuk-creative',
    nameEn: 'Chaktomuk Creative',
    nameKm: 'ចតុមុខច្នៃប្រឌិត',
    descriptionEn: 'Vibrant two-column creative layout with featured portfolio and photo block.',
    descriptionKm: 'គំរូច្នៃប្រឌិតជួរឈរពីរ បង្ហាញស្នាដៃ និងរូបថតលេចធ្លោ។',
    categorySlug: 'creative',
    industry: 'marketing',
    jobLevel: 'mid',
    style: 'creative',
    columns: 2,
    recommendedPages: 1,
    isAtsFriendly: false,
    supportsPhoto: true,
    isPremium: false,
    supportsKhmer: true,
    supportsEnglish: true,
    primaryColor: '#111111',
    accentColor: '#facc15',
  },
  {
    slug: 'intern-spotlight',
    nameEn: 'Intern Spotlight',
    nameKm: 'កម្មសិក្សាការីឆ្នើម',
    descriptionEn: 'Two-column student CV highlighting coursework, projects, and volunteering.',
    descriptionKm: 'គំរូជួរឈរពីរសម្រាប់និស្សិត បង្ហាញគម្រោង និងការងារស្ម័គ្រចិត្ត។',
    categorySlug: 'student',
    industry: 'general',
    jobLevel: 'student',
    style: 'modern',
    columns: 2,
    recommendedPages: 1,
    isAtsFriendly: true,
    supportsPhoto: true,
    isPremium: false,
    supportsKhmer: true,
    supportsEnglish: true,
    primaryColor: '#1b3140',
    accentColor: '#14b8a6',
  },
  {
    slug: 'hospitality-welcome',
    nameEn: 'Hospitality Welcome',
    nameKm: 'បដិសណ្ឋារកិច្ច និងទេសចរណ៍',
    descriptionEn: 'Warm two-column resume highlighting languages, service, and guest experience.',
    descriptionKm: 'គំរូជួរឈរពីរសម្រាប់សណ្ឋាគារ ភោជនីយដ្ឋាន និងទេសចរណ៍។',
    categorySlug: 'hospitality',
    industry: 'hospitality',
    jobLevel: 'entry',
    style: 'modern',
    columns: 2,
    recommendedPages: 1,
    isAtsFriendly: false,
    supportsPhoto: true,
    isPremium: false,
    supportsKhmer: true,
    supportsEnglish: true,
    primaryColor: '#5c3138',
    accentColor: '#9d4e56',
  },
];

function computeTagSlugs(tpl: SeedTemplateDef): string[] {
  const result = ['khmer-ready', 'english'];
  if (tpl.isAtsFriendly) result.push('ats-friendly');
  result.push('two-column');
  if (tpl.supportsPhoto) result.push('with-photo');
  result.push(tpl.recommendedPages === 2 ? 'two-page' : 'one-page');
  return result;
}

async function main() {
  const keptSlugs = TEMPLATES.map((t) => t.slug);
  const keptCategorySlugs = CATEGORIES.map((c) => c.slug);

  // Remove unnecessary legacy templates & unused categories cleanly
  const deletedTemplates = await prisma.template.deleteMany({
    where: { slug: { notIn: keptSlugs } },
  });
  await prisma.templateCategory.deleteMany({
    where: { slug: { notIn: keptCategorySlugs } },
  });

  const categoryBySlug = new Map<string, string>();
  for (const cat of CATEGORIES) {
    const saved = await prisma.templateCategory.upsert({
      where: { slug: cat.slug },
      update: { nameEn: cat.nameEn, nameKm: cat.nameKm, sortOrder: cat.sortOrder },
      create: cat,
    });
    categoryBySlug.set(cat.slug, saved.id);
  }

  const tagBySlug = new Map<string, string>();
  for (const tag of TAGS) {
    const saved = await prisma.templateTag.upsert({
      where: { slug: tag.slug },
      update: { nameEn: tag.nameEn, nameKm: tag.nameKm },
      create: tag,
    });
    tagBySlug.set(tag.slug, saved.id);
  }

  const devPasswordHash = await hashOptionalPassword(process.env.SEED_DEV_PASSWORD);
  await prisma.user.upsert({
    where: { email: 'dev@cvbuilder.local' },
    update: devPasswordHash ? { passwordHash: devPasswordHash } : {},
    create: {
      email: 'dev@cvbuilder.local',
      passwordHash: devPasswordHash,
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

  // Optional ADMIN seed account (set SEED_ADMIN_PASSWORD in env for local manual QA; never hardcoded)
  const adminPasswordHash = await hashOptionalPassword(process.env.SEED_ADMIN_PASSWORD);
  await prisma.user.upsert({
    where: { email: 'admin@cvbuilder.local' },
    update: adminPasswordHash ? { passwordHash: adminPasswordHash } : {},
    create: {
      email: 'admin@cvbuilder.local',
      passwordHash: adminPasswordHash,
      role: UserRole.ADMIN,
      emailVerifiedAt: new Date(),
      profile: {
        create: {
          fullName: 'Platform Admin',
          email: 'admin@cvbuilder.local',
          preferredLocale: 'en',
        },
      },
    },
  });

  for (let idx = 0; idx < TEMPLATES.length; idx += 1) {
    const tpl = TEMPLATES[idx];
    const categoryId = categoryBySlug.get(tpl.categorySlug) ?? null;
    const tagConnect = computeTagSlugs(tpl)
      .map((slug) => tagBySlug.get(slug))
      .filter((id): id is string => Boolean(id))
      .map((id) => ({ id }));

    const savedTemplate = await prisma.template.upsert({
      where: { slug: tpl.slug },
      update: {
        nameEn: tpl.nameEn,
        nameKm: tpl.nameKm,
        descriptionEn: tpl.descriptionEn,
        descriptionKm: tpl.descriptionKm,
        categoryId,
        industry: tpl.industry,
        jobLevel: tpl.jobLevel,
        style: tpl.style,
        columns: tpl.columns,
        recommendedPages: tpl.recommendedPages,
        isAtsFriendly: tpl.isAtsFriendly,
        supportsPhoto: tpl.supportsPhoto,
        supportsEnglish: tpl.supportsEnglish,
        supportsKhmer: tpl.supportsKhmer,
        isPremium: tpl.isPremium,
        priceCents: 0,
        isPublished: true,
        sortOrder: idx + 1,
        tags: { set: tagConnect },
      },
      create: {
        slug: tpl.slug,
        nameEn: tpl.nameEn,
        nameKm: tpl.nameKm,
        descriptionEn: tpl.descriptionEn,
        descriptionKm: tpl.descriptionKm,
        categoryId,
        industry: tpl.industry,
        jobLevel: tpl.jobLevel,
        style: tpl.style,
        columns: tpl.columns,
        recommendedPages: tpl.recommendedPages,
        isAtsFriendly: tpl.isAtsFriendly,
        supportsPhoto: tpl.supportsPhoto,
        supportsEnglish: tpl.supportsEnglish,
        supportsKhmer: tpl.supportsKhmer,
        isPremium: tpl.isPremium,
        priceCents: 0,
        isPublished: true,
        sortOrder: idx + 1,
        tags: { connect: tagConnect },
      },
    });

    await prisma.templateVersion.upsert({
      where: {
        templateId_version: {
          templateId: savedTemplate.id,
          version: '1.0.0',
        },
      },
      update: {
        engineKey: tpl.slug,
        isActive: true,
        layoutConfig: {
          columns: tpl.columns,
          pageSize: 'A4',
          recommendedPages: tpl.recommendedPages,
          supportsPhoto: tpl.supportsPhoto,
          colors: { primary: tpl.primaryColor, accent: tpl.accentColor },
          fonts: { en: 'Inter', km: 'Noto Sans Khmer' },
        },
      },
      create: {
        templateId: savedTemplate.id,
        version: '1.0.0',
        schemaVersion: '1.0',
        engineKey: tpl.slug,
        isActive: true,
        publishedAt: new Date(),
        layoutConfig: {
          columns: tpl.columns,
          pageSize: 'A4',
          recommendedPages: tpl.recommendedPages,
          supportsPhoto: tpl.supportsPhoto,
          colors: { primary: tpl.primaryColor, accent: tpl.accentColor },
          fonts: { en: 'Inter', km: 'Noto Sans Khmer' },
        },
      },
    });
  }

  console.log(
    `Removed ${deletedTemplates.count} legacy templates; seeded ${CATEGORIES.length} categories, ${TAGS.length} tags, dev/admin users, and ${TEMPLATES.length} kept templates.`,
  );
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
