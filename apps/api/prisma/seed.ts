import { PrismaClient } from '@prisma/client';
import { hashPassword } from '../src/lib/password.js';

const prisma = new PrismaClient();

// Real product photos are stored locally under apps/web/public/products/<slug>.jpg
const productImage = (slug: string) => `/products/${slug}.jpg`;

async function seedUsers() {
  const adminHash = await hashPassword('Admin@123');
  const customerHash = await hashPassword('Customer@123');
  const sellerHash = await hashPassword('Seller@123');

  await prisma.user.upsert({
    where: { email: 'admin@hkg.in' },
    update: { role: 'ADMIN' },
    create: {
      email: 'admin@hkg.in',
      phone: '9000000001',
      passwordHash: adminHash,
      role: 'ADMIN',
      emailVerified: true,
      customerProfile: { create: { firstName: 'Admin', lastName: 'HKG' } },
    },
  });

  await prisma.user.upsert({
    where: { email: 'customer@hkg.in' },
    update: {},
    create: {
      email: 'customer@hkg.in',
      phone: '9000000002',
      passwordHash: customerHash,
      role: 'CUSTOMER',
      emailVerified: true,
      phoneVerified: true,
      customerProfile: { create: { firstName: 'Ravi', lastName: 'Kumar' } },
      addresses: {
        create: {
          label: 'Home',
          fullName: 'Ravi Kumar',
          phone: '9000000002',
          line1: '12, Poultry Farm Road',
          city: 'Bengaluru',
          state: 'Karnataka',
          postalCode: '560001',
          isDefault: true,
        },
      },
    },
  });

  const sellerUser = await prisma.user.upsert({
    where: { email: 'seller@hkg.in' },
    update: {},
    create: {
      email: 'seller@hkg.in',
      phone: '9000000003',
      passwordHash: sellerHash,
      role: 'SELLER',
      emailVerified: true,
      customerProfile: { create: { firstName: 'Priya', lastName: 'Sharma' } },
    },
  });

  await prisma.sellerProfile.upsert({
    where: { userId: sellerUser.id },
    update: { isApproved: true },
    create: {
      userId: sellerUser.id,
      shopName: 'Sharma Poultry Supplies',
      gstin: '29ABCDE1234F1Z5',
      description: 'Trusted poultry and hen care supplies across Karnataka.',
      isApproved: true,
      commissionPct: 10,
    },
  });

  console.log('Users seeded');
}

