import { directLink } from "@hyoretsu/utils";
import { HttpException, HttpStatus, Injectable } from "@nestjs/common";
import { ProjectSpeaker } from "@prisma/client";

import UpdateSpeakerDTO from "../dtos/UpdateSpeaker.dto";
import ProjectsRepository from "../repositories/projects.repository";

@Injectable()
export default class UpdateSpeaker {
  constructor(private projectsRepository: ProjectsRepository) {}

  public async execute(id: string, { photoUrl, ...data }: UpdateSpeakerDTO): Promise<ProjectSpeaker> {
    const speaker = await this.projectsRepository.findSpeakerById(id);
    if (!speaker) {
      throw new HttpException("Esse palestrante não existe", HttpStatus.NOT_FOUND);
    }

    return this.projectsRepository.updateSpeaker(id, {
      ...data,
      ...(photoUrl !== undefined && { photoUrl: photoUrl ? directLink(photoUrl) : "" }),
    });
  }
}
