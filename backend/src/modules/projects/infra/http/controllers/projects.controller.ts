import { QueryRequired } from "@hyoretsu/decorators";
import { Body, Controller, Delete, Get, HttpException, HttpStatus, Param, Patch, Post, Put, Query, UseGuards } from "@nestjs/common";
import {
  Project,
  ProjectAttendance,
  ProjectCertificate,
  ProjectEdition,
  ProjectEvent,
  ProjectParticipant,
  ProjectParticipation,
  ProjectSpeaker,
} from "@prisma/client";

import CreateAttendanceDTO from "@modules/projects/dtos/CreateAttendance.dto";
import CreateCertificateDTO from "@modules/projects/dtos/CreateCertificate.dto";
import CreateCertificatesDTO from "@modules/projects/dtos/CreateCertificates.dto";
import CreateEditionDTO from "@modules/projects/dtos/CreateEdition.dto";
import UpdateEditionDTO from "@modules/projects/dtos/UpdateEdition.dto";
import CreateEventDTO from "@modules/projects/dtos/CreateEvent.dto";
import UpdateEventDTO from "@modules/projects/dtos/UpdateEvent.dto";
import CreateParticipantDTO from "@modules/projects/dtos/CreateParticipant.dto";
import CreateParticipationDTO from "@modules/projects/dtos/CreateParticipation.dto";
import CreateProjectDTO from "@modules/projects/dtos/CreateProject.dto";
import CreateSpeakerDTO from "@modules/projects/dtos/CreateSpeaker.dto";
import UpdateSpeakerDTO from "@modules/projects/dtos/UpdateSpeaker.dto";
import FindParticipantDTO from "@modules/projects/dtos/FindParticipant.dto";
import ListCertificatesDTO from "@modules/projects/dtos/ListCertificates.dto";
import SearchParticipantsDTO from "@modules/projects/dtos/SearchParticipants.dto";
import ValidateCertificateDTO from "@modules/projects/dtos/ValidateCertificate.dto";
import AdminGuard from "@modules/auth/guards/admin.guard";
import { CompleteProjectCertificate } from "@modules/projects/repositories/projects.repository";
import CreateAttendance from "@modules/projects/services/CreateAttendance.service";
import CreateCertificate from "@modules/projects/services/CreateCertificate.service";
import CreateEdition from "@modules/projects/services/CreateEdition.service";
import CreateEditionCertificates from "@modules/projects/services/CreateEditionCertificates.service";
import CreateEvent from "@modules/projects/services/CreateEvent.service";
import CreateEventCertificates from "@modules/projects/services/CreateEventCertificates.service";
import CreateParticipant from "@modules/projects/services/CreateParticipant.service";
import CreateParticipation from "@modules/projects/services/CreateParticipation.service";
import CreateProject from "@modules/projects/services/CreateProject.service";
import CreateSpeaker from "@modules/projects/services/CreateSpeaker.service";
import DeleteEdition from "@modules/projects/services/DeleteEdition.service";
import DeleteEvent from "@modules/projects/services/DeleteEvent.service";
import DeleteParticipation from "@modules/projects/services/DeleteParticipation.service";
import UpdateEdition from "@modules/projects/services/UpdateEdition.service";
import UpdateEvent from "@modules/projects/services/UpdateEvent.service";
import UpdateSpeaker from "@modules/projects/services/UpdateSpeaker.service";
import FindLatestEdition from "@modules/projects/services/FindLatestEdition.service";
import FindParticipant from "@modules/projects/services/FindParticipant.service";
import ListAttendees, { ListAttendeesResponse } from "@modules/projects/services/ListAttendees.service";
import ListParticipantEnrollments from "@modules/projects/services/ListParticipantEnrollments.service";
import ListCertificates from "@modules/projects/services/ListCertificates.service";
import ListEditions from "@modules/projects/services/ListEditions.service";
import ListEvents from "@modules/projects/services/ListEvents.service";
import ListParticipants, {
  ListParticipantsResponse,
} from "@modules/projects/services/ListParticipants.service";
import ListSpeakers from "@modules/projects/services/ListSpeakers.service";
import SearchParticipants, {
	SearchParticipantsResponse,
} from "@modules/projects/services/SearchParticipants.service";
import ValidateCertificate from "@modules/projects/services/ValidateCertificate.service";

