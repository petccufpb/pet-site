"use client";
import React, { useRef, useState } from "react";
import { Title, Container, InputContainer, Message, LoaderContainer } from "./styles";
import { CheckIcon } from "@phosphor-icons/react/dist/ssr";
import { SDCEventData } from "sdc";
import { SdcSchedule } from "../components/SdcSchedule";
import ActivityList from "./components/ActivityList";
import { ParticipationItem } from "./components/types";
import { SealIcon } from "@phosphor-icons/react";

// PARA TESTES
// async function getGuys() {
//   const test = await (
//     await fetch(
//       `${process.env.NEXT_PUBLIC_API_URL}/projects/participants?editionId=b4c99a05-5b3b-4d22-b568-2ae1ed75cd06`,
//       { method: "GET" },
//     )
//   ).json();
//   return test;
// }

async function fetchEvents(path: string, email: string): Promise<SDCEventData[]> {
  try {
    const res = await fetch(
      `${process.env.NEXT_PUBLIC_API_URL}/projects/participant/${path}?email=${encodeURIComponent(email)}&project=SDC`,
      { method: "GET", cache: "no-store" },
    );
    if (!res.ok) return [];

    const data = await res.json();
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

/** Junta as inscrições (minicursos) e as presenças do participante; quem tem presença aparece como "Presente" */
async function getParticipation(email: string): Promise<ParticipationItem[]> {
  const [attendances, enrollments] = await Promise.all([
    fetchEvents("attendances", email),
    fetchEvents("enrollments", email),
  ]);

  const items = new Map<string, ParticipationItem>();
  for (const event of enrollments) items.set(event.id, { event, status: "enrolled" });
  for (const event of attendances) items.set(event.id, { event, status: "attended" });

  return [...items.values()].sort(
    (a, b) => new Date(a.event.startTime).getTime() - new Date(b.event.startTime).getTime(),
  );
}

function MinhaInscricao() {
  const [error, setError] = useState<string | null>(null);
  const [email, setEmail] = useState<string>("");
  const [items, setItems] = useState<ParticipationItem[]>([]);
  const [submitted, setSubmitted] = useState(false);
  const [firstSubmitted, setFirstSubmitted] = useState(false);

  // PARA TESTES
  // window.setTimeout(async () => console.log(await getGuys()));

  return (
    <>
      <Title>Minhas Inscrições</Title>
      <Message>Digite seu email abaixo para ver os minicursos em que você está inscrito e os eventos em que constou sua presença!</Message>
      {!submitted ? (
        <Container>
          <InputContainer>
            <div>Email</div>
            <input
              type="email"
              placeholder="exemplo@gmail.com"
              onInput={e => setEmail(e.currentTarget.value)}
              onChange={e => {
                if (e.currentTarget.validity.valid) setError(null);
                else setError("Digite um email válido.");
              }}
            />
            {error && <span>{error}</span>}
          </InputContainer>
          <button
            disabled={!!error || !email}
            onClick={async () => {
              setSubmitted(true);
              setFirstSubmitted(true);
              setItems(await getParticipation(email));
              setSubmitted(false);
            }}
          >
            <span>Conferir Participação</span>
            <CheckIcon width="16" />
          </button>
        </Container>
      ) : (
        <LoaderContainer>
          <SealIcon size={64} />
          <Message>
            <i>Procurando eventos para {email}…</i>
          </Message>
        </LoaderContainer>
      )}
      {!submitted && firstSubmitted && (
        <>
          {items.length != 0 ? (
            <ActivityList items={items} />
          ) : (
            <Message>
              <i>Nenhum evento encontrado…</i>
            </Message>
          )}
        </>
      )}
    </>
  );
}

export default MinhaInscricao;
