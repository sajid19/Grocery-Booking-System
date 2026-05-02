import { PrismaClient, Prisma, Role } from '@prisma/client';
import bcrypt from 'bcrypt';
import { config } from 'dotenv';

config();

const prisma = new PrismaClient();

const ADMIN_EMAIL = process.env.SEED_ADMIN_EMAIL ?? 'admin@grocery.local';
const ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD ?? 'Admin@12345';
const SALT_ROUNDS = Number(process.env.BCRYPT_SALT_ROUNDS ?? 10);

const sampleItems: Array<{
  name: string;
  description: string;
  price: string;
  stock: number;
}> = [
  { name: 'Bananas (1kg)',     description: 'Fresh ripe bananas',           price: '1.49',  stock: 120 },
  { name: 'Whole Milk (1L)',   description: 'Pasteurised whole milk',       price: '2.10',  stock: 80 },
  { name: 'Brown Eggs (12)',   description: 'Free-range brown eggs, dozen', price: '4.25',  stock: 60 },
  { name: 'Sourdough Loaf',    description: 'Artisanal sourdough bread',    price: '5.50',  stock: 25 },
  { name: 'Basmati Rice (5kg)',description: 'Long-grain basmati rice',      price: '12.99', stock: 40 },
  { name: 'Olive Oil (500ml)', description: 'Extra virgin olive oil',       price: '8.75',  stock: 35 },
  { name: 'Cheddar (250g)',    description: 'Aged cheddar cheese',          price: '6.40',  stock: 50 },
  { name: 'Tomatoes (1kg)',    description: 'Vine-ripened tomatoes',        price: '3.20',  stock: 70 },
];

async function main() {
  console.log('[seed] starting');

  const passwordHash = await bcrypt.hash(ADMIN_PASSWORD, SALT_ROUNDS);

  const admin = await prisma.user.upsert({
    where: { email: ADMIN_EMAIL },
    update: { role: Role.ADMIN },
    create: {
      email: ADMIN_EMAIL,
      passwordHash,
      role: Role.ADMIN,
    },
  });
  console.log(`[seed] admin ready: ${admin.email}`);

  for (const item of sampleItems) {
    // Idempotent-ish seed: skip if an item with this name already exists.
    const existing = await prisma.item.findFirst({ where: { name: item.name } });
    if (existing) continue;
    await prisma.item.create({
      data: {
        name: item.name,
        description: item.description,
        price: new Prisma.Decimal(item.price),
        stock: item.stock,
      },
    });
  }
  console.log(`[seed] items ready (${sampleItems.length})`);
  console.log('[seed] done');
}

main()
  .catch((err) => {
    console.error('[seed] failed', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
