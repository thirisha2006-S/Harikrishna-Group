import { PrismaClient } from '@prisma/client';
import { hashPassword } from '../src/lib/password.js';
import { generateReferralCode } from '../src/utils/helpers.js';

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

  // Backfill referral codes for any seeded user missing one
  const missing = await prisma.user.findMany({ where: { referralCode: null } });
  for (const u of missing) {
    await prisma.user.update({ where: { id: u.id }, data: { referralCode: generateReferralCode(u.email) } });
  }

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
    image?: string;
  }

  const products: SeedProduct[] = [];

  // Retained prescription / medicine / vaccine / testing items (kept for the
  // prescription + cold-chain demo flows). These are NOT part of the 120 list.
  const retained: SeedProduct[] = [
    { name: 'Coccidiostat Soluble Powder 100g', slug: 'coccidiostat-soluble-powder', brand: 'PoultryCare', category: 'poultry-medicines', price: 230, discountPrice: 199, shortDescription: 'Controls coccidiosis in hens.', description: 'Water-soluble coccidiostat for the prevention and treatment of coccidiosis in layers and broilers. Prescription required.', suitableAnimals: ['Poultry'], requiresPrescription: true, stock: 88, ratingAvg: 4.3, ratingCount: 29, soldCount: 130, composition: 'Amprolium 20%', usageInfo: 'Dissolve in drinking water as per veterinary advice.', storageInfo: 'Store in a cool dry place.', shelfLife: '24 months', image: productImage('coccidiostat-soluble-powder') },
    { name: 'Poultry Antibiotic Soluble Powder 50g', slug: 'poultry-antibiotic-powder', brand: 'Bayer Animal Health', category: 'poultry-medicines', price: 260, discountPrice: 225, shortDescription: 'Broad-spectrum antibiotic for hens.', description: 'Water-soluble antibiotic for bacterial infections in poultry. Prescription required.', suitableAnimals: ['Poultry'], requiresPrescription: true, stock: 72, ratingAvg: 4.4, ratingCount: 34, soldCount: 150, composition: 'Amoxicillin trihydrate 20%', usageInfo: 'Dissolve in drinking water as directed by a vet.', storageInfo: 'Keep dry.', shelfLife: '24 months', image: productImage('poultry-antibiotic-powder') },
    { name: 'Poultry Dewormer Liquid 100ml', slug: 'poultry-dewormer-liquid', brand: 'Zoetis', category: 'poultry-medicines', price: 210, discountPrice: 180, shortDescription: 'Dewormer for laying hens.', description: 'Anthelmintic liquid to control roundworms and tapeworms in poultry. Prescription required.', suitableAnimals: ['Poultry'], requiresPrescription: true, stock: 64, ratingAvg: 4.2, ratingCount: 22, soldCount: 110, composition: 'Piperazine citrate 10%', usageInfo: 'Administer in drinking water as per vet advice.', storageInfo: 'Store below 25°C.', shelfLife: '24 months', image: productImage('poultry-dewormer-liquid') },
    { name: 'Tylosin Respiratory Solution 100ml', slug: 'tylosin-respiratory-solution', brand: 'Bayer Animal Health', category: 'poultry-medicines', price: 340, discountPrice: 299, shortDescription: 'Respiratory infection treatment for hens.', description: 'Antibiotic solution for respiratory infections such as mycoplasmosis in poultry. Prescription required.', suitableAnimals: ['Poultry'], requiresPrescription: true, stock: 58, ratingAvg: 4.4, ratingCount: 24, soldCount: 105, composition: 'Tylosin tartrate 20%', usageInfo: 'Administer in drinking water as directed by a veterinarian.', storageInfo: 'Store below 25°C, protect from light.', shelfLife: '24 months', image: productImage('tylosin-respiratory-solution') },
    { name: 'Newcastle Disease Vaccine (Prescription)', slug: 'newcastle-vaccine', brand: 'MSD Animal Health', category: 'vaccination-preventive-care', price: 320, shortDescription: 'Newcastle disease vaccine for hens.', description: 'Live attenuated Newcastle disease vaccine. Prescription and cold-chain handling required.', suitableAnimals: ['Poultry'], requiresPrescription: true, stock: 40, ratingAvg: 4.7, ratingCount: 26, soldCount: 120, composition: 'Live attenuated Newcastle disease virus', usageInfo: 'Administer by eye drop or drinking water as per vet schedule.', storageInfo: 'Store at 2-8°C.', shelfLife: '12 months', image: productImage('newcastle-vaccine') },
    { name: 'Fowl Pox Vaccine (Prescription)', slug: 'fowl-pox-vaccine', brand: 'Zoetis', category: 'vaccination-preventive-care', price: 300, discountPrice: 270, shortDescription: 'Fowl pox prevention vaccine.', description: 'Vaccine for prevention of fowl pox in layers and broilers. Prescription required.', suitableAnimals: ['Poultry'], requiresPrescription: true, stock: 38, ratingAvg: 4.5, ratingCount: 19, soldCount: 95, composition: 'Live fowl pox virus', usageInfo: 'Wing-web stab method by a veterinarian.', storageInfo: 'Store at 2-8°C.', shelfLife: '12 months', image: productImage('fowl-pox-vaccine') },
    { name: 'Poultry Testing Kit (Worm & Coccidia)', slug: 'poultry-testing-kit', brand: 'Bayer Animal Health', category: 'health-testing', price: 640, discountPrice: 570, shortDescription: 'On-farm worm & coccidia test kit.', description: 'Rapid on-farm test kit to screen droppings for worms and coccidia in your flock.', suitableAnimals: ['Poultry'], stock: 36, ratingAvg: 4.4, ratingCount: 20, soldCount: 75, storageInfo: 'Store at room temperature.', shelfLife: '18 months', image: productImage('poultry-testing-kit') },
  ];
  products.push(...retained);

  // ---- 120-product catalogue (grouped as supplied) ----
  type Row = [string, number];
  type RowCat = [string, number, string];

  const feedRows: Row[] = [
    ['Layer Mash Feed', 950], ['Broiler Starter Feed', 920], ['Broiler Grower Feed', 940],
    ['Broiler Finisher Feed', 960], ['Chick Starter Crumbles', 880], ['Chick Grower Feed', 900],
    ['Layer Pellets', 970], ['Poultry Concentrate Feed', 1200], ['Organic Poultry Feed', 1100],
    ['Maize Feed', 600], ['Broken Rice Feed', 550], ['Wheat Bran', 480], ['Rice Bran', 460],
    ['Soybean Meal', 720], ['Groundnut Cake', 680], ['Fish Meal', 850], ['Mineral-Rich Feed', 640],
    ['Breeder Chicken Feed', 1250], ['Duck Feed', 980], ['Country Chicken Feed', 1050],
  ];
  const vitaminRows: Row[] = [
    ['Poultry Multivitamin Syrup', 210], ['Vitamin A Supplement', 180], ['Vitamin D3 Drops', 190],
    ['Vitamin E + Selenium', 260], ['Vitamin B Complex', 170], ['Calcium Liquid', 220],
    ['Calcium Powder', 200], ['Electrolyte Powder', 190], ['Probiotic Powder', 340],
    ['Prebiotic Supplement', 300], ['Amino Acid Supplement', 360], ['Liver Tonic', 240],
    ['Mineral Mixture', 230], ['Protein Supplement', 420], ['Shell Strengthening Supplement', 330],
    ['Vitamin C Powder', 160], ['Glucose Powder', 150], ['Poultry Energy Booster', 280],
    ['Trace Mineral Supplement', 250], ['Gut Health Supplement', 370],
  ];
  const equipRows: Row[] = [
    ['Automatic Chicken Feeder', 1450], ['Manual Chicken Feeder', 420], ['Chick Feeder', 260],
    ['Hanging Feeder', 380], ['Poultry Water Drinker', 260], ['Automatic Waterer', 1250],
    ['Chick Waterer', 220], ['Nipple Drinker', 180], ['Poultry Feed Storage Bin', 2200],
    ['Egg Incubator', 8900], ['Egg Turner', 1450], ['Egg Hatching Tray', 540],
    ['Digital Temperature Controller', 1850], ['Poultry Heating Lamp', 640], ['Brooder Guard', 480],
    ['Chick Brooder', 2600], ['Nesting Box', 540], ['Egg Collection Tray', 320],
    ['Poultry Cage', 3200], ['Poultry Transport Crate', 450],
  ];
  const hygieneRows: Row[] = [
    ['Poultry House Disinfectant', 380], ['Poultry Floor Cleaner', 300], ['Poultry Equipment Cleaner', 280],
    ['Poultry Litter', 480], ['Rice Husk Bedding', 420], ['Wood Shavings Bedding', 480],
    ['Footbath Disinfectant', 340], ['Egg Cleaning Brush', 160], ['Egg Washing Machine', 6500],
    ['Hand Sanitizer', 220], ['Poultry Waste Scraper', 240], ['Cleaning Brush Set', 360],
    ['Farm Sprayer', 1450], ['Waste Collection Tray', 320], ['Odour Control Powder', 260],
  ];
  const eggRows: Row[] = [
    ['Egg Cartons', 180], ['Egg Trays', 180], ['Egg Storage Boxes', 240], ['Egg Candling Lamp', 560],
    ['Digital Egg Candler', 1450], ['Incubator Thermometer', 320], ['Incubator Hygrometer', 340],
    ['Hatching Basket', 420], ['Egg Packing Boxes', 260], ['Egg Weighing Scale', 890],
  ];
  const accessoryRows: Row[] = [
    ['Poultry Netting', 1450], ['Chicken Coop', 8900], ['Poultry Cage Door', 540],
    ['Chick Protection Guard', 480], ['Poultry Feed Scoop', 160], ['Feed Measuring Cup', 140],
    ['Water Storage Tank', 3200], ['Poultry Farm Gloves', 240], ['Farm Gumboots', 640],
    ['Poultry Farm Apron', 220], ['Chicken Leg Bands', 180], ['Poultry Identification Tags', 260],
    ['Poultry Catching Net', 540], ['Poultry Transport Bag', 320], ['Poultry Farm Weighing Scale', 1850],
  ];
  const additionalRows: RowCat[] = [
    ['Chick Starter Kit', 1450, 'brooding-housing'], ['Brooder Heating Plate', 1850, 'brooding-housing'],
    ['Infrared Heat Lamp', 1250, 'brooding-housing'], ['Poultry Cooling Fan', 2600, 'poultry-equipment'],
    ['Poultry Fogger', 3200, 'poultry-equipment'], ['Ventilation Fan', 2200, 'poultry-equipment'],
    ['Automatic Egg Collector', 4500, 'egg-production'], ['Egg Sorting Machine', 12000, 'egg-production'],
    ['Egg Grading Machine', 15000, 'egg-production'], ['Poultry Feeder Pipe', 320, 'poultry-equipment'],
    ['Water Nipple Connector', 180, 'poultry-equipment'], ['Poultry Drinkers Stand', 540, 'poultry-equipment'],
    ['Chick Feeding Tray', 220, 'poultry-equipment'], ['Poultry Nest Pad', 240, 'brooding-housing'],
    ['Egg Incubator Spare Parts', 890, 'egg-production'], ['Poultry Cage Flooring', 640, 'poultry-equipment'],
    ['Poultry Door Lock', 220, 'poultry-equipment'], ['Poultry Feed Trolley', 2200, 'poultry-equipment'],
    ['Poultry Farm Lighting', 640, 'brooding-housing'], ['Poultry Egg Packing Machine', 22000, 'egg-production'],
  ];

  const slugify = (s: string) =>
    s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

  const groups: { category: string; brands: string[]; blurb: string; rows: Row[] }[] = [
    { category: 'poultry-feed-nutrition', brands: ['Godrej Agrovet', 'Suguna Foods', 'Venky', 'Growmore'], blurb: 'Balanced, quality nutrition for healthy and productive poultry.', rows: feedRows },
    { category: 'vitamins-supplements', brands: ['PoultryCare', 'Himalaya Animal Health', 'Growmore'], blurb: 'Vitamins and supplements to support growth, immunity and egg quality.', rows: vitaminRows },
    { category: 'poultry-equipment', brands: ['Godrej Agrovet', 'Growmore'], blurb: 'Durable, practical equipment for everyday poultry keeping.', rows: equipRows },
    { category: 'grooming-hygiene', brands: ['Virbac', 'Bayer Animal Health', 'PoultryCare'], blurb: 'Cleaning and biosecurity essentials for a hygienic poultry house.', rows: hygieneRows },
    { category: 'egg-production', brands: ['Growmore', 'Godrej Agrovet'], blurb: 'Egg handling and hatching essentials for better yields.', rows: eggRows },
    { category: 'poultry-equipment', brands: ['Godrej Agrovet', 'Growmore'], blurb: 'Handy farm accessories to make poultry keeping easier.', rows: accessoryRows },
  ];

  let gi = 0;
  // Real product photos bundled under apps/web/public/products, matched by
  // category so the cart always shows a genuine image (not a random placeholder).
  const categoryImages: Record<string, string[]> = {
    'poultry-feed-nutrition': ['layer-mash-feed', 'broiler-starter-feed', 'chick-starter-crumble', 'free-range-layer-feed', 'oyster-shell-grit'],
    'vitamins-supplements': ['poultry-multivitamin-drops', 'poultry-probiotic-powder', 'egg-layer-booster', 'layer-calcium-supplement', 'poultry-electrolyte-powder', 'chick-vitamin-tonic'],
    'poultry-equipment': ['poultry-feeder-10kg', 'poultry-drinker-5l', 'treadle-feeder', 'poultry-nest-box'],
    'grooming-hygiene': ['poultry-disinfectant', 'poultry-marking-dye', 'poultry-litter-bedding'],
    'egg-production': ['egg-tray-30', 'egg-candling-lamp', 'egg-incubator-56'],
    'brooding-housing': ['electric-brooder-heater', 'brooding-paper-roll', 'poultry-lighting-led', 'poultry-nest-box'],
  };
  const localImg = (category: string, i: number) => {
    const pool = categoryImages[category] ?? ['layer-mash-feed'];
    return `/products/${pool[i % pool.length]}.jpg`;
  };

  const pushGenerated = (name: string, price: number, category: string, brandName: string, blurb: string) => {
    const slug = slugify(name);
    products.push({
      name,
      slug,
      brand: brandName,
      category,
      price,
      discountPrice: Math.round(price * 0.88),
      shortDescription: name,
      description: `${name} by ${brandName}. ${blurb}`,
      suitableAnimals: ['Poultry'],
      stock: 30 + ((gi * 7) % 80),
      ratingAvg: Number((4.2 + (gi % 5) * 0.1).toFixed(1)),
      ratingCount: 10 + ((gi * 3) % 40),
      soldCount: 50 + ((gi * 5) % 300),
      taxPercent: 5,
      storageInfo: category === 'poultry-feed-nutrition' ? 'Keep dry and sealed.' : 'Store in a cool, dry place.',
      shelfLife: category === 'poultry-feed-nutrition' ? '4 months' : 'N/A',
      image: localImg(category, gi),
    });
    gi++;
  };

  for (const g of groups) {
    g.rows.forEach(([name, price], idx) => {
      pushGenerated(name, price, g.category, g.brands[idx % g.brands.length], g.blurb);
    });
  }
  for (const [name, price, category] of additionalRows) {
    const brands = category === 'egg-production' ? ['Growmore', 'Godrej Agrovet'] : category === 'brooding-housing' ? ['Growmore', 'Godrej Agrovet'] : ['Godrej Agrovet', 'Growmore'];
    const blurb = category === 'egg-production'
      ? 'Egg handling and hatching essentials for better yields.'
      : category === 'brooding-housing'
        ? 'Brooding and housing essentials for healthy chicks.'
        : 'Durable, practical equipment for everyday poultry keeping.';
    pushGenerated(name, price, category, brands[gi % brands.length], blurb);
  }

  for (const p of products) {
    const images = [{ url: p.image ?? productImage(p.slug), position: 0 }];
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

async function seedGrowth() {
  const existing = await prisma.pricePoint.count();
  if (existing === 0) {
    await prisma.pricePoint.createMany({
      data: [
        { category: 'EGG', location: 'Karnataka', price: 6.5, unit: 'piece' },
        { category: 'LAYER_FEED', location: 'Karnataka', price: 38, unit: 'kg' },
        { category: 'BROILER_FEED', location: 'Karnataka', price: 40, unit: 'kg' },
        { category: 'CHICK_FEED', location: 'Karnataka', price: 42, unit: 'kg' },
      ],
    });
    console.log('Price board seeded');
  }

  const posts = await prisma.communityPost.count();
  if (posts === 0) {
    const customer = await prisma.user.findUnique({ where: { email: 'customer@hkg.in' } });
    if (customer) {
      await prisma.communityPost.createMany({
        data: [
          { userId: customer.id, title: 'Best time to vaccinate layers?', body: 'I have 200 layers around 8 weeks old. When should I schedule the Newcastle booster? Any tips from fellow farmers?', likes: 12 },
          { userId: customer.id, title: 'My free-range hens finally started laying!', body: 'Switched to the free-range layer feed and oyster shell grit. Egg quality improved a lot. Sharing my setup photos.', likes: 27 },
        ],
      });
      console.log('Community posts seeded');
    }
  }
}

async function main() {
  await seedUsers();
  await seedCatalog();
  await seedGrowth();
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