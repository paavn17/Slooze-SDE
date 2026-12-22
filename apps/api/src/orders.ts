import { BadRequestException, ConflictException, Injectable, NotFoundException, UseGuards } from '@nestjs/common';
import { Args, Field, InputType, Int, Mutation, ObjectType, Query, Resolver } from '@nestjs/graphql';
import { Prisma, UserProfile } from './generated/prisma/client.js';
import { Actor, SessionGuard } from './auth.js';
import { countryScope } from './catalog.js';
import { Database } from './db.js';

@InputType()
class OrderLineInput {
  @Field() menuItemId!: string;
  @Field(() => Int) quantity!: number;
}

@ObjectType()
class OrderLineView {
  @Field() menuItemId!: string;
  @Field() name!: string;
  @Field(() => Int) quantity!: number;
  @Field(() => Int) unitPrice!: number;
}

@ObjectType()
class OrderRestaurant {
  @Field() id!: string;
  @Field() name!: string;
  @Field() country!: string;
}

@ObjectType()
class OrderCreator {
  @Field() id!: string;
  @Field() name!: string;
}

@ObjectType()
class Receipt {
  @Field() label!: string;
  @Field() last4!: string;
  @Field() paidAt!: Date;
  @Field(() => Date, { nullable: true }) refundedAt!: Date | null;
}

@ObjectType()
export class OrderView {
  @Field() id!: string;
  @Field() status!: string;
  @Field(() => Int) total!: number;
  @Field() currency!: string;
  @Field() createdAt!: Date;
  @Field(() => OrderRestaurant) restaurant!: OrderRestaurant;
  @Field(() => OrderCreator) creator!: OrderCreator;
  @Field(() => [OrderLineView]) items!: OrderLineView[];
  @Field(() => Receipt, { nullable: true }) payment!: Receipt | null;
}

export const orderInclude = {
  restaurant: true,
  creator: { select: { id: true, name: true } },
  items: { orderBy: { name: 'asc' } },
  payment: true,
} satisfies Prisma.OrderInclude;

export function orderScope(actor: UserProfile): Prisma.OrderWhereInput {
  return {
    restaurant: countryScope(actor),
    ...(actor.role === 'MEMBER' ? { creatorId: actor.id } : {}),
  };
}

export function currencyFor(country: string) {
  return country === 'IN' ? 'INR' : 'USD';
}

@Injectable()
export class Orders {
  constructor(private readonly db: Database) {}

  async get(tx: Database | Prisma.TransactionClient, actor: UserProfile, id: string) {
    const order = await tx.order.findFirst({ where: { id, ...orderScope(actor) }, include: orderInclude });
    if (!order) throw new NotFoundException('Order unavailable.');
    return order;
  }

  async priceLines(tx: Prisma.TransactionClient, restaurantId: string, lines: OrderLineInput[]) {
    const ids = lines.map(line => line.menuItemId);
    if (ids.length < 1 || ids.length > 20 || new Set(ids).size !== ids.length ||
        lines.some(line => line.quantity < 1 || line.quantity > 25)) {
      throw new BadRequestException('Choose up to 20 distinct dishes and 1–25 of each.');
    }
    const menu = await tx.menuItem.findMany({
      where: { id: { in: ids }, restaurantId, available: true },
    });
    if (menu.length !== ids.length) throw new BadRequestException('A dish is no longer available from this kitchen.');

    const quantities = new Map(lines.map(line => [line.menuItemId, line.quantity]));
    return menu.map(item => ({
      name: item.name, menuItemId: item.id, unitPrice: item.price, quantity: quantities.get(item.id)!,
    }));
  }

  create(actor: UserProfile, restaurantId: string, lines: OrderLineInput[]) {
    return this.db.$transaction(async tx => {
      const restaurant = await tx.restaurant.findFirst({ where: { id: restaurantId, ...countryScope(actor) } });
      if (!restaurant) throw new NotFoundException('Restaurant unavailable.');

      const items = await this.priceLines(tx, restaurantId, lines);
      return tx.order.create({
        data: {
          restaurantId,
          creatorId: actor.id,
          currency: currencyFor(restaurant.country),
          total: totalFor(items),
          items: { create: items },
        },
        include: orderInclude,
      });
    });
  }

  replaceDraft(actor: UserProfile, id: string, lines: OrderLineInput[]) {
    return this.db.$transaction(async tx => {
      const order = await this.get(tx, actor, id);
      if (order.creatorId !== actor.id) throw new NotFoundException('Draft unavailable.');
      if (order.status !== 'DRAFT') throw new ConflictException('Only draft orders can be edited.');
      const items = await this.priceLines(tx, order.restaurantId, lines);
      await this.claim(tx, order, { total: totalFor(items) });
      await tx.orderItem.deleteMany({ where: { orderId: id } });
      await tx.orderItem.createMany({ data: items.map(item => ({ ...item, orderId: id })) });
      return this.get(tx, actor, id);
    });
  }

  async claim(tx: Prisma.TransactionClient, order: { id: string; version: number }, changes: Prisma.OrderUpdateManyMutationInput) {
    const result = await tx.order.updateMany({
      where: { id: order.id, version: order.version },
      data: { ...changes, version: { increment: 1 } },
    });
    if (!result.count) throw new ConflictException('This order changed. Refresh and try again.');
  }
}

export function totalFor(items: { unitPrice: number; quantity: number }[]) {
  return items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
}

@Resolver()
@UseGuards(SessionGuard)
export class OrdersResolver {
  constructor(private readonly ordersService: Orders, private readonly db: Database) {}

  @Query(() => [OrderView])
  orders(@Actor() actor: UserProfile) {
    return this.db.order.findMany({
      where: orderScope(actor),
      include: orderInclude,
      orderBy: { createdAt: 'desc' },
    });
  }

  @Query(() => OrderView)
  order(@Actor() actor: UserProfile, @Args('id') id: string) {
    return this.ordersService.get(this.db, actor, id);
  }

  @Mutation(() => OrderView)
  createOrder(
    @Actor() actor: UserProfile,
    @Args('restaurantId') restaurantId: string,
    @Args('items', { type: () => [OrderLineInput] }) items: OrderLineInput[],
  ) {
    return this.ordersService.create(actor, restaurantId, items);
  }

  @Mutation(() => OrderView)
  updateDraft(
    @Actor() actor: UserProfile,
    @Args('id') id: string,
    @Args('items', { type: () => [OrderLineInput] }) items: OrderLineInput[],
  ) {
    return this.ordersService.replaceDraft(actor, id, items);
  }
}
