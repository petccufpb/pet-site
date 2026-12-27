import { ProjectSpeaker } from "@prisma/client";
import { IsNotEmpty, IsOptional, IsString } from "class-validator";

export default class UpdateSpeakerDTO implements Partial<ProjectSpeaker> {
  /** `null` ou string vazia limpam a descrição */
  @IsOptional()
  @IsString()
  about?: string | null;

  @IsOptional()
  @IsNotEmpty()
  @IsString()
  name?: string;

  /** String vazia remove a foto; ausente mantém a atual */
  @IsOptional()
  @IsString()
  photoUrl?: string;
}
