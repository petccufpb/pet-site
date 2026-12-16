"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { KeyboardEvent, useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { HiOutlineCheckBadge } from "react-icons/hi2";
import { z } from "zod";

import { ImageUpload } from "@components/ImageUpload";
import api from "@services/api";
import { getDirectImageLink } from "@utils/googleDrive";

import {
  Area,
  AreaContainer,
  CancelButton,
  InputContainer,
  SendButton,
} from "./styles";

export interface SpeakerFormProps {
  onCreated?: () => void;
  /** Quando informado, o formulário edita este palestrante em vez de cadastrar um novo */
  speaker?: { id: string; name: string; about?: string | null; photoUrl?: string | null } | null;
  onSaved?: () => void;
  onCancel?: () => void;
}

const extractDriveId = (input: string) => {
  const trimmed = input.trim();
  if (!trimmed) return "";
  // Formato: /d/<ID>/...
  const match = trimmed.match(/\/d\/([a-zA-Z0-9_-]+)/);
  if (match) return match[1];
  // Formato: id=<ID>
  const idMatch = trimmed.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (idMatch) return idMatch[1];
  // Se for apenas o ID puro
  if (/^[a-zA-Z0-9_-]+$/.test(trimmed)) {
    return trimmed;
  }
  return "";
};

const speakerSchema = z.object({
  name: z.string().trim().min(2, "Nome obrigatório"),
  about: z.string().trim().max(500, "Descrição muito longa").optional(),
  photoId: z.string().trim().optional(),
});

type SpeakerFormData = z.infer<typeof speakerSchema>;

/** Ajusta a altura do textarea ao conteúdo */
const autoResize = (element: HTMLTextAreaElement) => {
  element.style.height = "auto";
  element.style.height = `${element.scrollHeight}px`;
};

/** Os campos são de uma linha só: Enter não deve inserir quebra de linha */
const blockEnter = (event: KeyboardEvent<HTMLTextAreaElement>) => {
  if (event.key === "Enter") event.preventDefault();
};

const fileToBase64 = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = error => reject(error);
  });

export function SpeakerForm({ onCreated, speaker, onSaved, onCancel }: SpeakerFormProps) {
  const isEditing = !!speaker;
  const [speakerPhoto, setSpeakerPhoto] = useState<File | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [status, setStatus] = useState<{ type: "success" | "error"; message: string } | null>(null);
  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors },
  } = useForm<SpeakerFormData>({
    resolver: zodResolver(speakerSchema),
    defaultValues: { name: "", about: "", photoId: "" },
  });

  useEffect(() => {
    reset({ name: speaker?.name ?? "", about: speaker?.about ?? "", photoId: "" });
    setSpeakerPhoto(null);
    setStatus(null);
  }, [speaker, reset]);

  const areaRef = useRef<HTMLDivElement>(null);
  const [watchedName, watchedAbout] = watch(["name", "about"]);
  const rawPhotoInput = watch("photoId") || "";

  // Reajusta a altura quando o valor muda por fora do teclado (ex.: reset ao editar outro palestrante)
  useEffect(() => {
    areaRef.current?.querySelectorAll("textarea").forEach(autoResize);
  }, [watchedName, watchedAbout, rawPhotoInput, speaker]);
  const cleanedId = extractDriveId(rawPhotoInput);
  const drivePreviewUrl = cleanedId
    ? `https://lh3.googleusercontent.com/d/${encodeURIComponent(cleanedId)}`
    : null;
  const currentPhotoUrl = isEditing ? getDirectImageLink(speaker?.photoUrl) || null : null;

  const onSubmit = async (data: SpeakerFormData) => {
    try {
      setIsSubmitting(true);
      setStatus(null);

      let photoUrl: string | undefined = undefined;

      if (speakerPhoto) {
        photoUrl = await fileToBase64(speakerPhoto);
      } else {
        const targetId = extractDriveId(data.photoId || "");
        if (targetId) {
          photoUrl = `https://lh3.googleusercontent.com/d/${encodeURIComponent(targetId)}`;
        }
      }

      if (speaker) {
        // Sem nova foto, mantém a atual (não envia photoUrl)
        await api.patch(`/projects/speakers/${speaker.id}`, {
          name: data.name,
          about: data.about || null,
          ...(photoUrl && { photoUrl }),
        });

        setSpeakerPhoto(null);
        setStatus({ type: "success", message: "Palestrante atualizado com sucesso." });
        onSaved?.();
        return;
      }

      await api.post("/projects/speakers", {
        name: data.name,
        about: data.about || null,
        photoUrl,
      });

      reset();
      setSpeakerPhoto(null);
      setStatus({ type: "success", message: "Palestrante cadastrado com sucesso." });
      onCreated?.();
    } catch (error) {
      console.error(error);
      setStatus({
        type: "error",
        message: isEditing ? "Não foi possível atualizar o palestrante." : "Não foi possível cadastrar o palestrante.",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AreaContainer>
      <Area ref={areaRef}>
        <InputContainer>
          <h3>Nome do palestrante</h3>
          <textarea
            rows={1}
            placeholder="Ex.: Luiz Silva"
            onKeyDown={blockEnter}
            {...register("name", { onChange: e => autoResize(e.target) })}
          />
          {errors.name && <span>{errors.name.message}</span>}
        </InputContainer>

        <InputContainer>
          <h3>Sobre</h3>
          <textarea
            rows={1}
            placeholder="Breve descrição"
            onKeyDown={blockEnter}
            {...register("about", { onChange: e => autoResize(e.target) })}
          />
          {errors.about && <span>{errors.about.message}</span>}
        </InputContainer>

        <InputContainer>
          <h3>ID ou Link da foto no Google Drive</h3>
          <textarea
            rows={1}
            placeholder="Cole o ID ou o link do Google Drive"
            onKeyDown={blockEnter}
            {...register("photoId", { onChange: e => autoResize(e.target) })}
          />
          {errors.photoId && <span>{errors.photoId.message}</span>}
        </InputContainer>

        <InputContainer>
          <ImageUpload
            value={speakerPhoto}
            onChange={setSpeakerPhoto}
            externalPreviewUrl={drivePreviewUrl ?? currentPhotoUrl}
            label="Foto do palestrante (preview)"
          />
        </InputContainer>
      </Area>

      {status && <div style={{ color: status.type === "success" ? "#4ade80" : "#f87171" }}>{status.message}</div>}

      <SendButton type="button" onClick={handleSubmit(onSubmit)} disabled={isSubmitting}>
        <span>
          {isSubmitting
            ? isEditing
              ? "Salvando..."
              : "Cadastrando..."
            : isEditing
              ? "Salvar Alterações"
              : "Cadastrar Palestrante"}
        </span>
        <HiOutlineCheckBadge size="1.1em" />
      </SendButton>

      {isEditing && onCancel && (
        <CancelButton type="button" onClick={onCancel} disabled={isSubmitting}>
          <span>Cancelar edição</span>
        </CancelButton>
      )}
    </AreaContainer>
  );
}
