import { Injectable } from "@nestjs/common";
import { ProjectEvent } from "@prisma/client";

import ProjectsRepository from "../repositories/projects.repository";

interface ListParticipantEnrollmentsParams {
  editionId: string;
  participantId: string;
}

/** Eventos (ex.: minicursos) em que o participante está inscrito, dentro de uma edição */
@Injectable()
export default class ListParticipantEnrollments {
  constructor(private projectsRepository: ProjectsRepository) {}

  public async execute({ editionId, participantId }: ListParticipantEnrollmentsParams): Promise<ProjectEvent[]> {
    const participations = await this.projectsRepository.findParticipationsByParticipant(participantId);

    return participations
      .map(participation => participation.event)
      .filter((event): event is ProjectEvent => !!event && event.editionId === editionId)
      .sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime());
  }
}
