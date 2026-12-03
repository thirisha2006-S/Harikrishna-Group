import { PrismaClient } from '@prisma/client';
import { hashPassword } from '../src/lib/password.js';

const prisma = new PrismaClient();

const IMG = (seed: string, i = 1) => `https://picsum.photos/seed/${seed}-${i}/600/600`;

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
          line1: '12, Goshala Road',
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
      shopName: 'Sharma Veterinary Supplies',
      gstin: '29ABCDE1234F1Z5',
      description: 'Trusted veterinary supplies across Karnataka.',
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
    { name: 'Veterinary Medicines', slug: 'veterinary-medicines', icon: '💊' },
    { name: 'Animal Health Supplements', slug: 'animal-health-supplements', icon: '🧪' },
    { name: 'Cattle Care Products', slug: 'cattle-care', icon: '🐄' },
    { name: 'Goat Care Products', slug: 'goat-care', icon: '🐐' },
    { name: 'Poultry Products', slug: 'poultry-products', icon: '🐔' },
    { name: 'Dog Products', slug: 'dog-products', icon: '🐕' },
    { name: 'Cat Products', slug: 'cat-products', icon: '🐈' },
    { name: 'Animal Feed and Nutrition', slug: 'animal-feed-nutrition', icon: '🌾' },
    { name: 'Vaccination and Preventive Care', slug: 'vaccination-preventive-care', icon: '💉' },
    { name: 'Livestock Equipment', slug: 'livestock-equipment', icon: '🛠️' },
    { name: 'Grooming and Hygiene', slug: 'grooming-hygiene', icon: '🧼' },
    { name: 'Farm Healthcare Products', slug: 'farm-healthcare', icon: '🚜' },
  ];
  const created = await Promise.all(
    categories.map((c) => prisma.category.create({ data: c })),
  );
  const cat = (slug: string) => created.find((c) => c.slug === slug)!;

  // Subcategories
  const dogSub = await prisma.category.create({ data: { name: 'Dog Medicines', slug: 'dog-medicines', icon: '🐶', parentId: cat('dog-products').id } });
  const catSub = await prisma.category.create({ data: { name: 'Cat Medicines', slug: 'cat-medicines', icon: '🐱', parentId: cat('cat-products').id } });

  const brands = [
    'Himalaya Animal Health',
    'Bayer Animal Health',
    'Zoetis',
    'MSD Animal Health',
    'Virbac',
    'Royal Canin',
    'Pedigree',
    'Whiskas',
    'Godrej',
    'PoultryCare',
  ];
  const brandRecords = await Promise.all(
    brands.map((name) =>
      prisma.brand.create({
        data: { name, slug: name.toLowerCase().replace(/[^a-z0-9]+/g, '-'), logo: IMG(`brand-${name.replace(/\s/g, '')}`) },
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
    fromSeller?: boolean;
  }

  const products: SeedProduct[] = [
    { name: 'Meloxicam Oral Suspension 100ml', slug: 'meloxicam-oral-suspension', brand: 'Bayer Animal Health', category: 'veterinary-medicines', price: 320, discountPrice: 275, shortDescription: 'Anti-inflammatory for cattle and goats.', description: 'Meloxicam oral suspension is a non-steroidal anti-inflammatory drug used for the control of pain and inflammation in cattle and goats. For prescription use only.', suitableAnimals: ['Cattle', 'Goat'], requiresPrescription: true, stock: 40, ratingAvg: 4.5, ratingCount: 28, soldCount: 120, composition: 'Meloxicam 15 mg/ml', usageInfo: 'Administer orally as directed by a registered veterinarian.', storageInfo: 'Store below 25°C, protect from light.', shelfLife: '24 months' },
    { name: 'Albendazole Dewormer Bolus', slug: 'albendazole-dewormer-bolus', brand: 'Zoetis', category: 'veterinary-medicines', price: 180, discountPrice: 150, shortDescription: 'Broad-spectrum dewormer for livestock.', description: 'Albendazole bolus controls gastrointestinal and lungworm infections in cattle and sheep. Prescription required.', suitableAnimals: ['Cattle', 'Goat', 'Sheep'], requiresPrescription: true, stock: 60, ratingAvg: 4.3, ratingCount: 41, soldCount: 200, composition: 'Albendazole 300 mg', usageInfo: 'As per veterinarian prescription.', storageInfo: 'Store in a cool, dry place.', shelfLife: '36 months' },
    { name: 'Calcium Plus Supplement for Cattle', slug: 'calcium-plus-cattle', brand: 'Himalaya Animal Health', category: 'animal-health-supplements', price: 450, discountPrice: 399, shortDescription: 'Calcium and phosphorus supplement.', description: 'A palatable calcium and phosphorus supplement to support bone health and milk production in cattle.', suitableAnimals: ['Cattle'], stock: 80, ratingAvg: 4.6, ratingCount: 63, soldCount: 310, composition: 'Calcium gluconate, phosphorus, vitamin D3', usageInfo: 'Mix 50g daily in feed.', storageInfo: 'Keep dry.', shelfLife: '18 months' },
    { name: 'Poultry Multivitamin Drops 100ml', slug: 'poultry-multivitamin-drops', brand: 'PoultryCare', category: 'poultry-products', price: 210, discountPrice: 179, shortDescription: 'Vitamin and electrolyte support for poultry.', description: 'Multivitamin drops to boost growth, immunity and egg production in poultry.', suitableAnimals: ['Poultry'], stock: 120, ratingAvg: 4.4, ratingCount: 55, soldCount: 420, composition: 'Vitamin A, D3, E, B-complex, electrolytes', usageInfo: 'Add 5ml per litre of drinking water.', storageInfo: 'Store below 30°C.', shelfLife: '24 months' },
    { name: 'Premium Dog Food Chicken 3kg', slug: 'premium-dog-food-chicken', brand: 'Royal Canin', category: 'dog-products', price: 1250, discountPrice: 1099, shortDescription: 'Complete nutrition for adult dogs.', description: 'Balanced dry dog food with real chicken for adult dogs of all breeds.', suitableAnimals: ['Dog'], stock: 50, ratingAvg: 4.7, ratingCount: 210, soldCount: 680, composition: 'Chicken, rice, maize, vitamins and minerals', usageInfo: 'Feed according to body weight.', storageInfo: 'Reseal and store in a cool dry place.', shelfLife: '12 months' },
    { name: 'Dog Deworming Tablets (Pack of 4)', slug: 'dog-deworming-tablets', brand: 'Virbac', category: 'dog-products', price: 260, discountPrice: 220, shortDescription: 'Effective dewormer for dogs.', description: 'Praziquantel and pyrantel tablets for the treatment of intestinal worms in dogs. Prescription required.', suitableAnimals: ['Dog'], requiresPrescription: true, stock: 70, ratingAvg: 4.5, ratingCount: 88, soldCount: 250, composition: 'Praziquantel 50mg, Pyrantel 150mg', usageInfo: 'As directed by veterinarian.', storageInfo: 'Store below 25°C.', shelfLife: '24 months' },
    { name: 'Cat Food Ocean Fish 1.5kg', slug: 'cat-food-ocean-fish', brand: 'Whiskas', category: 'cat-products', price: 720, discountPrice: 649, shortDescription: 'Tasty ocean fish for adult cats.', description: 'Crunchy and soft cat food with ocean fish for adult cats.', suitableAnimals: ['Cat'], stock: 65, ratingAvg: 4.6, ratingCount: 175, soldCount: 520, composition: 'Ocean fish, cereals, vitamins', usageInfo: 'Feed 50-70g per day.', storageInfo: 'Keep dry.', shelfLife: '12 months' },
    { name: 'Cat Anti-Tick Spot On', slug: 'cat-anti-tick-spot-on', brand: 'Bayer Animal Health', category: 'cat-products', price: 540, discountPrice: 480, shortDescription: 'Spot-on tick and flea control for cats.', description: 'Fipronil spot-on solution for treatment and prevention of flea and tick infestations in cats. Prescription required.', suitableAnimals: ['Cat'], requiresPrescription: true, stock: 45, ratingAvg: 4.4, ratingCount: 39, soldCount: 140, composition: 'Fipronil 10%', usageInfo: 'Apply to skin as directed by vet.', storageInfo: 'Store below 25°C.', shelfLife: '24 months' },
    { name: 'Goat Mineral Mixture 5kg', slug: 'goat-mineral-mixture', brand: 'Himalaya Animal Health', category: 'goat-care', price: 380, discountPrice: 340, shortDescription: 'Essential minerals for goats.', description: 'Mineral mixture to improve growth, fertility and milk yield in goats.', suitableAnimals: ['Goat'], stock: 90, ratingAvg: 4.5, ratingCount: 47, soldCount: 260, composition: 'Copper, zinc, cobalt, iodine, vitamins', usageInfo: 'Mix 20g daily in feed.', storageInfo: 'Keep dry.', shelfLife: '18 months' },
    { name: 'Cattle Feed Concentrate 25kg', slug: 'cattle-feed-concentrate', brand: 'Godrej', category: 'animal-feed-nutrition', price: 950, discountPrice: 890, shortDescription: 'High-energy concentrate feed.', description: 'Balanced concentrate feed for high-yielding dairy cattle.', suitableAnimals: ['Cattle'], stock: 35, ratingAvg: 4.3, ratingCount: 92, soldCount: 380, composition: 'Maize, soybean meal, bypass fat, minerals', usageInfo: 'Feed 2-4 kg per day depending on yield.', storageInfo: 'Store in a dry place.', shelfLife: '6 months' },
    { name: 'FMD Vaccine (Prescription)', slug: 'fmd-vaccine', brand: 'MSD Animal Health', category: 'vaccination-preventive-care', price: 640, shortDescription: 'Foot-and-mouth disease vaccine.', description: 'Inactivated FMD vaccine for cattle. Prescription and cold-chain handling required.', suitableAnimals: ['Cattle'], requiresPrescription: true, stock: 30, ratingAvg: 4.7, ratingCount: 24, soldCount: 90, composition: 'Inactivated FMD virus antigen', usageInfo: 'Administer by a veterinarian only.', storageInfo: 'Store at 2-8°C.', shelfLife: '12 months' },
    { name: 'Milking Machine Portable 1 Bucket', slug: 'milking-machine-portable', brand: 'Godrej', category: 'livestock-equipment', price: 8500, discountPrice: 7999, shortDescription: 'Portable single-bucket milking machine.', description: 'Efficient portable milking machine suitable for small dairy farms.', suitableAnimals: ['Cattle', 'Goat'], stock: 15, ratingAvg: 4.2, ratingCount: 18, soldCount: 60, storageInfo: 'Clean after each use.', shelfLife: 'N/A' },
    { name: 'Cattle Deworming Liquid 1L', slug: 'cattle-deworming-liquid', brand: 'Zoetis', category: 'farm-healthcare', price: 410, discountPrice: 360, shortDescription: 'Liquid dewormer for cattle.', description: 'Anthelmintic liquid for control of roundworms in cattle. Prescription required.', suitableAnimals: ['Cattle'], requiresPrescription: true, stock: 55, ratingAvg: 4.4, ratingCount: 33, soldCount: 150, composition: 'Levamisole 7.5%', usageInfo: 'As per vet prescription.', storageInfo: 'Store below 25°C.', shelfLife: '24 months' },
    { name: 'Dog Shampoo Oatmeal 200ml', slug: 'dog-shampoo-oatmeal', brand: 'Virbac', category: 'grooming-hygiene', price: 290, discountPrice: 249, shortDescription: 'Soothing oatmeal dog shampoo.', description: 'Gentle oatmeal shampoo that soothes dry and itchy skin in dogs.', suitableAnimals: ['Dog'], stock: 100, ratingAvg: 4.5, ratingCount: 71, soldCount: 300, composition: 'Oatmeal extract, aloe vera, glycerin', usageInfo: 'Wet coat, lather, rinse thoroughly.', storageInfo: 'Store below 30°C.', shelfLife: '24 months' },
    { name: 'Poultry Layer Feed 20kg', slug: 'poultry-layer-feed', brand: 'PoultryCare', category: 'animal-feed-nutrition', price: 780, discountPrice: 720, shortDescription: 'Complete feed for laying hens.', description: 'Nutrient-rich layer feed to maximize egg production and shell quality.', suitableAnimals: ['Poultry'], stock: 75, ratingAvg: 4.5, ratingCount: 66, soldCount: 340, composition: 'Maize, soya, limestone, premix', usageInfo: 'Feed 110-120g per bird per day.', storageInfo: 'Keep dry.', shelfLife: '4 months' },
    { name: 'Goat Dewormer Suspension 500ml', slug: 'goat-dewormer-suspension', brand: 'Bayer Animal Health', category: 'goat-care', price: 330, discountPrice: 290, shortDescription: 'Dewormer suspension for goats.', description: 'Anthelmintic suspension for goats. Prescription required.', suitableAnimals: ['Goat'], requiresPrescription: true, stock: 48, ratingAvg: 4.3, ratingCount: 27, soldCount: 110, composition: 'Fenbendazole 10%', usageInfo: 'As directed by veterinarian.', storageInfo: 'Store below 25°C.', shelfLife: '24 months' },
    { name: 'Dog Chew Toy Dental', slug: 'dog-chew-toy-dental', brand: 'Pedigree', category: 'dog-products', price: 199, discountPrice: 159, shortDescription: 'Dental chew toy for dogs.', description: 'Durable chew toy that helps clean teeth and freshen breath.', suitableAnimals: ['Dog'], stock: 130, ratingAvg: 4.2, ratingCount: 58, soldCount: 270, storageInfo: 'N/A', shelfLife: 'N/A' },
    { name: 'Cat Litter Clumping 5L', slug: 'cat-litter-clumping', brand: 'Whiskas', category: 'cat-products', price: 340, discountPrice: 299, shortDescription: 'Clumping cat litter with odor control.', description: 'Low-dust clumping litter that locks in odor for a fresh home.', suitableAnimals: ['Cat'], stock: 110, ratingAvg: 4.4, ratingCount: 84, soldCount: 360, storageInfo: 'Keep dry.', shelfLife: 'N/A' },
    { name: 'Vitamin B-Complex Injection 100ml', slug: 'vitamin-b-complex-injection', brand: 'MSD Animal Health', category: 'veterinary-medicines', price: 275, discountPrice: 240, shortDescription: 'B-complex injection for livestock.', description: 'Injectable vitamin B-complex for supportive therapy in livestock. Prescription required.', suitableAnimals: ['Cattle', 'Goat', 'Dog', 'Cat'], requiresPrescription: true, stock: 52, ratingAvg: 4.5, ratingCount: 36, soldCount: 160, composition: 'Vitamin B1, B2, B6, B12, niacinamide', usageInfo: 'Administer by injection as directed by a vet.', storageInfo: 'Store below 25°C, protect from light.', shelfLife: '24 months' },
    { name: 'Poultry Antibiotic Soluble Powder', slug: 'poultry-antibiotic-powder', brand: 'PoultryCare', category: 'poultry-products', price: 230, discountPrice: 199, shortDescription: 'Soluble antibiotic for poultry.', description: 'Water-soluble antibiotic for bacterial infections in poultry. Prescription required.', suitableAnimals: ['Poultry'], requiresPrescription: true, stock: 88, ratingAvg: 4.2, ratingCount: 29, soldCount: 130, composition: 'Amoxicillin trihydrate 20%', usageInfo: 'Dissolve in drinking water as per vet advice.', storageInfo: 'Store in a cool dry place.', shelfLife: '24 months' },
    { name: 'Cattle Care Grooming Brush', slug: 'cattle-grooming-brush', brand: 'Godrej', category: 'grooming-hygiene', price: 420, discountPrice: 360, shortDescription: 'Ergonomic grooming brush for cattle.', description: 'Durable grooming brush to keep cattle clean and healthy.', suitableAnimals: ['Cattle', 'Goat'], stock: 60, ratingAvg: 4.1, ratingCount: 15, soldCount: 55, storageInfo: 'Clean after use.', shelfLife: 'N/A' },
    { name: 'Dog Training Treats 200g', slug: 'dog-training-treats', brand: 'Pedigree', category: 'dog-products', price: 149, discountPrice: 119, shortDescription: 'Tasty training treats for dogs.', description: 'Soft, bite-sized treats perfect for training sessions.', suitableAnimals: ['Dog'], stock: 140, ratingAvg: 4.6, ratingCount: 97, soldCount: 410, composition: 'Chicken, rice, vitamins', usageInfo: 'Feed in moderation as a treat.', storageInfo: 'Reseal after opening.', shelfLife: '9 months' },
    { name: 'Goat Milk Replacer 2kg', slug: 'goat-milk-replacer', brand: 'Himalaya Animal Health', category: 'goat-care', price: 890, discountPrice: 820, shortDescription: 'Milk replacer for goat kids.', description: 'Nutritious milk replacer for orphan or weak goat kids.', suitableAnimals: ['Goat'], stock: 40, ratingAvg: 4.5, ratingCount: 22, soldCount: 85, composition: 'Skim milk powder, vegetable fat, vitamins', usageInfo: 'Mix with warm water as per instructions.', storageInfo: 'Keep dry and sealed.', shelfLife: '12 months' },
    { name: 'Livestock Ear Tag Set (25 pcs)', slug: 'livestock-ear-tag-set', brand: 'Godrej', category: 'livestock-equipment', price: 560, discountPrice: 499, shortDescription: 'Durable ear tags for livestock.', description: 'Set of 25 numbered ear tags for animal identification.', suitableAnimals: ['Cattle', 'Goat'], stock: 70, ratingAvg: 4.3, ratingCount: 19, soldCount: 70, storageInfo: 'N/A', shelfLife: 'N/A' },
    { name: 'Cat Deworming Syrup 50ml', slug: 'cat-deworming-syrup', brand: 'Virbac', category: 'cat-products', price: 240, discountPrice: 210, shortDescription: 'Deworming syrup for cats.', description: 'Palatable deworming syrup for kittens and cats. Prescription required.', suitableAnimals: ['Cat'], requiresPrescription: true, stock: 58, ratingAvg: 4.4, ratingCount: 31, soldCount: 120, composition: 'Pyrantel pamoate 15%', usageInfo: 'As directed by veterinarian.', storageInfo: 'Store below 25°C.', shelfLife: '24 months' },
    { name: 'Farm First Aid Kit', slug: 'farm-first-aid-kit', brand: 'Godrej', category: 'farm-healthcare', price: 1250, discountPrice: 1120, shortDescription: 'Complete first aid kit for farms.', description: 'Essential first aid supplies for livestock emergencies.', suitableAnimals: ['Cattle', 'Goat', 'Sheep'], stock: 25, ratingAvg: 4.6, ratingCount: 26, soldCount: 95, storageInfo: 'Store in a cool dry place.', shelfLife: 'N/A' },
    { name: 'Poultry Coccidiostat Premix', slug: 'poultry-coccidiostat-premix', brand: 'PoultryCare', category: 'poultry-products', price: 310, discountPrice: 270, shortDescription: 'Coccidiostat premix for poultry.', description: 'Premix to control coccidiosis in poultry. Prescription required.', suitableAnimals: ['Poultry'], requiresPrescription: true, stock: 64, ratingAvg: 4.3, ratingCount: 21, soldCount: 100, composition: 'Amprolium 20%', usageInfo: 'Mix in feed as per vet advice.', storageInfo: 'Keep dry.', shelfLife: '18 months' },
    { name: 'Animal Health Tonic 1L', slug: 'animal-health-tonic', brand: 'Himalaya Animal Health', category: 'animal-health-supplements', price: 360, discountPrice: 320, shortDescription: 'Appetite and health tonic.', description: 'Herbal tonic to improve appetite and general health in animals.', suitableAnimals: ['Cattle', 'Goat', 'Poultry'], stock: 95, ratingAvg: 4.4, ratingCount: 44, soldCount: 220, composition: 'Herbal extracts, vitamins', usageInfo: 'Add 10ml per litre of water.', storageInfo: 'Store below 30°C.', shelfLife: '18 months' },
  ];

  for (const p of products) {
    const images = [1, 2, 3].map((i) => ({ url: IMG(p.slug, i), position: i - 1 }));
    const created = await prisma.product.create({
      data: {
        name: p.name,
        slug: p.slug,
        brandId: brand(p.brand).id,
        categoryId: cat(p.category).id,
        sellerId: p.fromSeller && seller ? seller.id : null,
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

  // Link a couple of products to the seller for multi-vendor demo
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

  console.log(`Seeded ${products.length} products across ${categories.length} categories`);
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