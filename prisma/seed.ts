import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';
const prisma = new PrismaClient();

async function main() {
  await prisma.loyaltySetting.upsert({
    where: { id: 1 },
    update: {},
    create: {
      id: 1,
      earnAmount: 10000,
      earnPoints: 10,
      pointValue: 10,
      minPointsToRedeem: 1000,
      maxRedeemPercent: 50,
      isEnabled: true,
    },
  });

  const exist = await prisma.user.findFirst({
    where: {
      username: 'admin',
    },
  });
  if (!exist) {
    await prisma.user.create({
      data: {
        username: 'admin',
        password: await bcrypt.hash('123456789', 10),
        fullName: 'QTV',
        phoneNumber: '',
        role: 'ADMIN',
      },
    });
  } else {
    console.log('Existed');
  }
}
main().finally(() => prisma.$disconnect());
