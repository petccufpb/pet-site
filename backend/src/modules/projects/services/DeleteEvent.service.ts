import { HttpException, HttpStatus, Injectable } from "@nestjs/common";

import ProjectsRepository from "../repositories/projects.repository";

@Injectable()
export default class DeleteEvent {
  constructor(private projectsRepository: ProjectsRepository) {}

  public async execute(id: string): Promise<void> {
    const event = await this.projectsRepository.findEventById(id);
    if (!event) {
      throw new HttpException("Esse evento não existe", HttpStatus.NOT_FOUND);
    }

    await this.projectsRepository.deleteEvent(id);
  }
}