async function seedCatalog() {
  const existing = await prisma.category.count();
  if (existing > 0) {
    console.log('Catalog already seeded, skipping');
    return;
  }

  const categories = [
    { name: 'Poultry Medicines', slug: 'poultry-medicines', icon: '💊' },
    { name: 'Vitamins & Supplements', slug: 'vitamins-supplements', icon: '🧪' },
    { name: 'Poultry Feed & Nutrition', slug: 'poultry-feed-nutrition', icon: '🌾' },
    { name: 'Vaccination & Preventive Care', slug: 'vaccination-preventive-care', icon: '💉' },
    { name: 'Poultry Equipment', slug: 'poultry-equipment', icon: '🛠️' },
    { name: 'Brooding & Housing', slug: 'brooding-housing', icon: '🏠' },
    { name: 'Egg Production & Handling', slug: 'egg-production', icon: '🥚' },
    { name: 'Grooming & Hygiene', slug: 'grooming-hygiene', icon: '🧼' },
    { name: 'Farm Healthcare', slug: 'farm-healthcare', icon: '🚜' },
    { name: 'Health Testing & Diagnostics', slug: 'health-testing', icon: '🔬' },
  ];
  const created = await Promise.all(
    categories.map((c) => prisma.category.create({ data: c })),
  );
  const cat = (slug: string) => created.find((c) => c.slug === slug)!;

  // Subcategories
  await prisma.category.create({ data: { name: 'Layer Feed', slug: 'layer-feed', icon: '🐔', parentId: cat('poultry-feed-nutrition').id } });
  await prisma.category.create({ data: { name: 'Broiler Feed', slug: 'broiler-feed', icon: '🐓', parentId: cat('poultry-feed-nutrition').id } });
  await prisma.category.create({ data: { name: 'Chick Starter', slug: 'chick-starter', icon: '🐤', parentId: cat('poultry-feed-nutrition').id } });

  const brands = [
    'PoultryCare',
    'Himalaya Animal Health',
    'Bayer Animal Health',
    'Zoetis',
    'MSD Animal Health',
    'Virbac',
    'Godrej Agrovet',
    'Suguna Foods',
    'Venky',
    'Growmore',
  ];
  const brandRecords = await Promise.all(
    brands.map((name) =>
      prisma.brand.create({
        data: { name, slug: name.toLowerCase().replace(/[^a-z0-9]+/g, '-'), logo: null },
      }),
    ),
  );
  const brand = (name: string) => brandRecords.find((b) => b.name === name)!;

  const seller = await prisma.sellerProfile.findFirst();

  interface SeedProduct {
    name: string;
    slug: string;
    brand: string;
    category: string;
    price: number;
    discountPrice?: number;
    shortDescription: string;
    description: string;
    suitableAnimals: string[];
    requiresPrescription?: boolean;
    stock: number;
    ratingAvg: number;
    ratingCount: number;
    soldCount: number;
    taxPercent?: number;
    composition?: string;
    usageInfo?: string;
    storageInfo?: string;
    shelfLife?: string;
  }

  const products: SeedProduct[] = [
    { name: 'Coccidiostat Soluble Powder 100g', slug: 'coccidiostat-soluble-powder', brand: 'PoultryCare', category: 'poultry-medicines', price: 230, discountPrice: 199, shortDescription: 'Controls coccidiosis in hens.', description: 'Water-soluble coccidiostat for the prevention and treatment of coccidiosis in layers and broilers. Prescription required.', suitableAnimals: ['Poultry'], requiresPrescription: true, stock: 88, ratingAvg: 4.3, ratingCount: 29, soldCount: 130, composition: 'Amprolium 20%', usageInfo: 'Dissolve in drinking water as per veterinary advice.', storageInfo: 'Store in a cool dry place.', shelfLife: '24 months' },
    { name: 'Poultry Antibiotic Soluble Powder 50g', slug: 'poultry-antibiotic-powder', brand: 'Bayer Animal Health', category: 'poultry-medicines', price: 260, discountPrice: 225, shortDescription: 'Broad-spectrum antibiotic for hens.', description: 'Water-soluble antibiotic for bacterial infections in poultry. Prescription required.', suitableAnimals: ['Poultry'], requiresPrescription: true, stock: 72, ratingAvg: 4.4, ratingCount: 34, soldCount: 150, composition: 'Amoxicillin trihydrate 20%', usageInfo: 'Dissolve in drinking water as directed by a vet.', storageInfo: 'Keep dry.', shelfLife: '24 months' },
    { name: 'Poultry Dewormer Liquid 100ml', slug: 'poultry-dewormer-liquid', brand: 'Zoetis', category: 'poultry-medicines', price: 210, discountPrice: 180, shortDescription: 'Dewormer for laying hens.', description: 'Anthelmintic liquid to control roundworms and tapeworms in poultry. Prescription required.', suitableAnimals: ['Poultry'], requiresPrescription: true, stock: 64, ratingAvg: 4.2, ratingCount: 22, soldCount: 110, composition: 'Piperazine citrate 10%', usageInfo: 'Administer in drinking water as per vet advice.', storageInfo: 'Store below 25°C.', shelfLife: '24 months' },
    { name: 'Poultry Multivitamin Drops 100ml', slug: 'poultry-multivitamin-drops', brand: 'PoultryCare', category: 'vitamins-supplements', price: 210, discountPrice: 179, shortDescription: 'Vitamin & electrolyte support for hens.', description: 'Multivitamin drops to boost growth, immunity and egg production in poultry.', suitableAnimals: ['Poultry'], stock: 120, ratingAvg: 4.5, ratingCount: 61, soldCount: 420, composition: 'Vitamin A, D3, E, B-complex, electrolytes', usageInfo: 'Add 5ml per litre of drinking water.', storageInfo: 'Store below 30°C.', shelfLife: '24 months' },
    { name: 'Poultry Probiotic Powder 250g', slug: 'poultry-probiotic-powder', brand: 'Growmore', category: 'vitamins-supplements', price: 340, discountPrice: 299, shortDescription: 'Gut health probiotic for layers.', description: 'Probiotic blend that improves gut flora, digestion and feed conversion in hens.', suitableAnimals: ['Poultry'], stock: 95, ratingAvg: 4.6, ratingCount: 48, soldCount: 260, composition: 'Lactobacillus, Saccharomyces, enzymes', usageInfo: 'Mix 1g per kg of feed.', storageInfo: 'Keep dry and sealed.', shelfLife: '18 months' },
    { name: 'Layer Mash Feed 25kg', slug: 'layer-mash-feed', brand: 'Suguna Foods', category: 'poultry-feed-nutrition', price: 950, discountPrice: 890, shortDescription: 'Complete feed for laying hens.', description: 'Nutrient-rich layer mash to maximize egg production and shell quality.', suitableAnimals: ['Poultry'], stock: 60, ratingAvg: 4.5, ratingCount: 72, soldCount: 380, composition: 'Maize, soya, limestone, premix', usageInfo: 'Feed 110-120g per bird per day.', storageInfo: 'Keep dry.', shelfLife: '4 months' },
    { name: 'Broiler Starter Feed 25kg', slug: 'broiler-starter-feed', brand: 'Venky', category: 'poultry-feed-nutrition', price: 920, discountPrice: 860, shortDescription: 'High-protein starter for broilers.', description: 'Balanced starter feed for fast, healthy broiler growth in the first weeks.', suitableAnimals: ['Poultry'], stock: 55, ratingAvg: 4.4, ratingCount: 58, soldCount: 300, composition: 'Maize, soybean meal, fish meal, vitamins', usageInfo: 'Feed ad-libitum from day 1 to 10.', storageInfo: 'Store in a dry place.', shelfLife: '3 months' },
    { name: 'Chick Starter Crumble 20kg', slug: 'chick-starter-crumble', brand: 'Godrej Agrovet', category: 'poultry-feed-nutrition', price: 880, discountPrice: 820, shortDescription: 'Starter crumble for day-old chicks.', description: 'Precision nutrition for chicks from hatch to 8 weeks for strong early growth.', suitableAnimals: ['Poultry'], stock: 50, ratingAvg: 4.5, ratingCount: 41, soldCount: 240, composition: 'Crumbled maize-soy blend, coccidiostat-free', usageInfo: 'Feed freely with clean water.', storageInfo: 'Keep dry.', shelfLife: '3 months' },
    { name: 'Newcastle Disease Vaccine (Prescription)', slug: 'newcastle-vaccine', brand: 'MSD Animal Health', category: 'vaccination-preventive-care', price: 320, shortDescription: 'Newcastle disease vaccine for hens.', description: 'Live attenuated Newcastle disease vaccine. Prescription and cold-chain handling required.', suitableAnimals: ['Poultry'], requiresPrescription: true, stock: 40, ratingAvg: 4.7, ratingCount: 26, soldCount: 120, composition: 'Live attenuated Newcastle disease virus', usageInfo: 'Administer by eye drop or drinking water as per vet schedule.', storageInfo: 'Store at 2-8°C.', shelfLife: '12 months' },
    { name: 'Fowl Pox Vaccine (Prescription)', slug: 'fowl-pox-vaccine', brand: 'Zoetis', category: 'vaccination-preventive-care', price: 300, discountPrice: 270, shortDescription: 'Fowl pox prevention vaccine.', description: 'Vaccine for prevention of fowl pox in layers and broilers. Prescription required.', suitableAnimals: ['Poultry'], requiresPrescription: true, stock: 38, ratingAvg: 4.5, ratingCount: 19, soldCount: 95, composition: 'Live fowl pox virus', usageInfo: 'Wing-web stab method by a veterinarian.', storageInfo: 'Store at 2-8°C.', shelfLife: '12 months' },
    { name: 'Poultry Feeder (10 kg, Plastic)', slug: 'poultry-feeder-10kg', brand: 'Godrej Agrovet', category: 'poultry-equipment', price: 420, discountPrice: 360, shortDescription: 'Durable hanging feeder for hens.', description: 'Anti-waste plastic hanging feeder suitable for layers and broilers.', suitableAnimals: ['Poultry'], stock: 70, ratingAvg: 4.3, ratingCount: 33, soldCount: 200, storageInfo: 'Clean regularly.', shelfLife: 'N/A' },
    { name: 'Poultry Drinker (5 L, Plastic)', slug: 'poultry-drinker-5l', brand: 'Godrej Agrovet', category: 'poultry-equipment', price: 260, discountPrice: 220, shortDescription: 'Automatic water drinker for poultry.', description: 'Hygienic 5-litre drinker that keeps water clean and reduces spillage.', suitableAnimals: ['Poultry'], stock: 85, ratingAvg: 4.4, ratingCount: 37, soldCount: 230, storageInfo: 'Clean frequently.', shelfLife: 'N/A' },
    { name: 'Electric Brooder Heater 100W', slug: 'electric-brooder-heater', brand: 'Growmore', category: 'brooding-housing', price: 1450, discountPrice: 1299, shortDescription: 'Warmth for day-old chicks.', description: 'Energy-efficient electric brooder heater to maintain ideal brooding temperature.', suitableAnimals: ['Poultry'], stock: 30, ratingAvg: 4.5, ratingCount: 24, soldCount: 90, storageInfo: 'Keep away from water.', shelfLife: 'N/A' },
    { name: 'Brooding Paper Roll (Pack of 5)', slug: 'brooding-paper-roll', brand: 'Growmore', category: 'brooding-housing', price: 340, discountPrice: 290, shortDescription: 'Anti-slip brooding paper.', description: 'Non-slip paper for brooding floors to prevent spraddle in chicks.', suitableAnimals: ['Poultry'], stock: 60, ratingAvg: 4.2, ratingCount: 15, soldCount: 70, storageInfo: 'Store dry.', shelfLife: 'N/A' },
    { name: 'Egg Tray (30-egg, Plastic)', slug: 'egg-tray-30', brand: 'Godrej Agrovet', category: 'egg-production', price: 180, discountPrice: 150, shortDescription: 'Stackable 30-egg tray.', description: 'Durable plastic egg tray for safe collection, storage and transport of eggs.', suitableAnimals: ['Poultry'], stock: 110, ratingAvg: 4.4, ratingCount: 44, soldCount: 320, storageInfo: 'Clean between uses.', shelfLife: 'N/A' },
    { name: 'Egg Candling Lamp LED', slug: 'egg-candling-lamp', brand: 'Growmore', category: 'egg-production', price: 560, discountPrice: 499, shortDescription: 'Check egg fertility with LED light.', description: 'Bright LED candling lamp to inspect eggs for fertility and cracks.', suitableAnimals: ['Poultry'], stock: 42, ratingAvg: 4.5, ratingCount: 27, soldCount: 130, storageInfo: 'Handle with care.', shelfLife: 'N/A' },
    { name: 'Poultry Farm Disinfectant 1L', slug: 'poultry-disinfectant', brand: 'Virbac', category: 'grooming-hygiene', price: 380, discountPrice: 330, shortDescription: 'Biosecurity disinfectant for sheds.', description: 'Broad-spectrum disinfectant for poultry sheds, feeders and drinkers.', suitableAnimals: ['Poultry'], stock: 75, ratingAvg: 4.5, ratingCount: 39, soldCount: 210, composition: 'Glutaraldehyde + QAC', usageInfo: 'Dilute 1:100 for routine disinfection.', storageInfo: 'Store cool, away from sunlight.', shelfLife: '24 months' },
    { name: 'Poultry Spray Marking Dye 500ml', slug: 'poultry-marking-dye', brand: 'PoultryCare', category: 'grooming-hygiene', price: 240, discountPrice: 199, shortDescription: 'Non-toxic flock marking spray.', description: 'Safe, non-toxic spray dye to mark and identify birds in a flock.', suitableAnimals: ['Poultry'], stock: 65, ratingAvg: 4.1, ratingCount: 18, soldCount: 80, storageInfo: 'Store below 30°C.', shelfLife: '24 months' },
    { name: 'Poultry First Aid Kit', slug: 'poultry-first-aid-kit', brand: 'Godrej Agrovet', category: 'farm-healthcare', price: 890, discountPrice: 799, shortDescription: 'First aid essentials for poultry.', description: 'Complete first aid kit with antiseptics, dressings and electrolytes for poultry emergencies.', suitableAnimals: ['Poultry'], stock: 34, ratingAvg: 4.6, ratingCount: 22, soldCount: 85, storageInfo: 'Store in a cool dry place.', shelfLife: 'N/A' },
    { name: 'Egg Layer Booster Supplement 1kg', slug: 'egg-layer-booster', brand: 'Himalaya Animal Health', category: 'vitamins-supplements', price: 470, discountPrice: 420, shortDescription: 'Boost egg size and shell strength.', description: 'Calcium and vitamin booster to improve egg size, shell quality and laying rate.', suitableAnimals: ['Poultry'], stock: 80, ratingAvg: 4.6, ratingCount: 51, soldCount: 290, composition: 'Calcium, vitamin D3, lysine, methionine', usageInfo: 'Mix 5g per kg of feed.', storageInfo: 'Keep dry.', shelfLife: '18 months' },
    { name: 'Poultry Testing Kit (Worm & Coccidia)', slug: 'poultry-testing-kit', brand: 'Bayer Animal Health', category: 'health-testing', price: 640, discountPrice: 570, shortDescription: 'On-farm worm & coccidia test kit.', description: 'Rapid on-farm test kit to screen droppings for worms and coccidia in your flock.', suitableAnimals: ['Poultry'], stock: 36, ratingAvg: 4.4, ratingCount: 20, soldCount: 75, storageInfo: 'Store at room temperature.', shelfLife: '18 months' },
    { name: 'Poultry Electrolyte Powder 200g', slug: 'poultry-electrolyte-powder', brand: 'PoultryCare', category: 'vitamins-supplements', price: 190, discountPrice: 160, shortDescription: 'Hydration & recovery electrolytes.', description: 'Electrolyte powder to restore hydration and balance during heat stress or recovery.', suitableAnimals: ['Poultry'], stock: 100, ratingAvg: 4.5, ratingCount: 46, soldCount: 280, composition: 'Sodium, potassium, chloride, glucose', usageInfo: 'Add 1g per litre of water.', storageInfo: 'Keep dry.', shelfLife: '24 months' },
  ];

  for (const p of products) {
    const images = [{ url: productImage(p.slug), position: 0 }];
    const created = await prisma.product.create({
      data: {
        name: p.name,
        slug: p.slug,
        brandId: brand(p.brand).id,
        categoryId: cat(p.category).id,
        sellerId: null,
        description: p.description,
        shortDescription: p.shortDescription,
        specifications: { form: p.category.includes('feed') ? 'Feed' : 'Healthcare', packSize: 'Standard' },
        composition: p.composition ?? null,
        suitableAnimals: p.suitableAnimals,
        usageInfo: p.usageInfo ?? null,
        storageInfo: p.storageInfo ?? null,
        shelfLife: p.shelfLife ?? null,
        price: p.price,
        discountPrice: p.discountPrice ?? null,
        taxPercent: p.taxPercent ?? 5,
        requiresPrescription: p.requiresPrescription ?? false,
        isActive: true,
        ratingAvg: p.ratingAvg,
        ratingCount: p.ratingCount,
        soldCount: p.soldCount,
        inventory: { create: { quantity: p.stock, lowStockAt: 5 } },
        images: { create: images },
      },
      include: { inventory: true },
    });
    if (created.inventory) {
      await prisma.productBatch.create({
        data: {
          productId: created.id,
          inventoryId: created.inventory.id,
          batchNumber: `B-${p.slug.slice(0, 4).toUpperCase()}-2026`,
          quantity: p.stock,
          expiryDate: new Date('2027-06-30'),
          costPrice: p.price * 0.7,
        },
      });
    }
  }

  // Link a few products to the seller for multi-vendor demo
  const sellerProducts = await prisma.product.findMany({ take: 3 });
  for (const sp of sellerProducts) {
    if (seller) await prisma.product.update({ where: { id: sp.id }, data: { sellerId: seller.id } });
  }

  // Coupons
  await prisma.coupon.createMany({
    data: [
      { code: 'WELCOME10', type: 'PERCENTAGE', value: 10, minOrderValue: 500, maxDiscount: 300, usageLimit: 1000, isActive: true },
      { code: 'SAVE20', type: 'FIXED', value: 200, minOrderValue: 1500, maxDiscount: null, usageLimit: 500, isActive: true },
      { code: 'FARM5', type: 'PERCENTAGE', value: 5, minOrderValue: 1000, maxDiscount: 250, usageLimit: null, isActive: true },
    ],
  });

  console.log(`Seeded ${products.length} poultry products across ${categories.length} categories`);
}

async function main() {
  await seedUsers();
  await seedCatalog();
  console.log('Seed complete');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });