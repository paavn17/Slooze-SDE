import { NotFoundException, UseGuards } from '@nestjs/common';
import { Args, Field, Int, ObjectType, Query, Resolver } from '@nestjs/graphql';
import { UserProfile } from './generated/prisma/client.js';
import { Actor, SessionGuard } from './auth.js';
import { Database } from './db.js';

@ObjectType()
export class MenuItemView {
  @Field() id!: string;
  @Field() name!: string;
  @Field() description!: string;
  @Field(() => Int) price!: number;
}

@ObjectType()
export class RestaurantView {
  @Field() id!: string;
  @Field() name!: string;
  @Field() cuisine!: string;
  @Field() city!: string;
  @Field() country!: string;
  @Field() description!: string;
  @Field() image!: string;
  @Field(() => [MenuItemView]) menu!: MenuItemView[];
}

const catalogInclude = {
  menu: { where: { available: true }, orderBy: { name: 'asc' as const } },
};

export function countryScope(actor: UserProfile) {
  return actor.role === 'ADMIN' ? {} : { country: actor.country! };
}

@Resolver()
@UseGuards(SessionGuard)
export class CatalogResolver {
  constructor(private readonly db: Database) {}

  @Query(() => [RestaurantView])
  restaurants(@Actor() actor: UserProfile) {
    return this.db.restaurant.findMany({
      where: countryScope(actor),
      include: catalogInclude,
      orderBy: [{ country: 'asc' }, { id: 'asc' }],
    });
  }

  @Query(() => RestaurantView)
  async restaurant(@Actor() actor: UserProfile, @Args('id') id: string) {
    const restaurant = await this.db.restaurant.findFirst({
      where: { id, ...countryScope(actor) },
      include: catalogInclude,
    });
    if (!restaurant) throw new NotFoundException('Restaurant unavailable.');
    return restaurant;
  }
}
