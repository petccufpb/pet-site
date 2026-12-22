import React from "react";
import Activity from "./Activity";
import { ListContainer, Table } from "./styles";
import { ParticipationItem } from "./types";

function ActivityList({ items }: { items: ParticipationItem[] }) {
  return (
    <ListContainer>
      <Table>
        <tbody>
          <tr>
            <th>Título</th>
            <th>Dia</th>
            <th>Hora</th>
            <th>Participação</th>
          </tr>
          {items.map(({ event, status }) => (
            <Activity key={event.id} data={event} status={status} />
          ))}
        </tbody>
      </Table>
    </ListContainer>
  );
}

export default ActivityList;
