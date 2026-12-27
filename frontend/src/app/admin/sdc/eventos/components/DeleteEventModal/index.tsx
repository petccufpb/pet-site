"use client";

import React, { useEffect, useState } from "react";
import { HiX } from "react-icons/hi";
import { HiOutlineExclamationTriangle, HiTrash } from "react-icons/hi2";
import { SDCEvent } from "sdc-admin";

import { deleteEvent } from "@services/projects/eventsService";

import {
  CancelButton,
  CheckboxGroup,
  CloseButton,
  ConfirmInput,
  ContentBody,
  DangerBanner,
  DeleteButton,
  ErrorAlert,
  ModalContainer,
  ModalFooter,
  ModalHeader,
  ModalOverlay,
  TargetEditionCard,
  ValidationStep,
} from "../../../edicoes/components/DeleteEditionModal/styles";

const CONFIRMATION_WORD = "EXCLUIR";

interface DeleteEventModalProps {
  isOpen: boolean;
  event: SDCEvent | null;
  onClose: () => void;
  onSuccess: (deleted: SDCEvent) => void;
}

export function DeleteEventModal({ isOpen, event, onClose, onSuccess }: DeleteEventModalProps) {
  const [hasAcknowledged, setHasAcknowledged] = useState(false);
  const [typedConfirmation, setTypedConfirmation] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setHasAcknowledged(false);
      setTypedConfirmation("");
      setError(null);
      setIsLoading(false);
    }
  }, [isOpen, event]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen && !isLoading) onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, isLoading, onClose]);

  if (!isOpen || !event) return null;

  const isMatchValid = typedConfirmation.trim().toUpperCase() === CONFIRMATION_WORD;
  const isValidated = hasAcknowledged && isMatchValid;

  const handleDelete = async () => {
    if (!isValidated || isLoading) return;

    setIsLoading(true);
    setError(null);

    try {
      await deleteEvent(event.id);
      onSuccess(event);
      onClose();
    } catch (err: any) {
      console.error("Erro ao excluir atividade:", err);
      if (err.response?.status === 401) {
        setError("Sua sessão expirou ou você não tem permissão de administrador. Faça login em /admin/login.");
      } else {
        const message = err.response?.data?.message;
        setError((Array.isArray(message) ? message.join(", ") : message) || err.message || "Não foi possível excluir a atividade.");
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <ModalOverlay onClick={() => !isLoading && onClose()}>
      <ModalContainer onClick={e => e.stopPropagation()}>
        <ModalHeader>
          <div className="title-group">
            <div className="icon-badge">
              <HiOutlineExclamationTriangle size={24} />
            </div>
            <div>
              <h2>Excluir Atividade</h2>
              <p>Ação destrutiva e irreversível</p>
            </div>
          </div>
          <CloseButton onClick={() => !isLoading && onClose()} aria-label="Fechar modal">
            <HiX size={20} />
          </CloseButton>
        </ModalHeader>

        <ContentBody>
          {error && <ErrorAlert>{error}</ErrorAlert>}

          <DangerBanner>
            <div className="banner-header">
              <HiOutlineExclamationTriangle size={18} />
              <span>Zona de Perigo</span>
            </div>
            <p>
              Ao excluir esta atividade, <strong>as inscrições, presenças e certificados</strong> vinculados a ela serão removidos
              permanentemente do banco de dados.
            </p>
          </DangerBanner>

          <TargetEditionCard>
            <div className="edition-info">
              <div className="num">{event.type || "Atividade"}</div>
              <div className="name">{event.name}</div>
            </div>
          </TargetEditionCard>

          <ValidationStep>
            <CheckboxGroup>
              <input
                type="checkbox"
                checked={hasAcknowledged}
                onChange={e => setHasAcknowledged(e.target.checked)}
                disabled={isLoading}
              />
              <span>
                <strong>Validação 1:</strong> Compreendo que esta ação não pode ser desfeita e que os dados vinculados a esta
                atividade serão apagados.
              </span>
            </CheckboxGroup>
          </ValidationStep>

          <ValidationStep>
            <label className="step-label" htmlFor="delete-event-confirmation">
              <strong>Validação 2:</strong> Para confirmar, digite <strong>{CONFIRMATION_WORD}</strong>
            </label>
            <ConfirmInput
              id="delete-event-confirmation"
              type="text"
              placeholder={`Digite ${CONFIRMATION_WORD} para confirmar`}
              value={typedConfirmation}
              onChange={e => setTypedConfirmation(e.target.value)}
              $valid={isMatchValid}
              disabled={isLoading}
              autoComplete="off"
            />
          </ValidationStep>
        </ContentBody>

        <ModalFooter>
          <CancelButton type="button" onClick={onClose} disabled={isLoading}>
            Cancelar
          </CancelButton>
          <DeleteButton type="button" onClick={handleDelete} disabled={!isValidated || isLoading} $enabled={isValidated && !isLoading}>
            <HiTrash size={17} />
            {isLoading ? "Excluindo atividade..." : "Excluir Definitivamente"}
          </DeleteButton>
        </ModalFooter>
      </ModalContainer>
    </ModalOverlay>
  );
}

export default DeleteEventModal;
