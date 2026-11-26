import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { paginate, skipOf } from '../common/paginate.js';
import { PrismaService } from '../prisma/prisma.serive.js';
import {
  CreateProductDto,
  ProductQueryDto,
  UpdateProductDto,
} from './dto/product.dto.js';

const include = {
  category: {
    select: { id: true, name: true },
  },
} satisfies Prisma.ProductInclude;

@Injectable()
export class ProductsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(q: ProductQueryDto) {
    const where: Prisma.ProductWhereInput = {
      isActive: q?.isActive ?? true,
      ...(q.categoryId && { categoryId: q.categoryId }),
      ...(q.search && {
        OR: [
          { name: { contains: q.search, mode: 'insensitive' } },
          { barcode: { contains: q.search } },
        ],
      }),
      ...(q.lowStock && {
        stockQuantity: {
          lte: this.prisma.product.fields.minStockQuantity,
        },
      }),
    };
    const [data, total] = await this.prisma.$transaction([
      this.prisma.product.findMany({
        where,
        include,
        orderBy: { name: 'asc' },
        skip: skipOf(q),
        take: q.limit,
      }),
      this.prisma.product.count({ where }),
    ]);
    return paginate(data, total, q);
  }

  async findOne(id: number) {
    const product = await this.prisma.product.findUnique({
      where: { id },
      include,
    });

    if (!product) throw new NotFoundException('Product not found!');
    return product;
  }

  async findByBarcode(barcode: string) {
    const product = await this.prisma.product.findUnique({
      where: { barcode, isActive: true },
      include,
    });

    if (!product) throw new NotFoundException('Product not found!');
    return product;
  }

  async create(dto: CreateProductDto) {
    this.assertPricing(dto.sellingPrice, dto.discountPrice, dto.isOnSale);
    await this.assertCategory(dto.categoryId);
    try {
      return await this.prisma.product.create({
        data: dto,
        include,
      });
    } catch (e) {
      this.handleUnique(e);
    }
  }

  async update(id: number, dto: UpdateProductDto) {
    const current = await this.findOne(id);
    this.assertPricing(
      dto.sellingPrice ?? current.sellingPrice,
      dto.discountPrice !== undefined
        ? dto.discountPrice
        : current.discountPrice,
      dto.isOnSale ?? current.isOnSale,
    );
    if (dto.categoryId) {
      await this.assertCategory(dto.categoryId);
    }
    try {
      return await this.prisma.product.update({
        where: { id },
        data: dto,
        include,
      });
    } catch (e) {
      this.handleUnique(e);
    }
  }

  async remove(id: number) {
    await this.findOne(id);
    return this.prisma.product.update({
      where: { id },
      data: { isActive: false },
    });
  }

  private assertPricing(
    selling: number,
    discount: number | null | undefined,
    isOnSale: boolean | undefined,
  ) {
    if (!isOnSale) return;
    if (discount == null) {
      throw new BadRequestException('Nhap gia KM!');
    }
    if (discount >= selling) {
      throw new BadRequestException('Giá khuyến mãi phải nhỏ hơn giá bán!');
    }
  }

  private async assertCategory(categoryId: number) {
    const exists = await this.prisma.category.findUnique({
      where: { id: categoryId },
    });
    if (!exists) throw new BadRequestException('Category not found!');
  }

  private handleUnique(e: unknown): never {
    if (
      e instanceof Prisma.PrismaClientKnownRequestError &&
      e.code === 'P2002'
    ) {
      throw new ConflictException('Barcode already exist!');
    }
    throw e;
  }
}
