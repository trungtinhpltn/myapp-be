import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.serive.js';
import { LoyaltyService } from '../loyalty/loyalty.service.js';
import { CreateOrderDto } from './dto/order.dto.js';

@Injectable()
export class OrdersService {
  constructor(
    private prisma: PrismaService,
    private loyalty: LoyaltyService,
  ) {}

  async created(userId: number, dto: CreateOrderDto) {
    const pointsToUser = dto.pointsToUse ?? 0;
    if (!dto.customerId && pointsToUser > 0) {
      throw new BadRequestException('Lỗi khách vãng lai!');
    }

    const merged = new Map<number, number>();
    for (const i of dto.items) {
      merged.set(i.productId, merged.get(i.productId) ?? 0 + i.quantity);
    }

    const productIds = [...merged.keys()].sort((a, b) => a - b);
    const settings = await this.loyalty.getSettings();

    return this.prisma.$transaction(async (tx) => {
      const products = await tx.product.findMany({
        where: { id: { in: productIds }, isActive: true },
      });

      if (products.length !== productIds.length) {
        throw new BadRequestException(
          'Sản phẩm không tồn tại hoặc ngừng kinh doanh!',
        );
      }
      const byId = new Map(products.map((p) => [p.id, p]));
      let subtotal = 0;
      const lines = productIds.map((id) => {
        const p = byId.get(id)!;
        const quantity = merged.get(id)!;
    });
  }
}
