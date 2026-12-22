import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException, UseGuards } from '@nestjs/common';
import { Args, Field, InputType, Mutation, ObjectType, Query, Resolver } from '@nestjs/graphql';
import { Country, UserProfile } from './generated/prisma/client.js';
import { Actor, SessionGuard } from './auth.js';
import { countryScope } from './catalog.js';
import { Database } from './db.js';
import { Orders, OrderView, totalFor } from './orders.js';

@InputType()
class PaymentMethodInput {
  @Field() country!: string;
  @Field() label!: string;
  @Field() last4!: string;
  @Field() active!: boolean;
}

@ObjectType()
class PaymentMethodView {
  @Field() id!: string;
  @Field() country!: string;
  @Field() label!: string;
  @Field() last4!: string;
  @Field() active!: boolean;
}

function requireAdmin(actor: UserProfile) {
  if (actor.role !== 'ADMIN') throw new ForbiddenException('Only Admins can manage payment methods.');
}

function requireApprover(actor: UserProfile) {
  if (actor.role === 'MEMBER') throw new ForbiddenException('Only Managers and Admins can pay or cancel.');
}

function validateMethod(input: PaymentMethodInput) {
  const label = input.label.trim();
  if ((input.country !== Country.IN && input.country !== Country.US) ||
      label.length < 2 || label.length > 60 || !/^[0-9]{4}$/.test(input.last4)) {
    throw new BadRequestException('Choose a country, a label of 2–60 characters, and four demo digits.');
  }
  return { country: input.country, label, last4: input.last4, active: input.active };
}

@Injectable()
export class Payments {
  constructor(private readonly db: Database, private readonly orders: Orders) {}

  checkout(actor: UserProfile, id: string, methodId: string) {
    requireApprover(actor);
    return this.db.$transaction(async tx => {
      const order = await this.orders.get(tx, actor, id);
      if (order.status === 'PAID' && order.payment?.methodId === methodId) return order;
      if (order.status !== 'DRAFT') throw new ConflictException('Only draft orders can be checked out.');
      const method = await tx.paymentMethod.findFirst({
        where: { id: methodId, country: order.restaurant.country, active: true },
      });
      if (!method) throw new NotFoundException('Payment method unavailable for this order.');

      const items = await this.orders.priceLines(tx, order.restaurantId, order.items);
      const total = totalFor(items);
      if (total !== order.total || items.some(item =>
        order.items.find(existing => existing.menuItemId === item.menuItemId)?.unitPrice !== item.unitPrice,
      )) {
        throw new ConflictException('Menu prices changed. Ask the order creator to update this draft.');
      }

      await this.orders.claim(tx, order, { status: 'PAID' });
      await tx.payment.create({
        data: {
          orderId: id, methodId, label: method.label, last4: method.last4,
          amount: total, currency: order.currency,
        },
      });
      return this.orders.get(tx, actor, id);
    });
  }

  cancel(actor: UserProfile, id: string) {
    requireApprover(actor);
    return this.db.$transaction(async tx => {
      const order = await this.orders.get(tx, actor, id);
      if (order.status === 'CANCELED') return order;
      await this.orders.claim(tx, order, { status: 'CANCELED' });
      if (order.status === 'PAID') {
        await tx.payment.update({ where: { orderId: id }, data: { refundedAt: new Date() } });
      }
      return this.orders.get(tx, actor, id);
    });
  }
}

@Resolver()
@UseGuards(SessionGuard)
export class PaymentsResolver {
  constructor(private readonly db: Database, private readonly payments: Payments) {}

  @Query(() => [PaymentMethodView])
  checkoutPaymentMethods(@Actor() actor: UserProfile) {
    requireApprover(actor);
    return this.db.paymentMethod.findMany({
      where: { ...countryScope(actor), active: true },
      orderBy: [{ country: 'asc' }, { label: 'asc' }],
    });
  }

  @Query(() => [PaymentMethodView])
  paymentMethods(@Actor() actor: UserProfile) {
    requireAdmin(actor);
    return this.db.paymentMethod.findMany({ orderBy: [{ country: 'asc' }, { label: 'asc' }] });
  }

  @Mutation(() => PaymentMethodView)
  addPaymentMethod(@Actor() actor: UserProfile, @Args('input') input: PaymentMethodInput) {
    requireAdmin(actor);
    return this.db.paymentMethod.create({ data: validateMethod(input) });
  }

  @Mutation(() => PaymentMethodView)
  async updatePaymentMethod(@Actor() actor: UserProfile, @Args('id') id: string, @Args('input') input: PaymentMethodInput) {
    requireAdmin(actor);
    const method = await this.db.paymentMethod.findUnique({ where: { id } });
    if (!method) throw new NotFoundException('Payment method unavailable.');
    return this.db.paymentMethod.update({ where: { id }, data: validateMethod(input) });
  }

  @Mutation(() => OrderView)
  checkoutOrder(@Actor() actor: UserProfile, @Args('id') id: string, @Args('methodId') methodId: string) {
    return this.payments.checkout(actor, id, methodId);
  }

  @Mutation(() => OrderView)
  cancelOrder(@Actor() actor: UserProfile, @Args('id') id: string) {
    return this.payments.cancel(actor, id);
  }
}
