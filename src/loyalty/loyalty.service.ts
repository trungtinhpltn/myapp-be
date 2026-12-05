import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.serive.js';
import {
  LoyaltyPreviewDto,
  PatchLoyaltySettingDto,
} from './dto/loyalty.dto.js';
import { LoyaltySetting } from '@prisma/client';

@Injectable()
export class LoyaltyService {
  constructor(private readonly prisma: PrismaService) {}

  getSettings() {
    return this.prisma.loyaltySetting.findUniqueOrThrow({ where: { id: 1 } });
  }

  updateSettings(dto: PatchLoyaltySettingDto) {
    return this.prisma.loyaltySetting.update({ where: { id: 1 }, data: dto });
  }

  /**  Điểm tích được */
  calcEarn(s: LoyaltySetting, finalAmount: number, pointsUsed = 0): number {
    if (!s.isEnabled || finalAmount <= 0 || pointsUsed > 0) return 0;
    return Math.floor(finalAmount / s.earnAmount) * s.earnPoints;
  }

  /** Số điểm tối đa khách có thể dùng cho giỏ này */
  maxUsablePoints(
    s: LoyaltySetting,
    balance: number,
    subtotal: number,
  ): number {
    if (!s.isEnabled || balance < s.minPointsToRedeem) return 0;
    const maxDiscount = Math.floor((subtotal * s.maxRedeemPercent) / 100);
    const cap = Math.floor(maxDiscount / s.pointValue);
    return Math.max(0, Math.min(balance, cap));
  }

  /** Tính phần đổi điểm. Yêu cầu vượt trần thì tự hạ xuống trần. */
  calcRedeem(
    s: LoyaltySetting,
    balance: number,
    subtotal: number,
    requested: number,
  ) {
    if (requested <= 0) return { pointsUsed: 0, discount: 0 };
    if (!s.isEnabled) {
      throw new BadRequestException('Chương trình tích điểm đang tắt');
    }
    if (balance < s.minPointsToRedeem) {
      throw new BadRequestException(
        `Cần tối thiểu ${s.minPointsToRedeem} điểm mới được đổi`,
      );
    }
    if (requested > balance) throw new BadRequestException('Không đủ điểm');

    const pointsUsed = Math.min(
      requested,
      this.maxUsablePoints(s, balance, subtotal),
    );
    return { pointsUsed, discount: pointsUsed * s.pointValue };
  }

  async preview(dto: LoyaltyPreviewDto) {
    const s = await this.getSettings();

    let balance = 0;
    if (dto.customerId) {
      const customer = await this.prisma.customer.findUnique({
        where: { id: dto.customerId },
      });
      if (!customer) throw new NotFoundException('Không tìm thấy khách hàng');
      balance = customer.points;
    }

    const { pointsUsed, discount } = this.calcRedeem(
      s,
      balance,
      dto.subtotal,
      dto.pointsToUse ?? 0,
    );

    const finalAmount = dto.subtotal - discount;

    return {
      balance,
      canRedeem: s.isEnabled && balance >= s.minPointsToRedeem,
      maxUsablePoints: this.maxUsablePoints(s, balance, dto.subtotal),
      pointsUsed,
      discountAmount: discount,
      finalAmount,
      pointsEarned: dto.customerId
        ? this.calcEarn(s, finalAmount, pointsUsed)
        : 0,
    };
  }
}
