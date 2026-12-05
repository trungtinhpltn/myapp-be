import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.serive.js';
import { LoyaltyService } from '../loyalty/loyalty.service.js';
import { CreateOrderDto, OrderQueryDto } from './dto/order.dto.js';
import { OrderStatus, Prisma, Role } from '@prisma/client';
import { AuthUser } from '../auth/types.js';
import { paginate, skipOf } from '../common/paginate.js';

const detailInclude = {
  user: { select: { id: true, fullName: true } },
  customer: {
    select: { id: true, name: true, phoneNumber: true, points: true },
  },
  details: {
    include: {
      product: { select: { id: true, barcode: true, name: true, unit: true } },
    },
  },
} satisfies Prisma.OrderInclude;

@Injectable()
export class OrdersService {
  constructor(
    private prisma: PrismaService,
    private loyalty: LoyaltyService,
  ) {}

  async create(userId: number, dto: CreateOrderDto) {
    const pointsToUse = dto.pointsToUse ?? 0;
    if (!dto.customerId && pointsToUse > 0) {
      throw new BadRequestException('Lỗi khách vãng lai!');
    }

    const merged = new Map<number, number>();
    for (const i of dto.items) {
      merged.set(i.productId, merged.get(i.productId) ?? 0 + i.quantity);
    }

    const productIds = [...merged.keys()].sort((a, b) => a - b);
    const settings = await this.loyalty.getSettings();

    return this.prisma.$transaction(async (tx) => {
      // 1. Lấy sản phẩm và tính tiền hàng bằng giá trong database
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
        const unitPrice =
          p.isOnSale && p.discountPrice != null
            ? p.discountPrice
            : p.sellingPrice;
        subtotal += unitPrice * quantity;
        return {
          productId: id,
          name: p.name,
          quantity,
          unitPrice,
          costPrice: p.importPrice,
        };
      });
      // 2. Khách hàng và tính điểm
      const customer = dto.customerId
        ? await tx.customer.findUnique({ where: { id: dto.customerId } })
        : null;
      if (dto.customerId && !customer) {
        throw new NotFoundException('Không tìm thấy khách hàng!');
      }

      const { pointsUsed, discount } = customer
        ? this.loyalty.calcRedeem(
            settings,
            customer.points,
            subtotal,
            pointsToUse,
          )
        : { pointsUsed: 0, discount: 0 };
      const finalAmount = subtotal - discount;
      const pointsEarned = customer
        ? this.loyalty.calcEarn(settings, finalAmount, pointsUsed)
        : 0;

      // 3. Tạo đơn kèm chi tiết
      const order = await tx.order.create({
        data: {
          userId,
          customerId: customer?.id,
          subtotal,
          discountAmount: discount,
          finalAmount,
          pointsUsed,
          pointsEarned,
          details: {
            create: lines.map((l) => ({
              productId: l.productId,
              quantity: l.quantity,
              unitPrice: l.unitPrice,
              costPrice: l.costPrice,
            })),
          },
        },
      });
      for (const l of lines) {
        const r = await tx.product.updateMany({
          where: { id: l.productId, stockQuantity: { gte: l.quantity } },
          data: { stockQuantity: { decrement: l.quantity } },
        });
        if (r.count === 0) {
          throw new ConflictException(`Sản phẩm "${l.name}" không đủ tồn kho`);
        }
      }
      await tx.stockMovement.createMany({
        data: lines.map((l) => ({
          productId: l.productId,
          type: 'SALE' as const,
          quantity: -l.quantity,
          refId: order.id,
        })),
      });
      if (customer && (pointsUsed > 0 || pointsEarned > 0)) {
        const r = await tx.customer.updateMany({
          // Điều kiện này chặn việc hai đơn cùng tiêu một số điểm
          where: { id: customer.id, points: { gte: pointsUsed } },
          data: { points: { increment: pointsEarned - pointsUsed } },
        });
        if (r.count === 0) {
          throw new ConflictException(
            'Số điểm của khách vừa thay đổi, vui lòng thử lại',
          );
        }
        const after = await tx.customer.findUniqueOrThrow({
          where: { id: customer.id },
        });

        if (pointsUsed > 0) {
          await tx.pointTransaction.create({
            data: {
              customerId: customer.id,
              orderId: order.id,
              type: 'REDEEM',
              points: -pointsUsed,
              balanceAfter: after.points - pointsEarned,
            },
          });
        }
        if (pointsEarned > 0) {
          await tx.pointTransaction.create({
            data: {
              customerId: customer.id,
              orderId: order.id,
              type: 'EARN',
              points: pointsEarned,
              balanceAfter: after.points,
            },
          });
        }
      }

      return tx.order.findUniqueOrThrow({
        where: { id: order.id },
        include: detailInclude,
      });
    });
  }

  async cancel(id: number) {
    return this.prisma.$transaction(async (tx) => {
      const order = await tx.order.findUnique({
        where: { id },
        include: { details: true },
      });
      if (!order) throw new NotFoundException('Không tìm thấy đơn hàng');

      // Chuyển trạng thái có điều kiện: hai request hủy cùng lúc thì chỉ một cái qua
      const r = await tx.order.updateMany({
        where: { id, status: OrderStatus.COMPLETED },
        data: { status: OrderStatus.CANCELLED },
      });
      if (r.count === 0)
        throw new ConflictException('Đơn hàng đã được hủy trước đó');

      // Hoàn kho (sắp theo id để tránh deadlock)
      const details = [...order.details].sort(
        (a, b) => a.productId - b.productId,
      );
      for (const d of details) {
        await tx.product.update({
          where: { id: d.productId },
          data: { stockQuantity: { increment: d.quantity } },
        });
      }
      await tx.stockMovement.createMany({
        data: details.map((d) => ({
          productId: d.productId,
          type: 'CANCEL_SALE' as const,
          quantity: d.quantity,
          refId: order.id,
        })),
      });

      // Hoàn điểm đã dùng, thu hồi điểm đã tích
      const { customerId, pointsUsed, pointsEarned } = order;
      if (customerId) {
        // 2a. Trả lại điểm khách đã dùng để giảm giá
        if (pointsUsed > 0) {
          const c = await tx.customer.update({
            where: { id: customerId },
            data: { points: { increment: pointsUsed } },
          });
          await tx.pointTransaction.create({
            data: {
              customerId,
              orderId: order.id,
              type: 'REFUND_REDEEM',
              points: pointsUsed,
              balanceAfter: c.points,
            },
          });
        }

        // 2b. Thu hồi điểm đã tích (đơn dùng điểm có pointsEarned = 0 nên bước này bỏ qua)
        if (pointsEarned > 0) {
          const c = await tx.customer.update({
            where: { id: customerId },
            data: { points: { decrement: pointsEarned } },
          });
          await tx.pointTransaction.create({
            data: {
              customerId,
              orderId: order.id,
              type: 'REFUND_EARN',
              points: -pointsEarned,
              balanceAfter: c.points,
            },
          });
        }
      }

      return tx.order.findUniqueOrThrow({
        where: { id },
        include: detailInclude,
      });
    });
  }

  async findAll(q: OrderQueryDto, user: AuthUser) {
    const createdAt: Prisma.DateTimeFilter = {};
    if (q.from) createdAt.gte = new Date(q.from);
    if (q.to) {
      const end = new Date(q.to);
      end.setDate(end.getDate() + 1);
      createdAt.lt = end;
    }

    const where: Prisma.OrderWhereInput = {
      // Nhân viên chỉ thấy đơn của mình
      ...(user.role === Role.STAFF && { userId: user.id }),
      ...(q.status && { status: q.status }),
      ...(q.customerId && { customerId: q.customerId }),
      ...(Object.keys(createdAt).length > 0 && { createdAt }),
    };

    const [data, total] = await this.prisma.$transaction([
      this.prisma.order.findMany({
        where,
        include: {
          user: { select: { id: true, fullName: true } },
          customer: { select: { id: true, name: true, phoneNumber: true } },
          _count: { select: { details: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip: skipOf(q),
        take: q.limit,
      }),
      this.prisma.order.count({ where }),
    ]);
    return paginate(data, total, q);
  }

  async findOne(id: number, user: AuthUser) {
    const order = await this.prisma.order.findUnique({
      where: { id },
      include: detailInclude,
    });
    if (!order) throw new NotFoundException('Không tìm thấy đơn hàng');
    if (user.role === Role.STAFF && order.user.id !== user.id) {
      throw new ForbiddenException('Bạn chỉ được xem đơn hàng do mình tạo');
    }
    return order;
  }
}
