import { MealOverviewModel } from '@/modules/meals/domain/meal-overview';
import { MealsRepository } from '@/modules/meals/repositories/meals.repository';
import { EntitlementsService } from '@/modules/plans/services/entitlements.service';
import { EventScope } from '@/shared/auth/organizer-scope';
import { Injectable, NotFoundException } from '@nestjs/common';

@Injectable()
export class MealsService {
  constructor(
    private readonly repository: MealsRepository,
    private readonly entitlements: EntitlementsService,
  ) {}

  /** A foreign event or term looks the same as a missing one (S2-03). */
  async get(scope: EventScope, termId: string): Promise<MealOverviewModel> {
    await this.entitlements.requireFeature(scope, 'meal_reports');
    const overview = await this.repository.findOverview(scope, termId);
    if (!overview) throw new NotFoundException('Záznam není dostupný');
    return overview;
  }
}
