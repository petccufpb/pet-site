import { SDCEventData } from "sdc";

/** "enrolled": inscrito (ainda sem presença registrada) · "attended": presença registrada */
export type ParticipationStatus = "enrolled" | "attended";

export type ParticipationItem = {
  event: SDCEventData;
  status: ParticipationStatus;
};