@Controller("projects")
export default class ProjectsController {
  constructor(
    private createAttendance: CreateAttendance,
    private createCertificate: CreateCertificate,
    private createEdition: CreateEdition,
    private createEditionCertificates: CreateEditionCertificates,
    private createEvent: CreateEvent,
    private createEventCertificates: CreateEventCertificates,
    private createParticipant: CreateParticipant,
    private createParticipation: CreateParticipation,
    private createProject: CreateProject,
    private createSpeaker: CreateSpeaker,
    private deleteEdition: DeleteEdition,
    private deleteEvent: DeleteEvent,
    private deleteParticipation: DeleteParticipation,
    private findLatestEdition: FindLatestEdition,
    private findParticipant: FindParticipant,
    private listAttendees: ListAttendees,
    private listParticipantEnrollments: ListParticipantEnrollments,
    private listCertificates: ListCertificates,
    private listEditions: ListEditions,
    private listEvents: ListEvents,
    private listParticipants: ListParticipants,
    private listSpeakers: ListSpeakers,
    private updateEdition: UpdateEdition,
    private updateEvent: UpdateEvent,
    private updateSpeaker: UpdateSpeaker,
    private searchParticipants: SearchParticipants,
    private validateCertificate: ValidateCertificate,
  ) {}

  @Post()
  @UseGuards(AdminGuard)
  async postProjects(@Body() body: CreateProjectDTO): Promise<Project> {
    const project = await this.createProject.execute(body);

    return project;
  }

  @Get("attendance")
  async getProjectsAttendance(
    @Query("course")
    course: string,
    @Query("editionId")
    editionId: string,
    @Query("eventId")
    eventId: string,
    @Query("participantId")
    participantId?: string,
  ): Promise<ListAttendeesResponse> {
    const attendances = await this.listAttendees.execute({ course, editionId, eventId, participantId });

    return attendances;
  }

  @Post("attendance")
  async postProjectsAttendance(@Body() body: CreateAttendanceDTO): Promise<ProjectAttendance> {
    const attendance = await this.createAttendance.execute(body);

    return attendance;
  }

  @Get("certificates")
  async getProjectsCertificates(
    @Query()
    query: ListCertificatesDTO,
  ): Promise<CompleteProjectCertificate[]> {
    const certificates = await this.listCertificates.execute(query);

    return certificates;
  }

  @Get("certificates/latest")
  async getLatestCertificates(
    @QueryRequired("project") projectTitle: string,
  ): Promise<CompleteProjectCertificate[]> {
    const edition = await this.findLatestEdition.execute({ projectTitle });
    return await this.listCertificates.execute({ editionId: edition.id });
  }

  @Post("certificates")
  @UseGuards(AdminGuard)
  async postProjectsCertificates(
    @Body() { editionId, eventId }: CreateCertificatesDTO,
  ): Promise<ProjectCertificate[]> {
    let certificates: ProjectCertificate[];

    if (eventId) {
      certificates = await this.createEventCertificates.execute(eventId);
    } else if (editionId) {
      certificates = await this.createEditionCertificates.execute(editionId);
    } else {
      throw new HttpException(
        "Você deve enviar uma edição ou evento para gerar certificados",
        HttpStatus.BAD_REQUEST,
      );
    }

    return certificates;
  }

  @Post("certificates/create")
  @UseGuards(AdminGuard)
  async postProjectsCertificatesCreate(@Body() body: CreateCertificateDTO): Promise<ProjectCertificate> {
    const certificates = await this.createCertificate.execute(body);

    return certificates;
  }

  @Post("certificates/validate")
  // Public endpoint — certificate validation does not require admin auth
  async postProjectsCertificatesValidate(@Body() body: ValidateCertificateDTO): Promise<boolean> {
    const validity = await this.validateCertificate.execute(body);

    return validity;
  }

  @Get("editions")
  async getProjectsEditions(
    @Query("id") editionId?: string,
    @Query("project") projectTitle?: string,
  ): Promise<ProjectEdition[]> {
    const editions = await this.listEditions.execute({ editionId, projectTitle });

    return editions;
  }

  @Post("editions")
  @UseGuards(AdminGuard)
  async postProjectsEditions(@Body() body: CreateEditionDTO): Promise<ProjectEdition> {
    const edition = await this.createEdition.execute(body);

    return edition;
  }

  @Put("editions/:id")
  @UseGuards(AdminGuard)
  async putProjectsEditions(
    @Param("id") id: string,
    @Body() body: UpdateEditionDTO,
  ): Promise<ProjectEdition> {
    const edition = await this.updateEdition.execute(id, body);

    return edition;
  }

  @Patch("editions/:id")
  @UseGuards(AdminGuard)
  async patchProjectsEditions(
    @Param("id") id: string,
    @Body() body: UpdateEditionDTO,
  ): Promise<ProjectEdition> {
    const edition = await this.updateEdition.execute(id, body);

    return edition;
  }

  @Delete("editions/:id")
  @UseGuards(AdminGuard)
  async deleteProjectsEditions(@Param("id") id: string): Promise<void> {
    await this.deleteEdition.execute(id);
  }

  @Get("editions/latest")
  async getProjectsEditionsLatest(@QueryRequired("project") projectTitle: string): Promise<ProjectEdition> {
    const edition = await this.findLatestEdition.execute({
      projectTitle,
    });

    return edition;
  }

