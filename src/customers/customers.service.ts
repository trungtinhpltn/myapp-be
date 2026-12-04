import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.serive.js';
import { PaginationDto } from '../common/dto/pagination-query.dto.js';
import { Prisma } from '@prisma/client';
import { paginate, skipOf } from '../common/paginate.js';
import {
  AdjustPointsDto,
  CreateCustomerDto,
  UpdateCustomerDto,
} from './dto/customer.dto.js';

@Injectable()
export class CustomersService {
  constructor(private prisma: PrismaService) {}

  async findAll(q: PaginationDto) {
    const where: Prisma.CustomerWhereInput = q?.search
      ? {
          OR: [
            {
              name: {
                contains: q.search,
                mode: 'insensitive',
              },
            },
            {
              phoneNumber: { equals: q.search },
            },
          ],
        }
      : {};
    const [data, total] = await this.prisma.$transaction([
      this.prisma.customer.findMany({
        where,
        orderBy: {
          name: 'asc',
        },
        skip: skipOf(q),
        take: q.limit,
      }),
      this.prisma.customer.count({ where }),
    ]);

    return paginate(data, total, q);
  }

  async findOne(id: number) {
    const customer = await this.prisma.customer.findUnique({
      where: { id },
      include: { _count: { select: { orders: true } } },
    });
    if (!customer) throw new NotFoundException('Customer not found!');
    return customer;
  }

  async findByPhone(phone: string) {
    const customer = await this.prisma.customer.findUnique({
      where: { phoneNumber: phone.replace(/[\s.-]/g, '') },
    });
    if (!customer) throw new NotFoundException('Customer not found!');
    return customer;
  }

  async create(dto: CreateCustomerDto) {
    try {
      return await this.prisma.customer.create({ data: dto });
    } catch (e) {
      this.handleUnique(e);
    }
  }

  async update(id: number, dto: UpdateCustomerDto) {
    await this.findOne(id);
    try {
      return await this.prisma.customer.update({ where: { id }, data: dto });
    } catch (e) {
      this.handleUnique(e);
    }
  }

  async pointHistory(id: number, q: PaginationDto) {
    await this.findOne(id);
    const where = { customerId: id };
    const [data, total] = await this.prisma.$transaction([
      this.prisma.pointTransaction.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: skipOf(q),
        take: q.limit,
      }),
      this.prisma.pointTransaction.count({ where }),
    ]);
    return paginate(data, total, q);
  }

  async adjustPoints(id: number, dto: AdjustPointsDto) {
    await this.findOne(id);
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.customer.update({
        where: { id },
        data: { points: { increment: dto.points } },
      });
      if (updated.points < 0) {
        throw new BadRequestException('Số điểm trừ vượt quá số dư hiện có!');
      }
      await tx.pointTransaction.create({
        data: {
          customerId: id,
          type: 'ADJUST',
          points: dto.points,
          balanceAfter: updated.points,
          note: dto.note,
        },
      });
      return updated;
    });
  }

  private handleUnique(e: unknown): never {
    if (
      e instanceof Prisma.PrismaClientKnownRequestError &&
      e.code === 'P2002'
    ) {
      throw new ConflictException('Phonenumber already exists!');
    }
    throw e;
  }
}
