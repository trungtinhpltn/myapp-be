import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.serive.js';
import {
  CreatePurchaseOrderDto,
  PurchaseOrderQueryDto,
} from './dto/purchase-order.dto.js';
import { Prisma } from '@prisma/client';
import { paginate, skipOf } from '../common/paginate.js';

const include = {
  supplier: {
    select: { id: true, name: true },
  },
  user: {
    select: { id: true, fullName: true },
  },
  details: {
    include: {
      product: {
        select: {
          id: true,
          barcode: true,
          name: true,
          unit: true,
        },
      },
    },
  },
} satisfies Prisma.PurchaseOrderInclude;

@Injectable()
export class PurchaseOrdersService {
  constructor(private prisma: PrismaService) {}

  async create(userId: number, dto: CreatePurchaseOrderDto) {
    const supplier = await this.prisma.supplier.findUnique({
      where: { id: dto.supplierId },
    });
    if (!supplier) throw new BadRequestException('Supplier not found!');

    const ids = dto.items.map((i) => i.productId);
    if (new Set(ids).size !== ids.length) {
      throw new BadRequestException(
        'Một sản phẩm chỉ xuất hiện một lần trong phiếu nhập!',
      );
    }
    const found = await this.prisma.product.count({
      where: { id: { in: ids }, isActive: true },
    });
    if (found !== ids.length) {
      throw new BadRequestException(
        'Có sản phẩm không tồn tại hoặc đã ngừng kinh doanh!',
      );
    }

    const totalAmount = dto.items.reduce(
      (sum, i) => sum + i.price * i.quantity,
      0,
    );

    return this.prisma.$transaction(async (tx) => {
      const order = await tx.purchaseOrder.create({
        data: {
          supplierId: dto.supplierId,
          userId,
          totalAmount,
          note: dto.note,
          details: {
            create: dto.items.map((i) => ({
              productId: i.productId,
              quantity: i.quantity,
              price: i.price,
            })),
          },
        },
      });

      for (const i of dto.items) {
        await tx.$executeRaw`
          UPDATE "Product"
          SET "importPrice" = ROUND(
                ("stockQuantity"::numeric * "importPrice" + ${i.quantity}::numeric * ${i.price})
                / ("stockQuantity" + ${i.quantity})
              )::int,
              "stockQuantity" = "stockQuantity" + ${i.quantity}
          WHERE id = ${i.productId}`;
      }

      await tx.stockMovement.createMany({
        data: dto.items.map((i) => ({
          productId: i.productId,
          type: 'PURCHASE' as const,
          quantity: i.quantity,
          refId: order.id,
        })),
      });

      return tx.purchaseOrder.findUniqueOrThrow({
        where: { id: order.id },
        include,
      });
    });
  }

  async findAll(q: PurchaseOrderQueryDto) {
    const createdAt: Prisma.DateTimeFilter = {};
    if (q.from) createdAt.gte = new Date(q.from);
    if (q.to) {
      const end = new Date(q.to);
      end.setDate(end.getDate() + 1);
      createdAt.lt = end;
    }
    const where: Prisma.PurchaseOrderWhereInput = {
      ...(q.supplierId && { supplierId: q.supplierId }),
      ...(Object.keys(createdAt).length > 0 && { createdAt }),
    };

    const [data, total] = await this.prisma.$transaction([
      this.prisma.purchaseOrder.findMany({
        where,
        include: {
          supplier: {
            select: {
              id: true,
              name: true,
            },
          },
          user: {
            select: {
              id: true,
              fullName: true,
            },
          },
          _count: {
            select: {
              details: true,
            },
          },
        },
        orderBy: {
          createdAt: 'desc',
        },
        skip: skipOf(q),
        take: q.limit,
      }),
      this.prisma.purchaseOrder.count({
        where,
      }),
    ]);
    return paginate(data, total, q);
  }

  async findOne(id: number) {
    const order = await this.prisma.purchaseOrder.findUnique({
      where: {
        id,
      },
      include,
    });
    if (!order) throw new BadRequestException('Khong tim thay phieu nhap!');
    return order;
  }
}