  @Get("events")
  async getProjectsEvents(
    @Query("editionId") editionId?: string,
    @Query("id") eventId?: string,
  ): Promise<ProjectEvent[]> {
    const events = await this.listEvents.execute({ editionId, eventId });

    return events;
  }

  @Post("events")
  @UseGuards(AdminGuard)
  async postProjectsEvents(@Body() body: CreateEventDTO): Promise<ProjectEvent> {
    const event = await this.createEvent.execute(body);

    return event;
  }

  @Put("events/:id")
  @UseGuards(AdminGuard)
  async putProjectsEvents(
    @Param("id") id: string,
    @Body() body: UpdateEventDTO,
  ): Promise<ProjectEvent> {
    const event = await this.updateEvent.execute(id, body);

    return event;
  }

  @Delete("events/:id")
  @UseGuards(AdminGuard)
  async deleteProjectsEvents(@Param("id") id: string): Promise<void> {
    await this.deleteEvent.execute(id);
  }

  @Patch("events/:id")
  @UseGuards(AdminGuard)
  async patchProjectsEvents(
    @Param("id") id: string,
    @Body() body: UpdateEventDTO,
  ): Promise<ProjectEvent> {
    const event = await this.updateEvent.execute(id, body);

    return event;
  }

  @Get("participants")
  @UseGuards(AdminGuard)
  async getProjectsParticipants(
    @Query("birthYear")
    birthYear: string,
    @Query("course")
    course: string,
    @Query("editionId")
    editionId: string,
    @Query("eventId")
    eventId: string,
    @Query("periodoGeral")
    periodoGeral: string,
    @Query("university")
    university: string,
  ): Promise<ListParticipantsResponse> {
    const participants = await this.listParticipants.execute({
      birthYear: Number(birthYear),
      course,
      editionId,
      eventId,
      periodoGeral: Number(periodoGeral),
      university,
    });

    return participants;
  }

  @Get("participant/attendances")
  async getParticipantEvents(
    @QueryRequired("project")
    projectTitle: string,
    @QueryRequired("email")
    email: string,
  ): Promise<ProjectEvent[]> {
    const participant = await this.findParticipant.execute({ email });
    if (!participant) return [];
    const edition = await this.findLatestEdition.execute({ projectTitle });
    const completeAttendances = await this.listAttendees.execute({
      editionId: edition.id,
      participantId: participant.id,
      eventId: "",
    });
    const eventList = completeAttendances.attendances?.map(att => att.event).filter(evnt => !!evnt) ?? [];
    return eventList;
  }

  @Get("participant/enrollments")
  async getParticipantEnrollments(
    @QueryRequired("project")
    projectTitle: string,
    @QueryRequired("email")
    email: string,
  ): Promise<ProjectEvent[]> {
    const participant = await this.findParticipant.execute({ email });
    if (!participant) return [];

    const edition = await this.findLatestEdition.execute({ projectTitle });

    return this.listParticipantEnrollments.execute({ editionId: edition.id, participantId: participant.id });
  }

  @Post("participants")
  async postProjectsParticipants(@Body() body: CreateParticipantDTO): Promise<ProjectParticipant> {
    const participant = await this.createParticipant.execute(body);

    return participant;
  }

  @Get("participants/search")
  @UseGuards(AdminGuard)
  async getProjectsParticipantsSearch(
    @Query() query: SearchParticipantsDTO,
  ): Promise<SearchParticipantsResponse> {
    const participants = await this.searchParticipants.execute(query);

    return participants;
  }

  @Post("participants/find")
  async postProjectsParticipantsFind(@Body() body: FindParticipantDTO): Promise<ProjectParticipant | null> {
    const participant = await this.findParticipant.execute(body);

    return participant;
  }

  @Delete("participations")
  @UseGuards(AdminGuard)
  async deleteProjectsParticipations(
    @QueryRequired("email") email: string,
    @QueryRequired("eventId") eventId: string,
  ): Promise<void> {
    await this.deleteParticipation.execute({
      email,
      eventId,
    });
  }

  @Post("participations")
  async postProjectsParticipations(@Body() body: CreateParticipationDTO): Promise<ProjectParticipation> {
    const participation = await this.createParticipation.execute(body);

    return participation;
  }

  @Post("speakers")
  @UseGuards(AdminGuard)
  async postProjectsSpeakers(@Body() body: CreateSpeakerDTO): Promise<ProjectSpeaker> {
    const speaker = await this.createSpeaker.execute(body);

    return speaker;
  }

  @Get("speakers")
  async getProjectsSpeakers(): Promise<ProjectSpeaker[]> {
    return this.listSpeakers.execute();
  }

  @Patch("speakers/:id")
  @UseGuards(AdminGuard)
  async patchProjectsSpeakers(@Param("id") id: string, @Body() body: UpdateSpeakerDTO): Promise<ProjectSpeaker> {
    return this.updateSpeaker.execute(id, body);
  }
}
