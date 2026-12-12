import { EventScope } from '@/modules/events/repositories/events.repository';
import {
  RegistrationEmail,
  RegistrationEmailsRepository,
} from '@/modules/registrations/repositories/registration-emails.repository';
import { Injectable, NotFoundException } from '@nestjs/common';

@Injectable()
export class RegistrationEmailsService {
  constructor(private readonly repository: RegistrationEmailsRepository) {}

  /** A foreign registration looks the same as a missing one. */
  async list(
    scope: EventScope,
    registrationId: string,
  ): Promise<RegistrationEmail[]> {
    const emails = await this.repository.findAll(scope, registrationId);
    if (!emails) throw new NotFoundException('Záznam není dostupný');
    return emails;
  }
}
